import { ConvexError, v } from "convex/values";
import { action, internalMutation } from "./_generated/server";
import { api, internal } from "./_generated/api";
import { Doc, Id } from "./_generated/dataModel";
import { geminiKey, geminiModel } from "./aiConfig";
import { SITE } from "../src/lib/site";

const HOUR = 60 * 60 * 1000;
const MAX_PER_HOUR = 30;
const FALLBACK_MODEL = "gemini-3.6-flash";

export const consume = internalMutation({
  args: { clerkId: v.string() },
  handler: async (ctx, { clerkId }) => {
    const now = Date.now();
    const usage = await ctx.db.query("assistantUsage").withIndex("by_clerk", (q) => q.eq("clerkId", clerkId)).unique();
    if (!usage) await ctx.db.insert("assistantUsage", { clerkId, windowStart: now, count: 1 });
    else if (now - usage.windowStart > HOUR) await ctx.db.patch(usage._id, { windowStart: now, count: 1 });
    else if (usage.count >= MAX_PER_HOUR) throw new ConvexError("Você fez muitas perguntas seguidas. Tente de novo daqui a pouco.");
    else await ctx.db.patch(usage._id, { count: usage.count + 1 });
  },
});

const SCHEMA = {
  type: "OBJECT",
  properties: {
    reply: { type: "STRING", description: "Resposta curta ao cliente, em texto simples." },
    items: { type: "ARRAY", items: { type: "INTEGER" }, description: "Números dos itens do catálogo que vale mostrar, no máximo 3." },
  },
  required: ["reply", "items"],
};

const instructions = (items: Doc<"items">[]) =>
  [
    `Você atende os clientes de ${SITE.name}: ${SITE.description}`,
    "Responda em português do Brasil, em até 3 frases, no tom da marca, sem markdown.",
    "Use somente os dados do catálogo abaixo. Se não souber (ingredientes, alergias, prazos, políticas), diga que não tem essa informação e sugira falar com a equipe. Nunca invente preços, descontos ou disponibilidade.",
    "Se pedirem algo fora do assunto deste negócio, recuse com gentileza.",
    "Catálogo:",
    ...items.map((item, i) => {
      const extras = SITE.productFields.map((f) => (item.attributes[f.key] !== undefined ? `${f.label}: ${item.attributes[f.key]}${f.unit ? ` ${f.unit}` : ""}` : "")).filter(Boolean);
      const duration = item.durationMinutes ? `${item.durationMinutes} min` : "";
      return `${i + 1}. ${[item.name, item.category, `R$ ${item.price.toFixed(2)}`, duration, ...extras, item.description].filter(Boolean).join(" | ")}`;
    }),
  ].join("\n");

async function callGemini(model: string, body: unknown): Promise<Response> {
  return await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": geminiKey() },
    body: JSON.stringify(body),
  });
}

/** Responde usando o catálogo atual e devolve os itens citados, para o site mostrar com o botão de ação. */
export const ask = action({
  args: { messages: v.array(v.object({ role: v.union(v.literal("user"), v.literal("model")), text: v.string() })) },
  handler: async (ctx, { messages }): Promise<{ reply: string; itemIds: Id<"items">[] }> => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new ConvexError("Entre na sua conta para conversar.");
    const history = messages.slice(-10).map((m) => ({ role: m.role, parts: [{ text: m.text.trim().slice(0, 600) }] })).filter((m) => m.parts[0].text);
    while (history[0]?.role === "model") history.shift();
    if (history.at(-1)?.role !== "user") throw new ConvexError("Escreva a sua pergunta.");
    await ctx.runMutation(internal.assistant.consume, { clerkId: identity.subject });

    const items: Doc<"items">[] = await ctx.runQuery(api.catalog.list, {});
    const body = {
      systemInstruction: { parts: [{ text: instructions(items) }] },
      contents: history,
      generationConfig: { responseMimeType: "application/json", responseSchema: SCHEMA },
    };
    let res = await callGemini(geminiModel(), body);
    if (res.status === 429 || res.status >= 500) res = await callGemini(FALLBACK_MODEL, body);
    if (!res.ok) {
      console.error(`Gemini HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
      throw new ConvexError("O atendente está indisponível agora. Tente de novo em instantes.");
    }
    const data = await res.json();
    try {
      const parsed = JSON.parse(data.candidates[0].content.parts.map((p: { text?: string }) => p.text ?? "").join(""));
      const numbers: unknown[] = Array.isArray(parsed.items) ? parsed.items : [];
      const cited = [...new Set(numbers)].map((n) => items[Number(n) - 1]).filter(Boolean).slice(0, 3);
      return { reply: String(parsed.reply).slice(0, 800), itemIds: cited.map((i) => i._id) };
    } catch {
      throw new ConvexError("Não consegui responder agora. Tente perguntar de outro jeito.");
    }
  },
});
