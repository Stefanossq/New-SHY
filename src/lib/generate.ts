/**
 * Um projeto na interface: o que o cliente pediu + o que a equipe criou + as imagens.
 * Os arquivos são sempre derivados disso por `projectFiles`, então prévia, edição e zip nunca divergem.
 */
import { APPS, type AppId, type FeatureId } from '../../shared/catalog';
import { sampleStudio, type AgentEvent, type Studio } from '../../shared/agents';
import { compose, slugify, type FileMap, type ProductImage } from '../../shared/compose';
import { artFor, artSvg } from '../../shared/art';
import { paletteOf } from '../../shared/moods';
import { extFromMime } from '../../shared/api';
import { normalizeRequest, type Brand, type Catalog, type GenerationRequest, type Product } from '../../shared/content';
import { aiImage, aiRefine, aiStudio, type AiStatus } from './ai';
import { TEMPLATE_SOURCE } from './templates';

export const GENERATOR_VERSION: string = __APP_VERSION__;

export interface WizardInput {
  app: AppId;
  businessName: string;
  purpose: string;
  features: FeatureId[];
  useAI: boolean;
  /** Itens lidos da foto do cliente. */
  catalog?: Catalog;
}

export interface Project {
  input: WizardInput;
  studio: Studio;
  /** Fotos feitas pela IA, pelo nome do item. Quem não tem foto usa uma ilustração do traço. */
  photos: Record<string, { base64: string; mimeType: string }>;
  contentSource: 'ai' | 'sample';
  warnings: string[];
}

const requestOf = (input: WizardInput): GenerationRequest => normalizeRequest(input);

const imageOf = (project: Project, product: Product): ProductImage => {
  const photo = project.photos[product.name];
  if (photo) return { ext: extFromMime(photo.mimeType), content: { base64: photo.base64 } };
  const index = project.studio.catalog?.products.indexOf(product) ?? 0;
  return { ext: 'svg', content: artSvg(artFor(product, project.input.app), paletteOf(project.studio.brand), Math.max(0, index)) };
};

/** URL da imagem de um item para mostrar no navegador. */
export const imageUrl = (project: Project, product: Product): string => {
  const photo = project.photos[product.name];
  if (photo) return `data:${photo.mimeType};base64,${photo.base64}`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(imageOf(project, product).content as string)}`;
};

export const projectSlug = (project: Project) => slugify(project.studio.brand.name, APPS[project.input.app].defaultSlug);

export const projectFiles = (project: Project): FileMap => {
  const { studio, input } = project;
  return compose(
    {
      app: input.app,
      features: input.features,
      slug: projectSlug(project),
      brand: studio.brand,
      products: studio.catalog?.products,
      productFields: studio.catalog?.fields,
      productImages: studio.catalog?.products.map((p) => imageOf(project, p)),
      contentSource: project.contentSource,
      generatorVersion: GENERATOR_VERSION,
    },
    TEMPLATE_SOURCE,
  );
};

/** Fotografa os itens que ainda não têm foto, dois por vez. */
const takePhotos = async (project: Project, ai: AiStatus, onProgress: (message: string) => void): Promise<Project> => {
  const products = project.studio.catalog?.products ?? [];
  const missing = products.filter((p) => !project.photos[p.name]);
  // Foto inventada de um prato que existe enganaria quem compra: a lista do cliente fica com as ilustrações.
  if (project.input.catalog || !ai.images || !missing.length) return project;
  const photos = { ...project.photos };
  let done = 0;
  let failure = '';
  const queue = [...missing];
  const worker = async () => {
    for (let p = queue.shift(); p; p = queue.shift()) {
      onProgress(`Fotografando ${++done} de ${missing.length}: ${p.name}`);
      try {
        photos[p.name] = await aiImage(p, project.studio.brand, project.input.app);
      } catch (err) {
        failure ||= err instanceof Error ? err.message : String(err);
      }
    }
  };
  await Promise.all([worker(), worker()]);
  return { ...project, photos, warnings: failure ? [...project.warnings, `Fotos: ${failure}; usei as ilustrações.`] : project.warnings };
};

export const createProject = async (
  input: WizardInput,
  ai: AiStatus,
  emit: (e: AgentEvent) => void,
  onProgress: (message: string) => void,
  signal?: AbortSignal,
): Promise<Project> => {
  const request = requestOf(input);
  if (!input.useAI || !ai.available) {
    return { input, studio: sampleStudio(request), photos: {}, contentSource: 'sample', warnings: [] };
  }
  const { failed, warnings, ...studio } = await aiStudio(request, emit, signal);
  const usedSample = failed.some((a) => a !== 'critic' && a !== 'strategist');
  return takePhotos({ input, studio, photos: {}, contentSource: usedSample ? 'sample' : 'ai', warnings }, ai, onProgress);
};

export const refineProject = async (
  project: Project,
  instruction: string,
  ai: AiStatus,
  emit: (e: AgentEvent) => void,
  onProgress: (message: string) => void,
): Promise<{ project: Project; reply: string; changed: boolean }> => {
  const { reply, changed, failed: _failed, warnings: _warnings, ...studio } = await aiRefine(requestOf(project.input), project.studio, instruction, emit);
  const renamed = studio.brand.name !== project.studio.brand.name;
  const next = await takePhotos({ ...project, studio }, ai, onProgress);
  return { project: next, reply, changed: changed.length > 0 || renamed };
};

/** Edição manual da marca (sem IA). A nota do crítico deixa de valer. */
export const editBrand = (project: Project, patch: Partial<Brand>): Project => ({
  ...project,
  studio: { ...project.studio, brand: { ...project.studio.brand, ...patch }, review: undefined },
});
