/**
 * Acesso à IA a partir da interface.
 * - Web: chama o servidor do gerador (a chave fica no .env do servidor).
 * - Desktop: chama o backend Rust, que usa a chave guardada no cofre do Windows.
 * A equipe de agentes é a mesma nos dois casos (shared/agents.ts).
 */
import { DEFAULT_IMAGE_MODEL, DEFAULT_TEXT_MODEL, FALLBACK_TEXT_MODELS, HEDGE_MS, PHOTO_HEDGE_MS } from '../../shared/config';
import type { GeneratedImage, HealthResponse, StreamLine } from '../../shared/api';
import { guessPlan, planProject, refineStudio, runStudio, type AgentEvent, type Llm, type Plan, type RefineResult, type Studio, type StudioResult } from '../../shared/agents';
import type { AppId } from '../../shared/catalog';
import { productImagePrompt, type Brand, type GenerationRequest, type Product } from '../../shared/content';
import { withFallback } from '../../shared/gemini';
import { scanPhoto, type Photo, type PhotoScan } from '../../shared/scan';
import { callDesktop, isDesktop } from './platform';

export interface AiStatus {
  available: boolean;
  images: boolean;
  textModel: string;
  /** Motivo quando a IA não está disponível. */
  reason?: string;
}

const post = async <T>(url: string, body: unknown): Promise<T> => {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Erro HTTP ${res.status}`);
  return data as T;
};

export const getAiStatus = async (): Promise<AiStatus> => {
  if (isDesktop()) {
    try {
      const has = await callDesktop<boolean>('has_api_key');
      return has
        ? { available: true, images: true, textModel: DEFAULT_TEXT_MODEL }
        : { available: false, images: false, textModel: DEFAULT_TEXT_MODEL, reason: 'Nenhuma chave Gemini salva neste computador.' };
    } catch (err) {
      return { available: false, images: false, textModel: DEFAULT_TEXT_MODEL, reason: String(err) };
    }
  }
  try {
    const res = await fetch('/api/health');
    const health = (await res.json()) as HealthResponse;
    return health.ai
      ? { available: true, images: health.images, textModel: health.textModel }
      : { available: false, images: false, textModel: health.textModel, reason: 'O servidor não tem GEMINI_API_KEY configurada.' };
  } catch {
    return { available: false, images: false, textModel: DEFAULT_TEXT_MODEL, reason: 'Servidor do gerador indisponível.' };
  }
};

// No desktop só a chamada HTTP é feita em Rust; a equipe de agentes roda aqui, com o mesmo código do servidor.
const desktopLlm: Llm = {
  call: (prompt, schema, photo) =>
    withFallback(
      [DEFAULT_TEXT_MODEL, ...FALLBACK_TEXT_MODELS],
      (model) =>
        callDesktop<unknown>('gemini_generate_json', { model, prompt, schema, photo }).catch((err) => {
          throw err instanceof Error ? err : new Error(String(err));
        }),
      { hedgeMs: photo ? PHOTO_HEDGE_MS : HEDGE_MS },
    ),
};

/** Lê a resposta NDJSON do servidor: eventos dos agentes e, no fim, o resultado. */
export const readStream = async <T extends StudioResult | RefineResult>(res: Response, emit: (e: AgentEvent) => void): Promise<T> => {
  if (!res.ok || !res.body) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || `Erro HTTP ${res.status}`);
  }
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '';
  for (;;) {
    const { value, done } = await reader.read();
    buffer += value ?? '';
    const lines = buffer.split('\n');
    buffer = lines.pop()!;
    for (const raw of lines) {
      if (!raw.trim()) continue;
      const line = JSON.parse(raw) as StreamLine<T>;
      if (line.type === 'event') emit(line.event);
      else if (line.type === 'error') throw new Error(line.error);
      else return line.result;
    }
    if (done) throw new Error('A conexão com o servidor caiu antes do fim. Tente de novo.');
  }
};

const postStream = <T extends StudioResult | RefineResult>(url: string, body: unknown, emit: (e: AgentEvent) => void, signal?: AbortSignal) =>
  fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal }).then((res) => readStream<T>(res, emit));

/** Da ideia ao app certo. Sem IA (ou se ela falhar) usa as palavras-chave do catálogo. */
export const aiPlan = async (idea: string, ai: AiStatus | null): Promise<Plan> => {
  if (!ai?.available) return guessPlan(idea);
  try {
    return isDesktop() ? await planProject(desktopLlm, idea) : await post<Plan>('/api/plan', { idea });
  } catch {
    return guessPlan(idea);
  }
};

/** Lê a foto do cardápio ou da tabela de preços. */
export const aiScan = (photo: Photo): Promise<PhotoScan> => (isDesktop() ? scanPhoto(desktopLlm, photo) : post<PhotoScan>('/api/scan', { photo }));

export const aiStudio = (request: GenerationRequest, emit: (e: AgentEvent) => void, signal?: AbortSignal): Promise<StudioResult> =>
  isDesktop() ? runStudio({ ...desktopLlm, signal }, request, emit) : postStream<StudioResult>('/api/studio', { request }, emit, signal);

export const aiRefine = (request: GenerationRequest, studio: Studio, instruction: string, emit: (e: AgentEvent) => void): Promise<RefineResult> =>
  isDesktop() ? refineStudio(desktopLlm, request, studio, instruction, emit) : postStream<RefineResult>('/api/refine', { request, studio, instruction }, emit);

export const aiImage = async (product: Product, brand: Brand, app: AppId): Promise<GeneratedImage> =>
  isDesktop()
    ? callDesktop<GeneratedImage>('gemini_generate_image', { model: DEFAULT_IMAGE_MODEL, prompt: productImagePrompt(product, brand, app) })
    : post<GeneratedImage>('/api/image', { product, brand, app });
