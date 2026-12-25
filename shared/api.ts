/** Contrato HTTP entre a interface web e o servidor do gerador. */
import type { AgentEvent, Plan, RefineResult, Studio, StudioResult } from './agents';
import type { AppId } from './catalog';
import type { Brand, GenerationRequest, Product } from './content';

export interface HealthResponse {
  ai: boolean;
  images: boolean;
  textModel: string;
  imageModel: string;
}

export interface PlanRequest { idea: string }
export type PlanResponse = Plan;
export interface StudioRequest { request: GenerationRequest }
export interface RefineRequest { request: GenerationRequest; studio: Studio; instruction: string }
export interface ImageRequest { product: Product; brand: Brand; app: AppId }

/** Cada linha da resposta de /api/studio e /api/refine é um destes objetos (NDJSON). */
export type StreamLine<T extends StudioResult | RefineResult = StudioResult> =
  | { type: 'event'; event: AgentEvent }
  | { type: 'result'; result: T }
  | { type: 'error'; error: string };

export interface GeneratedImage {
  base64: string;
  mimeType: string;
}

export interface ApiError { error: string }

export const extFromMime = (mime: string): 'png' | 'jpg' | 'webp' =>
  mime.includes('jpeg') || mime.includes('jpg') ? 'jpg' : mime.includes('webp') ? 'webp' : 'png';
