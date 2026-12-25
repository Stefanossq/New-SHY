/**
 * Modelos de IA usados pelo gerador. Um único lugar para trocar de modelo.
 * O servidor aceita sobrescrever via variáveis GEMINI_MODEL e GEMINI_IMAGE_MODEL.
 * Referência: https://ai.google.dev/gemini-api/docs/models
 */
export const DEFAULT_TEXT_MODEL = 'gemini-3.8-flash';
export const DEFAULT_IMAGE_MODEL = 'gemini-3.1-flash-image';

/** Usados, nesta ordem, quando o modelo principal está sobrecarregado (429/5xx) ou não responde a tempo. */
export const FALLBACK_TEXT_MODELS = ['gemini-3.6-flash', 'gemini-3.1-flash-lite'];

/** Se o modelo não responder neste tempo, o próximo é chamado em paralelo e vale a primeira resposta. */
export const HEDGE_MS = 10_000;

/** Tempo máximo de uma chamada de texto. */
export const TEXT_TIMEOUT_MS = 45_000;

/** Ler uma foto cheia de itens demora mais que escrever um texto. */
export const PHOTO_HEDGE_MS = 25_000;
export const PHOTO_TIMEOUT_MS = 90_000;

/** Limites de entrada aceitos pelo gerador (protegem custo e prompt). */
export const LIMITS = {
  businessName: 60,
  purpose: 600,
  instruction: 300,
  /** Itens que a IA cria sozinha. */
  products: 8,
  /** Itens lidos de uma foto do cliente. */
  scanItems: 80,
  /** Foto em base64 (cerca de 7 MB de arquivo). */
  photoBase64: 9_500_000,
} as const;
