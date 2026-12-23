/**
 * Conteúdo gerado pela IA: identidade (nome, paleta, textos) e catálogo (produtos e campos próprios).
 * Aqui ficam os tipos, os schemas enviados à Gemini, os prompts, a validação com zod e os dados
 * de exemplo usados quando não há IA. Servidor web, app desktop e CLI usam exatamente este código.
 *
 * A validação é determinística: se a resposta da IA não passa, `generateValidated` devolve os erros
 * para a IA e tenta de novo; se continuar errada, quem chamou recebe o erro e usa dados de exemplo.
 */
import { z } from 'zod';
import { AppId, APPS } from './catalog';
import { LIMITS } from './config';

/* ————————————————————————— tipos ————————————————————————— */

export interface Palette {
  /** Fundo da página. */
  background: string;
  /** Fundo de cartões, campos e cabeçalho. */
  surface: string;
  /** Texto principal. */
  text: string;
  /** Texto secundário. */
  muted: string;
  /** Cor de destaque (botões, links). */
  accent: string;
  /** Texto sobre a cor de destaque. */
  accentText: string;
}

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
  palette: Palette;
  copy: SiteCopy;
  style: SiteStyle;
}

/** Personalidade tipográfica e formato dos cantos. */
export type FontStyle = 'moderna' | 'editorial' | 'amigavel' | 'marcante';
export type CornerStyle = 'reto' | 'suave' | 'redondo';
export interface SiteStyle {
  font: FontStyle;
  corners: CornerStyle;
}

export const FONT_STYLES: Record<FontStyle, { heading: string; body: string; label: string }> = {
  moderna: { heading: 'Sora', body: 'Inter', label: 'Moderna: limpa e direta' },
  editorial: { heading: 'Fraunces', body: 'Inter', label: 'Editorial: serifada, sofisticada' },
  amigavel: { heading: 'Nunito', body: 'Nunito', label: 'Amigável: arredondada, próxima' },
  marcante: { heading: 'Archivo Black', body: 'Archivo', label: 'Marcante: pesada, urbana' },
};
export const CORNER_RADIUS: Record<CornerStyle, string> = { reto: '3px', suave: '12px', redondo: '22px' };
export const DEFAULT_STYLE: SiteStyle = { font: 'moderna', corners: 'suave' };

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
}

/** Erro causado pela entrada do usuário (vira HTTP 400 no servidor). */
export class InputError extends Error {}

/** Resposta da IA fora do formato. `issues` vai de volta para a IA na nova tentativa. */
export class AiValidationError extends Error {
  constructor(public readonly issues: string[]) {
    super(`Resposta da IA inválida: ${issues.slice(0, 4).join('; ')}`);
  }
}

/* ————————————————————————— cores ————————————————————————— */

const HEX = /^#[0-9a-fA-F]{6}$/;

const luminance = (hex: string): number => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** Razão de contraste WCAG entre duas cores #RRGGBB (1 a 21). */
export const contrast = (a: string, b: string): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

/** Regras de legibilidade que toda paleta precisa cumprir. */
export const PALETTE_RULES: { a: keyof Palette; b: keyof Palette; min: number; label: string }[] = [
  { a: 'text', b: 'background', min: 7, label: 'texto sobre o fundo' },
  { a: 'text', b: 'surface', min: 4.5, label: 'texto sobre os cartões' },
  { a: 'muted', b: 'background', min: 4.5, label: 'texto secundário sobre o fundo' },
  { a: 'accentText', b: 'accent', min: 4.5, label: 'texto do botão sobre o destaque' },
  { a: 'accent', b: 'background', min: 3, label: 'destaque sobre o fundo' },
];
const MAX_DARK_LUMINANCE = 0.06;
const MIN_LIGHT_LUMINANCE = 0.75;
export const isLightPalette = (p: Palette): boolean => luminance(p.background) > 0.4;

const mix = (a: string, b: string, t: number): string =>
  `#${[1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('')}`;

/**
 * Conserta por cálculo o que não muda a cara da marca: o texto do botão e o texto secundário.
 * Fundo, texto e destaque são decisões do diretor de arte e continuam sujeitos à validação.
 */
export const repairPalette = (value: unknown): unknown => {
  const p = value as Palette;
  if (!p || typeof p !== 'object' || ![p.background, p.text, p.muted, p.accent, p.accentText].every((c) => typeof c === 'string' && HEX.test(c))) return value;
  const fixed = { ...p };
  if (contrast(p.accentText, p.accent) < 4.5) {
    fixed.accentText = ['#ffffff', '#0b0b0c'].sort((a, b) => contrast(b, p.accent) - contrast(a, p.accent))[0];
  }
  for (let t = 0.1; contrast(fixed.muted, p.background) < 4.5 && t <= 1; t += 0.1) fixed.muted = mix(p.muted, p.text, t);
  return fixed;
};

/* ————————————————————————— schemas zod ————————————————————————— */

const clean = (value: string, max: number) => value.replace(/\s+/g, ' ').trim().slice(0, max);

const text = (max: number) =>
  z
    .string({ error: 'precisa ser texto' })
    .transform((s) => clean(s, max))
    .pipe(z.string().min(1, 'não pode ficar vazio'));

const hex = z
  .string({ error: 'precisa ser uma cor' })
  .trim()
  .regex(HEX, 'use o formato #RRGGBB')
  .transform((s) => s.toLowerCase());

/** Apps de tema escuro só aceitam fundo escuro; os demais aceitam claro ou escuro (nunca meio-termo). */
export const paletteSchemaFor = (themes: 'dark' | 'both') => z
  .object({ background: hex, surface: hex, text: hex, muted: hex, accent: hex, accentText: hex })
  .superRefine((p, ctx) => {
    const lum = luminance(p.background);
    if (themes === 'dark' && lum > MAX_DARK_LUMINANCE) {
      ctx.addIssue({ code: 'custom', path: ['background'], message: 'o fundo precisa ser escuro (este template é de tema escuro)' });
    }
    if (themes === 'both' && lum > MAX_DARK_LUMINANCE && lum < MIN_LIGHT_LUMINANCE) {
      ctx.addIssue({ code: 'custom', path: ['background'], message: 'o fundo precisa ser bem claro ou bem escuro, não um tom médio' });
    }
    for (const rule of PALETTE_RULES) {
      const ratio = contrast(p[rule.a], p[rule.b]);
      if (ratio < rule.min) {
        ctx.addIssue({
          code: 'custom',
          path: [rule.a],
          message: `contraste de ${rule.label} é ${ratio.toFixed(1)}:1, precisa de pelo menos ${rule.min}:1`,
        });
      }
    }
  });

export const CopySchema = z.object({
  heroTitle: text(60),
  heroSubtitle: text(160),
  ctaLabel: text(24),
  aboutTitle: text(50),
  aboutText: text(360),
});

export const StyleSchema = z.object({
  font: z.enum(['moderna', 'editorial', 'amigavel', 'marcante'], { error: 'use moderna, editorial, amigavel ou marcante' }),
  corners: z.enum(['reto', 'suave', 'redondo'], { error: 'use reto, suave ou redondo' }),
});

export const brandSchemaFor = (app: AppId) =>
  z.object({
    name: text(40),
    tagline: text(80),
    description: text(200),
    palette: paletteSchemaFor(APPS[app].themes),
    copy: CopySchema,
    style: StyleSchema.default(DEFAULT_STYLE),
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
      products: c.products.slice(0, LIMITS.products).map(({ attributes, durationMinutes, ...p }) => {
        const given = new Map(attributes.map((a) => [a.key, a.value]));
        return {
          ...p,
          ...(durationMinutes ? { durationMinutes } : {}),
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
  return parseWith(brandSchemaFor(req.app), input);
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
        required: ['name', 'price', 'description', 'category', 'stock', 'attributes'],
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
  return { app: req.app, businessName: clean(String(req.businessName ?? ''), LIMITS.businessName), purpose };
};

export const productImagePrompt = (product: Product, brand: Brand, app: AppId = 'store'): string => {
  const scene: Partial<Record<AppId, string>> = {
    menu: `Fotografia gastronômica de "${product.name}" (${product.category}): ${product.description} Luz natural lateral, ângulo de 45 graus, apetitoso`,
    booking: `Fotografia editorial do ambiente e dos instrumentos do serviço "${product.name}" (${product.category}), sem rostos`,
    services: `Fotografia editorial que representa o serviço "${product.name}" (${product.category}), sem rostos`,
  };
  return (
    `${scene[app] ?? `Foto de estúdio de produto para e-commerce: "${product.name}" (${product.category}). Fundo limpo e neutro, iluminação suave, sem pessoas`}. ` +
    `Sem texto e sem logotipos. Estilo coerente com a marca "${brand.name}", cores próximas de ${brand.palette.accent}.`
  );
};

/* ————————————————————————— dados de exemplo ————————————————————————— */

export const DEFAULT_PALETTE: Record<AppId, Palette> = {
  store: { background: '#0b0b0c', surface: '#17171a', text: '#f5f5f5', muted: '#a3a3a3', accent: '#f5f5f5', accentText: '#0b0b0c' },
  menu: { background: '#fffaf3', surface: '#ffffff', text: '#2a1a12', muted: '#75594a', accent: '#c2410c', accentText: '#ffffff' },
  booking: { background: '#f7f8f6', surface: '#ffffff', text: '#17231d', muted: '#566259', accent: '#1f6f4e', accentText: '#ffffff' },
  services: { background: '#0c1020', surface: '#161c31', text: '#eef1fb', muted: '#a3acc8', accent: '#8ea2ff', accentText: '#0a0f22' },
  blog: { background: '#080d09', surface: '#111a13', text: '#e8f5e9', muted: '#9bb59f', accent: '#22c55e', accentText: '#04130a' },
  travel: { background: '#07111a', surface: '#0f1c28', text: '#e6f1fb', muted: '#93a9bd', accent: '#38bdf8', accentText: '#04121c' },
};

const SAMPLE: Record<AppId, { name: string; cta: string; style: SiteStyle }> = {
  store: { name: 'Minha Loja', cta: 'Ver produtos', style: { font: 'moderna', corners: 'reto' } },
  menu: { name: 'Meu Restaurante', cta: 'Ver cardápio', style: { font: 'amigavel', corners: 'redondo' } },
  booking: { name: 'Meu Estúdio', cta: 'Agendar horário', style: { font: 'editorial', corners: 'suave' } },
  services: { name: 'Meus Serviços', cta: 'Pedir orçamento', style: { font: 'moderna', corners: 'suave' } },
  blog: { name: 'Meu Blog', cta: 'Ler posts', style: DEFAULT_STYLE },
  travel: { name: 'Meu Roteiro', cta: 'Planejar viagem', style: DEFAULT_STYLE },
};

/** Marca de exemplo, usada quando a IA está desligada ou indisponível. */
export const sampleBrand = (req: GenerationRequest): Brand => {
  const app = APPS[req.app];
  const sample = SAMPLE[req.app];
  const name = req.businessName || sample.name;
  return {
    name,
    tagline: app.tagline,
    description: clean(req.purpose, 200),
    palette: DEFAULT_PALETTE[req.app],
    copy: {
      heroTitle: name,
      heroSubtitle: app.tagline,
      ctaLabel: sample.cta,
      aboutTitle: 'Sobre',
      aboutText: clean(req.purpose, 360),
    },
    style: sample.style,
  };
};

/** Catálogo de exemplo, claramente genérico, para quando não há IA. */
export const sampleCatalog = (app: AppId = 'store'): Catalog => {
  const def = APPS[app].catalog ?? APPS.store.catalog!;
  const label = def.one[0].toUpperCase() + def.one.slice(1);
  return {
    fields: [],
    products: [49.9, 89.9, 129.9, 199.9].map((price, i) => ({
      name: `${label} de exemplo ${i + 1}`,
      price,
      description: 'Edite este item no painel admin.',
      category: 'Exemplo',
      stock: 10,
      ...(def.withDuration ? { durationMinutes: 30 * (1 + (i % 3)) } : {}),
      attributes: {},
    })),
  };
};

/** Imagem SVG de placeholder (honesta: diz que é um placeholder). */
export const placeholderSvg = (label: string, accent: string, background = '#111827'): string => {
  const safe = label.replace(/[<>&"']/g, '').slice(0, 40);
  const color = HEX.test(accent) ? accent : '#9ca3af';
  const bg = HEX.test(background) ? background : '#111827';
  // Composição abstrata variada pelo nome, para o catálogo não parecer repetido.
  let seed = 7;
  for (const ch of label) seed = (seed * 31 + ch.charCodeAt(0)) % 9973;
  const x = 120 + (seed % 360);
  const y = 110 + (seed % 240);
  const rot = seed % 90;
  const initial = (safe.trim()[0] ?? '?').toUpperCase();
  return `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="0 0 600 600">
  <title>${safe} (imagem provisória)</title>
  <rect width="600" height="600" fill="${bg}"/>
  <rect width="600" height="600" fill="${color}" opacity="0.14"/>
  <circle cx="${x}" cy="${y}" r="${150 + (seed % 90)}" fill="${color}" opacity="0.22"/>
  <rect x="${600 - x - 110}" y="${600 - y - 90}" width="220" height="220" rx="36" fill="${color}" opacity="0.18" transform="rotate(${rot} ${600 - x} ${600 - y})"/>
  <text x="300" y="372" text-anchor="middle" font-family="Georgia, serif" font-size="220" font-weight="700" fill="${color}">${initial}</text>
</svg>
`;
};
