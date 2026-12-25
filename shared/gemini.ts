/**
 * Cliente mínimo da API Gemini (REST, só `fetch`). Usado pelo servidor web e pela CLI;
 * o app desktop faz a mesma chamada em Rust. A orquestração e a validação ficam em shared/agents.ts.
 */
import { FALLBACK_TEXT_MODELS, HEDGE_MS, PHOTO_HEDGE_MS, PHOTO_TIMEOUT_MS, TEXT_TIMEOUT_MS } from './config';
import type { Photo } from './scan';
import { AiValidationError, isTransientError, parseModelJson, productImagePrompt, type Brand, type GeminiSchema, type Product } from './content';
import type { AppId } from './catalog';
import type { GeneratedImage } from './api';

const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models';

export interface GeminiOptions {
  apiKey: string;
  textModel: string;
  imageModel: string;
  signal?: AbortSignal;
  onFallback?: (model: string, reason: string) => void;
}

/** Mensagem curta e legível em vez do JSON cru do Google. */
const errorMessage = (status: number, body: string): string => {
  let message = body;
  try {
    message = JSON.parse(body)?.error?.message ?? body;
  } catch {
    /* corpo não é JSON */
  }
  return `Gemini HTTP ${status}: ${String(message).slice(0, 300)}`;
};

const callModel = async (opts: GeminiOptions, model: string, body: unknown, timeoutMs: number): Promise<any> => {
  const res = await fetch(`${ENDPOINT}/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': opts.apiKey },
    body: JSON.stringify(body),
    signal: AbortSignal.any([AbortSignal.timeout(timeoutMs), ...(opts.signal ? [opts.signal] : [])]),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(errorMessage(res.status, text));
  return JSON.parse(text);
};

const firstText = (resp: any): string | undefined =>
  resp?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('') || undefined;

/** Modelos que acabaram de falhar por sobrecarga vão para o fim da fila até este instante. */
const coolingUntil = new Map<string, number>();
const COOL_DOWN_MS = 60_000;

export interface FallbackOptions {
  /** Tempo de espera antes de chamar o próximo modelo em paralelo. */
  hedgeMs?: number;
  signal?: AbortSignal;
  onFallback?: (model: string, reason: string) => void;
}

/**
 * Corrida entre modelos: começa pelo principal; se ele falhar por sobrecarga, ou só demorar mais que
 * `hedgeMs`, o próximo entra em paralelo. Vale a primeira resposta boa, e as outras são canceladas.
 * Erros permanentes (chave inválida, pedido malformado) encerram na hora.
 */
export const withFallback = <T>(
  models: string[],
  call: (model: string, signal: AbortSignal) => Promise<T>,
  { hedgeMs = HEDGE_MS, signal, onFallback }: FallbackOptions = {},
): Promise<T> => {
  const cooling = (m: string) => (coolingUntil.get(m) ?? 0) > Date.now();
  const unique = [...new Set(models)];
  const queue = [...unique.filter((m) => !cooling(m)), ...unique.filter(cooling)];
  const race = new AbortController();
  const abort = () => race.abort(signal?.reason);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running = 0;

  return new Promise<T>((resolve, reject) => {
    const next = (why?: string) => {
      clearTimeout(timer);
      const model = queue.shift();
      if (!model) return;
      if (why) onFallback?.(model, why);
      running++;
      if (queue.length) timer = setTimeout(() => next(`sem resposta em ${Math.round(hedgeMs / 1000)} s`), hedgeMs);
      call(model, race.signal).then(resolve, (err: unknown) => {
        running--;
        const overloaded = (err instanceof Error && err.name === 'TimeoutError') || isTransientError(err);
        if (overloaded) coolingUntil.set(model, Date.now() + COOL_DOWN_MS);
        // Resposta fora do formato também é problema daquele modelo só se outro ainda estiver na corrida.
        if (race.signal.aborted || (!overloaded && !(running && err instanceof AiValidationError))) reject(err);
        else if (queue.length) next(err instanceof Error ? err.message : String(err));
        else if (!running) reject(err);
      });
    };
    if (signal?.aborted) return reject(signal.reason);
    signal?.addEventListener('abort', () => { abort(); reject(signal.reason); }, { once: true });
    next();
  }).finally(() => {
    clearTimeout(timer);
    race.abort();
  });
};

export const geminiJson = (opts: GeminiOptions, prompt: string, schema: GeminiSchema, photo?: Photo): Promise<unknown> =>
  withFallback(
    [opts.textModel, ...FALLBACK_TEXT_MODELS],
    async (model, signal) =>
      parseModelJson(
        firstText(
          await callModel(
            { ...opts, signal },
            model,
            {
              contents: [{ parts: [...(photo ? [{ inlineData: { mimeType: photo.mimeType, data: photo.base64 } }] : []), { text: prompt }] }],
              generationConfig: { responseMimeType: 'application/json', responseSchema: schema },
            },
            photo ? PHOTO_TIMEOUT_MS : TEXT_TIMEOUT_MS,
          ),
        ),
      ),
    { onFallback: opts.onFallback, signal: opts.signal, hedgeMs: photo ? PHOTO_HEDGE_MS : HEDGE_MS },
  );

export const generateImage = async (opts: GeminiOptions, product: Product, brand: Brand, app: AppId): Promise<GeneratedImage> => {
  const resp = await callModel(
    opts,
    opts.imageModel,
    { contents: [{ parts: [{ text: productImagePrompt(product, brand, app) }] }], generationConfig: { responseModalities: ['IMAGE'] } },
    120_000,
  );
  const part = resp?.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData?.data);
  if (!part) throw new Error('A IA não retornou imagem.');
  return { base64: part.inlineData.data, mimeType: part.inlineData.mimeType ?? 'image/png' };
};
