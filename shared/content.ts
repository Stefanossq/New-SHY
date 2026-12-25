/**
 * Conteúdo gerado pela IA: identidade (nome, clima, textos) e catálogo (produtos e campos próprios).
 * Aqui ficam os tipos, os schemas enviados à Gemini, os prompts, a validação com zod e os dados
 * de exemplo usados quando não há IA. Servidor web, app desktop e CLI usam exatamente este código.
 *
 * A validação é determinística: se a resposta da IA não passa, `generateValidated` devolve os erros
 * para a IA e tenta de novo; se continuar errada, quem chamou recebe o erro e usa dados de exemplo.
 */
import { z } from 'zod';
import { ART_IDS, isArt, type ArtId } from './art';
import { AppId, APPS } from './catalog';
import { LIMITS } from './config';
import { HEX, MOOD_IDS, paletteOf, type MoodId } from './moods';

/* ————————————————————————— tipos ————————————————————————— */

export interface SiteCopy {
  heroTitle: string;
  heroSubtitle: string;
  ctaLabel: string;
  aboutTitle: string;
  aboutText: string;
}

export interface Brand {
  name: string;
  tagline: string;
  description: string;
  /** Clima do traço: dele sai a paleta inteira (ver moods.ts). */
  mood: MoodId;
  /** Cor própria da marca (#RRGGBB), no lugar da cor do clima. */
  accent?: string;
  copy: SiteCopy;
}

/** Campo extra do produto, escolhido pela IA conforme o negócio (ex.: "Torra", "Peso"). */
export interface ProductField {
  key: string;
  label: string;
  type: 'text' | 'number';
  unit?: string;
}

export interface Product {
  name: string;
  /** Preço em reais. */
  price: number;
  description: string;
  category: string;
  stock: number;
  /** Só em apps de agendamento. */
  durationMinutes?: number;
  /** Ilustração escolhida entre as prontas; sem ela, o nome e a categoria decidem (artFor). */
  art?: ArtId;
  /** Valores dos campos extras, pela chave do campo. */
  attributes: Record<string, string | number>;
}

export interface Catalog {
  fields: ProductField[];
  products: Product[];
}

export interface GenerationRequest {
  app: AppId;
  businessName: string;
  purpose: string;
  /** Itens do próprio cliente (lidos de uma foto). Com eles, a IA não inventa catálogo. */
  catalog?: Catalog;
}

/** Erro causado pela entrada do usuário (vira HTTP 400 no servidor). */
export class InputError extends Error {}

/** Resposta da IA fora do formato. `issues` vai de volta para a IA na nova tentativa. */
export class AiValidationError extends Error {
  constructor(public readonly issues: string[]) {
    super(`Resposta da IA inválida: ${issues.slice(0, 4).join('; ')}`);
  }
}

/* ————————————————————————— schemas zod ————————————————————————— */

const clean = (value: string, max: number) => value.replace(/\s+/g, ' ').trim().slice(0, max);

const text = (max: number) =>
  z
    .string({ error: 'precisa ser texto' })
    .transform((s) => clean(s, max))
    .pipe(z.string().min(1, 'não pode ficar vazio'));

export const AccentSchema = z
  .string({ error: 'precisa ser uma cor' })
  .trim()
  .regex(HEX, 'use o formato #RRGGBB')
  .transform((s) => s.toLowerCase());

export const MoodSchema = z.enum(MOOD_IDS as [MoodId, ...MoodId[]], { error: `use um destes: ${MOOD_IDS.join(', ')}` });

export const CopySchema = z.object({
  heroTitle: text(60),
  heroSubtitle: text(160),
  ctaLabel: text(24),
  aboutTitle: text(50),
  aboutText: text(360),
});

export const BrandSchema = z.object({
  name: text(40),
  tagline: text(80),
  description: text(200),
  mood: MoodSchema,
  accent: AccentSchema.optional(),
  copy: CopySchema,
});

export const ProductFieldSchema = z.object({
  key: z.string().trim().regex(/^[a-z][a-zA-Z0-9]{1,23}$/, 'use camelCase sem acentos, ex.: "pesoGramas"'),
  label: text(30),
  type: z.enum(['text', 'number'], { error: 'use "text" ou "number"' }),
  unit: z
    .string()
    .optional()
    .transform((s) => (s && s.trim() ? clean(s, 12) : undefined)),
});

const RawProductSchema = z.object({
  name: text(80),
  price: z.coerce.number({ error: 'precisa ser número' }).positive('precisa ser maior que zero').transform((n) => Math.round(n * 100) / 100),
  description: text(300),
  category: text(40),
  stock: z.coerce
    .number()
    .catch(10)
    .transform((n) => (Number.isFinite(n) && n >= 1 ? Math.min(Math.trunc(n), 100) : 10)),
  durationMinutes: z.coerce
    .number()
    .optional()
    .catch(undefined)
    .transform((n) => (n && Number.isFinite(n) ? Math.min(240, Math.max(15, Math.round(n / 15) * 15)) : undefined)),
  // Ilustração desconhecida não é motivo para refazer o catálogo: artFor escolhe pelo nome.
  art: z.unknown().optional().transform((a) => (isArt(a) ? a : undefined)),
  attributes: z.array(z.object({ key: z.string(), value: z.union([z.string(), z.number()]) })).default([]),
});

export const CatalogSchema = z
  .object({
    fields: z.array(ProductFieldSchema).max(3, 'no máximo 3 campos extras').default([]),
    products: z.array(RawProductSchema).min(1, 'gere pelo menos um item'),
  })
  .superRefine((c, ctx) => {
    const keys = c.fields.map((f) => f.key);
    if (new Set(keys).size !== keys.length) ctx.addIssue({ code: 'custom', path: ['fields'], message: 'chaves de campo repetidas' });
    c.products.forEach((p, i) => {
      const given = new Map(p.attributes.map((a) => [a.key, a.value]));
      for (const field of c.fields) {
        const value = given.get(field.key);
        const path = ['products', i, 'attributes', field.key];
        if (value === undefined || String(value).trim() === '') {
          ctx.addIssue({ code: 'custom', path, message: `falta o valor do campo "${field.key}"` });
        } else if (field.type === 'number' && !Number.isFinite(Number(String(value).replace(',', '.')))) {
          ctx.addIssue({ code: 'custom', path, message: `"${field.key}" precisa ser número` });
        }
      }
      for (const key of given.keys()) {
        if (!keys.includes(key)) ctx.addIssue({ code: 'custom', path: ['products', i, 'attributes'], message: `campo desconhecido "${key}"` });
      }
    });
  })
  .transform(
    (c): Catalog => ({
      fields: c.fields,
      products: c.products.slice(0, LIMITS.scanItems).map(({ attributes, durationMinutes, art, ...p }) => {
        const given = new Map(attributes.map((a) => [a.key, a.value]));
        return {
          ...p,
          ...(durationMinutes ? { durationMinutes } : {}),
          ...(art ? { art } : {}),
          attributes: Object.fromEntries(
            c.fields.map((f) => {
              const raw = String(given.get(f.key)).trim();
              return [f.key, f.type === 'number' ? Number(raw.replace(',', '.')) : clean(raw, 60)];
            }),
          ),
        };
      }),
    }),
  );

/** Lança AiValidationError com mensagens legíveis quando o valor não passa no schema. */
export const parseWith = <S extends z.ZodType>(schema: S, value: unknown): z.output<S> => {
  const result = schema.safeParse(value);
  if (!result.success) throw new AiValidationError(toIssues(result.error));
  return result.data;
};

const toIssues = (error: z.ZodError): string[] =>
  error.issues.slice(0, 12).map((i) => (i.path.length ? `${i.path.join('.')}: ${i.message}` : i.message));

/* ————————————————————————— validação das respostas ————————————————————————— */

export const parseBrand = (value: unknown, req: GenerationRequest): Brand => {
  const input = value && typeof value === 'object' && req.businessName ? { ...value, name: req.businessName } : value;
  return parseWith(BrandSchema, input);
};

export const parseCatalog = (value: unknown): Catalog => parseWith(CatalogSchema, value);

/** Catálogo que já passou por `parseCatalog` e voltou do navegador (atributos em objeto, não em lista). */
export const parseStoredCatalog = (value: unknown): Catalog => {
  const raw = value as Catalog;
  if (!raw || !Array.isArray(raw.products)) throw new InputError('Catálogo inválido.');
  return parseCatalog({
    fields: raw.fields,
    products: raw.products.map((p) => ({ ...p, attributes: Object.entries(p?.attributes ?? {}).map(([key, value]) => ({ key, value })) })),
  });
};

/* ————————————————————————— geração com nova tentativa ————————————————————————— */

/** Falhas passageiras do provedor (sobrecarga, limite, rede): vale tentar de novo. */
export const isTransientError = (err: unknown): boolean =>
  /\b(429|500|502|503|504)\b|UNAVAILABLE|RESOURCE_EXHAUSTED|high demand|overloaded|fetch failed|ECONNRESET|ETIMEDOUT/i.test(
    err instanceof Error ? err.message : String(err),
  );

export const retryPrompt = (prompt: string, issues: string[]): string =>
  `${prompt}\n\nSua resposta anterior foi rejeitada pela validação. Corrija estes pontos e responda de novo, completa:\n${issues
    .map((i) => `- ${i}`)
    .join('\n')}`;

export interface ValidatedCall<T> {
  prompt: string;
  /** Chama o modelo e devolve o JSON já convertido. */
  call: (prompt: string) => Promise<unknown>;
  parse: (raw: unknown) => T;
  attempts?: number;
  wait?: (ms: number) => Promise<void>;
  onRetry?: (attempt: number, reason: string) => void;
}

/** Chama a IA, valida com zod e tenta de novo (com os erros no prompt) até `attempts` vezes. */
export const generateValidated = async <T>({
  prompt,
  call,
  parse,
  attempts = 3,
  wait = (ms) => new Promise((r) => setTimeout(r, ms)),
  onRetry,
}: ValidatedCall<T>): Promise<T> => {
  let current = prompt;
  let lastError: unknown;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      return parse(await call(current));
    } catch (err) {
      lastError = err;
      if (attempt === attempts) break;
      if (err instanceof AiValidationError) {
        current = retryPrompt(prompt, err.issues);
        onRetry?.(attempt, err.message);
      } else if (isTransientError(err)) {
        onRetry?.(attempt, err instanceof Error ? err.message : String(err));
        await wait(1500 * attempt);
      } else {
        throw err;
      }
    }
  }
  throw lastError;
};

/** Converte o texto da IA em JSON; texto inválido conta como resposta inválida (e gera nova tentativa). */
export const parseModelJson = (text: string | undefined | null): unknown => {
  const trimmed = text?.trim();
  if (!trimmed) throw new AiValidationError(['a resposta veio vazia']);
  try {
    return JSON.parse(trimmed);
  } catch {
    throw new AiValidationError(['a resposta não é um JSON válido']);
  }
};

/* ————————————————————————— schemas da Gemini ————————————————————————— */

/** Schema no formato da API Gemini (aceito tanto pelo SDK quanto pela API REST). */
export type GeminiSchema = Record<string, unknown>;

export const CATALOG_SCHEMA: GeminiSchema = {
  type: 'OBJECT',
  properties: {
    fields: {
      type: 'ARRAY',
      description: 'De 0 a 3 campos extras do item que fazem sentido para este negócio.',
      items: {
        type: 'OBJECT',
        properties: {
          key: { type: 'STRING', description: 'Chave em camelCase sem acentos, ex.: pesoGramas.' },
          label: { type: 'STRING', description: 'Rótulo mostrado no site, em português com acentos, ex.: Ano de publicação.' },
          type: { type: 'STRING', enum: ['text', 'number'] },
          unit: { type: 'STRING', description: 'Unidade opcional para campos numéricos, ex.: g.' },
        },
        required: ['key', 'label', 'type'],
      },
    },
    products: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          name: { type: 'STRING', description: 'Nome do item.' },
          price: { type: 'NUMBER', description: 'Preço em reais (BRL), maior que zero.' },
          description: { type: 'STRING', description: 'Descrição comercial de 1 a 2 frases.' },
          category: { type: 'STRING', description: 'Categoria do item.' },
          stock: { type: 'INTEGER', description: 'Quantidade em estoque, entre 1 e 100 (use 10 se não se aplica).' },
          durationMinutes: { type: 'INTEGER', description: 'Duração em minutos; só para serviços com hora marcada.' },
          art: { type: 'STRING', enum: ART_IDS, description: 'Ilustração pronta que mais combina com o item.' },
          attributes: {
            type: 'ARRAY',
            description: 'Um item para cada campo extra definido em "fields".',
            items: {
              type: 'OBJECT',
              properties: { key: { type: 'STRING' }, value: { type: 'STRING' } },
              required: ['key', 'value'],
            },
          },
        },
        required: ['name', 'price', 'description', 'category', 'stock', 'art', 'attributes'],
      },
    },
  },
  required: ['fields', 'products'],
};

/* ————————————————————————— prompts ————————————————————————— */

/** Normaliza e limita o que o usuário digitou antes de ir para o prompt. */
export const normalizeRequest = (req: GenerationRequest): GenerationRequest => {
  if (!req || !Object.hasOwn(APPS, req.app)) throw new InputError(`App desconhecido: ${req?.app}`);
  const purpose = clean(String(req.purpose ?? ''), LIMITS.purpose);
  if (purpose.length < 10) throw new InputError('Descreva o propósito do app com pelo menos 10 caracteres.');
  const catalog = req.catalog && APPS[req.app].catalog ? parseStoredCatalog(req.catalog) : undefined;
  return { app: req.app, businessName: clean(String(req.businessName ?? ''), LIMITS.businessName), purpose, ...(catalog ? { catalog } : {}) };
};

export const productImagePrompt = (product: Product, brand: Brand, app: AppId = 'store'): string => {
  const scene: Partial<Record<AppId, string>> = {
    menu: `Fotografia gastronômica de "${product.name}" (${product.category}): ${product.description} Luz natural lateral, ângulo de 45 graus, apetitoso`,
    booking: `Fotografia editorial do ambiente e dos instrumentos do serviço "${product.name}" (${product.category}), sem rostos`,
    services: `Fotografia editorial que representa o serviço "${product.name}" (${product.category}), sem rostos`,
  };
  return (
    `${scene[app] ?? `Foto de estúdio de produto para e-commerce: "${product.name}" (${product.category}). Fundo limpo e neutro, iluminação suave, sem pessoas`}. ` +
    `Sem texto e sem logotipos. Estilo coerente com a marca "${brand.name}", cores próximas de ${paletteOf(brand).accent}.`
  );
};

/* ————————————————————————— dados de exemplo ————————————————————————— */

const SAMPLE: Record<AppId, { name: string; hero: string; subtitle: string; tagline: string; cta: string; mood: MoodId }> = {
  store: { name: 'Minha Loja', hero: 'Escolhido a dedo, do jeito certo', subtitle: 'Peças que a gente usaria em casa. Escolha a sua e receba onde quiser.', tagline: 'Pouca coisa, bem escolhida', cta: 'Ver produtos', mood: 'noturno' },
  menu: { name: 'Meu Restaurante', hero: 'A fome não espera. A cozinha também não', subtitle: 'Peça por aqui e acompanhe do fogão até a sua porta.', tagline: 'Comida feita na hora', cta: 'Ver cardápio', mood: 'brasa' },
  booking: { name: 'Meu Estúdio', hero: 'Seu horário está esperando', subtitle: 'Escolha o serviço, o dia e a hora. Leva menos de um minuto.', tagline: 'Hora marcada, sem espera', cta: 'Agendar horário', mood: 'cereja' },
  services: { name: 'Meus Serviços', hero: 'Conte o problema. A gente resolve', subtitle: 'Peça um orçamento agora e receba uma resposta de gente de verdade.', tagline: 'Serviço bem feito', cta: 'Pedir orçamento', mood: 'mel' },
  blog: { name: 'Meu Blog', hero: 'Animes e jogos para a próxima madrugada', subtitle: 'Resenhas curtas, sugestões certeiras e um gato que não dorme.', tagline: 'Animes e jogos sem enrolação', cta: 'Ler posts', mood: 'noturno' },
  travel: { name: 'Meu Roteiro', hero: 'Diga para onde. O roteiro sai pronto', subtitle: 'Conte o destino, os dias e o que você gosta. A gente organiza a viagem.', tagline: 'Viagens dia a dia', cta: 'Planejar viagem', mood: 'mare' },
};

/** Itens prontos de cada app: [nome, preço, descrição, categoria, ilustração, minutos]. */
const SAMPLE_ITEMS: Partial<Record<AppId, [string, number, string, string, ArtId, number?][]>> = {
  store: [
    ['Camiseta de algodão', 79.9, 'Malha macia e corte reto. Não encolhe na lavagem.', 'Vestuário', 'camiseta'],
    ['Tênis de todo dia', 249.9, 'Leve, com solado que segura no piso molhado.', 'Vestuário', 'tenis'],
    ['Mochila compacta', 189.9, 'Cabe notebook de 14 polegadas e a marmita.', 'Acessórios', 'bolsa'],
    ['Caderno pontilhado', 39.9, 'Papel grosso, 160 páginas, abre por completo.', 'Papelaria', 'livro'],
    ['Vaso com suculenta', 54.9, 'Pede pouca água e gosta de janela.', 'Casa', 'planta'],
    ['Caixa presente', 129.9, 'Três itens da loja, embalados e com cartão.', 'Presentes', 'presente'],
  ],
  menu: [
    ['Smash da casa', 32.9, 'Dois discos na chapa, queijo derretido, picles e molho no pão macio.', 'Principais', 'hamburguer'],
    ['Pizza margherita', 54.9, 'Molho de tomate, muçarela, manjericão e borda alta.', 'Principais', 'pizza'],
    ['Bowl de frango', 36.9, 'Arroz, frango grelhado, legumes tostados e molho cítrico.', 'Principais', 'prato'],
    ['Batata rústica', 22.9, 'Crocante por fora, com alecrim e páprica.', 'Para acompanhar', 'porcao'],
    ['Limonada da casa', 12.9, 'Limão espremido na hora, com ou sem açúcar.', 'Para acompanhar', 'bebida'],
    ['Bolo de chocolate', 18.9, 'Fatia úmida com calda quente.', 'Para acompanhar', 'doce'],
  ],
  booking: [
    ['Corte de cabelo', 70, 'Conversa rápida, corte e finalização.', 'Cabelo e barba', 'tesoura', 45],
    ['Barba na toalha quente', 50, 'Desenho, navalha e hidratação.', 'Cabelo e barba', 'barba', 30],
    ['Corte e barba', 110, 'Os dois no mesmo horário, sem pressa.', 'Cabelo e barba', 'tesoura', 75],
    ['Manicure', 45, 'Cutícula, lixa e esmaltação.', 'Cuidados', 'esmalte', 45],
    ['Limpeza de pele', 120, 'Higienização, extração e máscara calmante.', 'Cuidados', 'spa', 60],
    ['Massagem relaxante', 140, 'Pressão média, com foco em costas e ombros.', 'Cuidados', 'spa', 60],
  ],
  services: [
    ['Visita e diagnóstico', 150, 'Vamos até você, avaliamos o caso e dizemos o que precisa ser feito.', 'Primeiro passo', 'documento'],
    ['Pequenos reparos', 220, 'Aquela lista de consertos da casa, resolvida em um dia.', 'Execução', 'ferramenta'],
    ['Projeto completo', 1800, 'Do desenho à entrega, com prazo e etapas combinados.', 'Execução', 'casa'],
  ],
};

/** Marca de exemplo, usada quando a IA está desligada ou indisponível. */
export const sampleBrand = (req: GenerationRequest): Brand => {
  const sample = SAMPLE[req.app];
  return {
    name: req.businessName || sample.name,
    tagline: sample.tagline,
    description: clean(req.purpose, 200),
    mood: sample.mood,
    copy: {
      heroTitle: sample.hero,
      heroSubtitle: sample.subtitle,
      ctaLabel: sample.cta,
      aboutTitle: 'Quem está por trás',
      aboutText: clean(req.purpose, 360),
    },
  };
};

/** Catálogo pronto para quando não há IA: genérico, mas com cara de negócio de verdade. */
export const sampleCatalog = (app: AppId = 'store'): Catalog => ({
  fields: [],
  products: (SAMPLE_ITEMS[app] ?? SAMPLE_ITEMS.store!).map(([name, price, description, category, art, durationMinutes]) => ({
    name,
    price,
    description,
    category,
    stock: 10,
    art,
    ...(durationMinutes ? { durationMinutes } : {}),
    attributes: {},
  })),
});
