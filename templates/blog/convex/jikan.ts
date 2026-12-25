import { action, query } from "./_generated/server";
import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import { GoogleGenAI, Type } from "@google/genai";
import { geminiKey, geminiModel, withModels } from "./aiConfig";
import { requireAdmin, isAdmin } from "./authz";

/** Consulta a Jikan (base aberta de animes). Ela cai de vez em quando: não deixa ninguém esperando. */
const jikan = async (path: string): Promise<Response> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("tempo esgotado")), 8_000); });
  try {
    return await Promise.race([fetch(`https://api.jikan.moe/v4${path}`), late]);
  } catch (err) {
    console.error(`Jikan ${path}:`, err);
    throw new ConvexError("O serviço de animes (Jikan) não respondeu. Tente de novo em alguns minutos.");
  } finally {
    clearTimeout(timer);
  }
};

// --- Actions (Orquestração) ---

/**
 * Traduz um "Vibe" do usuário para parâmetros de busca da Jikan.
 */
export const matchVibe = action({
  args: { vibe: v.string() },
  handler: async (ctx, { vibe }) => {
    // Recursos de IA consomem a cota da sua chave: só para usuários logados.
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return { keyword: "Entre na sua conta para receber sugestões.", animes: [] };
    vibe = vibe.slice(0, 120);
    await ctx.runMutation(internal.aiUsage.consume, { clerkId: identity.subject });
    const ai = new GoogleGenAI({ apiKey: geminiKey() });

    // 1. Gemini traduz Vibe -> Keywords
    const prompt = `
      Translate the user feeling/vibe "${vibe}" into a search query for an Anime database.
      Return a JSON object with a single key "q" containing 1 or 2 English keywords max.
      Example: "Sad cyberpunk" -> { "q": "cyberpunk drama" }
    `;

    try {
        const response = await withModels((model) => ai.models.generateContent({
            model,
            contents: prompt,
            config: { responseMimeType: "application/json" }
        }));
        
        const { q } = JSON.parse(response.text || '{"q": "adventure"}');
        
        // 2. Busca na Jikan API
        const jikanResponse = await jikan(`/anime?sfw=true&q=${encodeURIComponent(q)}&limit=3&order_by=score&sort=desc`);
        const jikanData = await jikanResponse.json();
        
        return {
            keyword: q,
            animes: jikanData.data || []
        };

    } catch (e) {
        console.error(e);
        return { keyword: "Error", animes: [] };
    }
  }
});

/**
 * FEATURE: AIRING NOW
 * Busca a programação do dia atual na Jikan API.
 */
export const getAiringSchedule = action({
  args: {},
  handler: async () => {
    const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    const currentDay = days[new Date().getDay()];
    
    try {
        const response = await jikan(`/schedules?sfw=true&filter=${currentDay}`);
        if (!response.ok) return [];
        const data = await response.json();
        // Filtra e retorna apenas os 10 primeiros com Score mais alto
        const animes = data.data || [];
        return animes
            .sort((a: any, b: any) => (b.score || 0) - (a.score || 0))
            .slice(0, 10);
    } catch (e) {
        console.error("Schedule fetch failed", e);
        return [];
    }
  }
});


/**
 * Busca Promos Recentes na Jikan e Salva um Aleatório.
 */
export const generatePromoVideo = action({
    args: {},
    handler: async (ctx) => {
        const identity = await requireAdmin(ctx);

        try {
            // Endpoint específico da Jikan v4 para Promos
            const response = await jikan("/watch/promos");
            if (!response.ok) throw new ConvexError("Falha ao buscar promos na Jikan");
            
            const data = await response.json();
            const promos = data.data;

            if (!promos || promos.length === 0) throw new ConvexError("Nenhum promo encontrado");

            // Pega um promo aleatório da lista recente (limitado aos 10 primeiros para garantir relevância)
            const randomPromo = promos[Math.floor(Math.random() * Math.min(promos.length, 10))];
            
            const title = randomPromo.entry.title;
            const embedUrl = randomPromo.trailer.embed_url;
            const imageUrl = randomPromo.entry.images.jpg.large_image_url;

            if (!embedUrl) throw new ConvexError("Promo escolhido não tem vídeo (embed_url missing)");

            await ctx.runMutation(internal.mutations.savePromo, {
                title,
                embed_url: embedUrl,
                image_url: imageUrl
            });

            await ctx.runMutation(internal.mutations.logAudit, {
                action: "JIKAN_PROMO_FETCH",
                model: "jikan-api-v4",
                input_prompt: "getWatchRecentPromos",
                output_summary: `Promo defined: ${title}`,
                status: "SUCCESS",
                executorId: identity.subject
            });

            return "Novo vídeo promo definido com sucesso!";

        } catch (e) {
            console.error(e);
             await ctx.runMutation(internal.mutations.logAudit, {
                action: "JIKAN_PROMO_FETCH",
                model: "jikan-api-v4",
                input_prompt: "getWatchRecentPromos",
                output_summary: "Falha ao buscar promo",
                status: "FAILURE",
                error: (e as Error).message,
                executorId: identity.subject
            });
            throw e;
        }
    }
});

/**
 * Gera posts de recomendação de animes usando Jikan Random + COMENTÁRIOS DE PERSONAS.
 */
export const generateContent = action({
  args: {},
  handler: async (ctx) => {
    const identity = await requireAdmin(ctx);

    const ai = new GoogleGenAI({ apiKey: geminiKey() });

    let successCount = 0;

    // Gera 3 recomendações
    for (let i = 0; i < 3; i++) {
        try {
            // Endpoint RANDOM da Jikan API v4
            const jikanResponse = await jikan("/random/anime?sfw=true");
            
            if (!jikanResponse.ok) continue;
            
            const jikanData = await jikanResponse.json();
            const anime = jikanData.data;
            const imageUrl = anime.images?.jpg?.large_image_url || anime.images?.jpg?.image_url;
            
            const prompt = `
                Atue como 'Kira', um autor fictício apaixonado por animes deste blog.
                Escreva um post de blog RECOMENDANDO o anime "${anime.title}".
                
                Diretrizes do Post:
                - Idioma: Português do Brasil (PT-BR).
                - Tom: Casual, empolgado, jornalístico (estilo revista pop).
                - PROIBIDO: Usar termos técnicos de programação no corpo do texto.
                
                ALÉM DISSO, gere 3 comentários fictícios para este post com as seguintes personas:
                1. 'DarkSasuke00': Odeia tudo, acha superestimado (Hater).
                2. 'KawaiiChan': Ama tudo, usa muitos emojis (Fanboy/Fangirl).
                3. 'DevOps_San': Analisa a animação de forma técnica e fria (Tech).
                
                Saída estrita em JSON:
                {
                    "title": "Um título chamativo para o post",
                    "content_markdown": "O texto do post em Markdown (use h2, h3, listas)",
                    "slug": "slug-amigavel-do-post-${anime.mal_id}",
                    "comments": [
                        { "user": "DarkSasuke00", "content": "Texto do hater...", "type": "hater" },
                        { "user": "KawaiiChan", "content": "Texto fofo...", "type": "fanboy" },
                        { "user": "DevOps_San", "content": "Texto técnico...", "type": "tech" }
                    ]
                }
            `;

            const response = await withModels((model) => ai.models.generateContent({
                model,
                contents: prompt,
                config: {
                    responseMimeType: "application/json",
                    responseSchema: {
                        type: Type.OBJECT,
                        properties: {
                            title: { type: Type.STRING },
                            content_markdown: { type: Type.STRING },
                            slug: { type: Type.STRING },
                            comments: {
                                type: Type.ARRAY,
                                items: {
                                    type: Type.OBJECT,
                                    properties: {
                                        user: { type: Type.STRING },
                                        content: { type: Type.STRING },
                                        type: { type: Type.STRING }
                                    },
                                    required: ["user", "content", "type"]
                                }
                            }
                        },
                        required: ["title", "content_markdown", "slug", "comments"]
                    }
                }
            }), 20_000);

            const data = JSON.parse(response.text!);

            await ctx.runMutation(internal.mutations.savePost, {
                title: data.title,
                content_markdown: data.content_markdown,
                image_url: imageUrl,
                jikan_id: anime.mal_id,
                slug: data.slug,
                authorId: identity.subject,
                published_date: new Date().toISOString(),
                comments: data.comments
            });

            await ctx.runMutation(internal.mutations.logAudit, {
                action: "AI_RECOMMENDATION_POST",
                model: geminiModel(),
                input_prompt: `Recomendar Random + Comments: ${anime.title}`,
                output_summary: `Gerado: ${data.title}`,
                status: "SUCCESS",
                executorId: identity.subject
            });
            
            successCount++;
            // Delay obrigatório para não tomar 429 da Jikan (Rate Limit agressivo)
            await new Promise(resolve => setTimeout(resolve, 1500));

        } catch (err) {
            console.error("Erro ao gerar post:", err);
            // Serviço fora do ar ou IA desligada: tentar de novo só faria a pessoa esperar.
            if (err instanceof ConvexError) {
                if (successCount === 0) throw err;
                break;
            }
        }
    }
    if (successCount === 0) throw new ConvexError("Nenhum post foi criado agora. Tente de novo em alguns minutos.");
    return successCount === 1 ? "1 post criado." : `${successCount} posts criados.`;
  },
});

/**
 * Gera Game of the Week usando Random ID.
 */
export const generateGame = action({
    args: {},
    handler: async (ctx) => {
        const identity = await requireAdmin(ctx);

        const ai = new GoogleGenAI({ apiKey: geminiKey() });

        let gameData = null;
        let attempts = 0;

        // Tenta achar um jogo válido por ID aleatório (evita fetch all)
        while (!gameData && attempts < 5) {
            attempts++;
            // IDs da FreeToGame geralmente vão de 1 a ~580
            const randomId = Math.floor(Math.random() * 540) + 1;
            
            try {
                const response = await fetch(`https://www.freetogame.com/api/game?id=${randomId}`);
                if (response.ok) {
                    gameData = await response.json();
                }
            } catch (e) {
                console.log(`Tentativa ${attempts} falhou para ID ${randomId}`);
            }
            await new Promise(r => setTimeout(r, 500));
        }

        if (!gameData) throw new ConvexError("Não foi possível encontrar um jogo aleatório após várias tentativas.");

        // Gera recomendação curta com Gemini
        const prompt = `
            Gere uma recomendação MUITO BREVE e IMPERATIVA para o jogo "${gameData.title}" (${gameData.platform}).
            Estilo: "Gamer", Tech, Curto.
            Deve terminar com um CTA (Call to Action) chamativo.
            Máximo de 2 frases.
        `;

        const response = await withModels((model) => ai.models.generateContent({
            model,
            contents: prompt,
        }));

        const recommendation = response.text || `Jogue ${gameData.title} agora mesmo! Uma experiência incrível no ${gameData.platform}.`;

        await ctx.runMutation(internal.mutations.saveGame, {
            title: gameData.title,
            thumbnail: gameData.thumbnail,
            platform: gameData.platform,
            short_description: gameData.short_description,
            gemini_recommendation: recommendation,
            game_url: gameData.game_url,
        });

        await ctx.runMutation(internal.mutations.logAudit, {
            action: "AI_GAME_GENERATION",
            model: geminiModel(),
            input_prompt: `Game: ${gameData.title}`,
            output_summary: "Jogo gerado com sucesso",
            status: "SUCCESS",
            executorId: identity.subject
        });

        return "Jogo da semana atualizado!";
    }
});

/**
 * Gera um time aleatório.
 * SE logado: Salva no banco.
 * SE não logado: Apenas retorna os dados para visualização.
 */
export const generateTeam = action({
    args: {},
    handler: async (ctx) => {
        const identity = await ctx.auth.getUserIdentity();
        
        const characters = [];
        for (let i = 0; i < 3; i++) {
            try {
                const response = await jikan("/random/characters");
                if (!response.ok) throw new Error("Jikan API Error");
                const data = await response.json();
                const char = data.data;
                const picsResponse = await jikan(`/characters/${char.mal_id}/pictures`);
                const picsData = await picsResponse.json();
                const finalImage = picsData.data?.[0]?.jpg?.image_url || char.images?.jpg?.image_url;

                characters.push({ jikanId: char.mal_id, name: char.name, imageUrl: finalImage });
                // Delay para rate limit
                await new Promise(r => setTimeout(r, 1200));
            } catch (e) {
                characters.push({ jikanId: 0, name: "Unknown", imageUrl: "https://placehold.co/200x300?text=Error" });
            }
        }

        // Se estiver autenticado, salva no histórico
        if (identity) {
            await ctx.runMutation(internal.mutations.saveTeam, {
                ownerId: identity.subject,
                characters: characters
            });
        }

        return characters;
    }
});

// --- Queries ---

export const getPosts = query({
  handler: async (ctx) => {
    return await ctx.db.query("posts").order("desc").take(60);
  },
});

export const getPostBySlug = query({
  args: { slug: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db.query("posts").withIndex("by_slug", q => q.eq("slug", args.slug)).unique();
  },
});

export const getAuditLogs = query({
    handler: async (ctx) => {
        if (!(await isAdmin(ctx))) return [];
        return await ctx.db.query("audit_logs").order("desc").take(10);
    }
});

export const getTeams = query({
    handler: async (ctx) => {
        const identity = await ctx.auth.getUserIdentity();
        if (!identity) return [];
        return await ctx.db.query("teams").withIndex("by_owner", q => q.eq("ownerId", identity.subject)).order("desc").take(1);
    }
});

export const getLatestGame = query({
    handler: async (ctx) => {
        return await ctx.db.query("games").order("desc").first();
    }
});

export const getPromo = query({
    handler: async (ctx) => {
        return await ctx.db.query("promos").order("desc").first();
    }
});
