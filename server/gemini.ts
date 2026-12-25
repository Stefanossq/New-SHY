/**
 * Chamadas à Gemini feitas pelo servidor web (a chave nunca vai para o navegador).
 * A implementação fica em shared/gemini.ts, a mesma usada pela CLI.
 */
import { DEFAULT_IMAGE_MODEL, DEFAULT_TEXT_MODEL } from '../shared/config';
import * as gemini from '../shared/gemini';
import type { Llm } from '../shared/agents';
import type { AppId } from '../shared/catalog';
import type { Brand, Product } from '../shared/content';

export const textModel = () => process.env.GEMINI_MODEL || DEFAULT_TEXT_MODEL;
export const imageModel = () => process.env.GEMINI_IMAGE_MODEL || DEFAULT_IMAGE_MODEL;
export const hasKey = () => Boolean(process.env.GEMINI_API_KEY);
export const imagesEnabled = () => hasKey() && process.env.GENERATE_IMAGES !== '0';

const options = (signal?: AbortSignal): gemini.GeminiOptions => {
  if (!process.env.GEMINI_API_KEY) throw new Error('GEMINI_API_KEY não configurada no servidor.');
  return {
    apiKey: process.env.GEMINI_API_KEY,
    textModel: textModel(),
    imageModel: imageModel(),
    signal,
    onFallback: (model, reason) => console.warn(`[gerador] usando ${model}: ${reason}`),
  };
};

export const llm = (signal?: AbortSignal): Llm => {
  const opts = options(signal);
  return { call: (prompt, schema, photo) => gemini.geminiJson(opts, prompt, schema, photo), signal };
};
export const generateImage = (product: Product, brand: Brand, app: AppId) => gemini.generateImage(options(), product, brand, app);
