/**
 * Servidor do gerador (modo web).
 * - Em desenvolvimento serve a interface via Vite; com --prod serve a pasta dist/.
 * - Expõe só endpoints de geração com entrada validada: não é um proxy aberto da Gemini.
 */
import { isMood } from '../shared/moods';
import express, { type Request, type Response, type NextFunction } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { HealthResponse, StreamLine } from '../shared/api';
import { planProject, refineStudio, runStudio, type AgentEvent, type Llm, type RefineResult, type Studio, type StudioResult } from '../shared/agents';
import { APPS } from '../shared/catalog';
import { AiValidationError, InputError, normalizeRequest, parseBrand, parseStoredCatalog, type Brand, type GenerationRequest, type Product } from '../shared/content';
import { parsePhoto, scanPhoto } from '../shared/scan';
import { generateImage, hasKey, imageModel, imagesEnabled, llm, textModel } from './gemini';

try {
  process.loadEnvFile('.env');
} catch {
  // .env é opcional
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const isProd = process.argv.includes('--prod') || process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT) || 3000;

const app = express();
app.disable('x-powered-by');
// Só a rota da foto aceita corpo grande; ela é registrada mais abaixo, depois do limite de chamadas.
const smallBody = express.json({ limit: '128kb' });
app.use((req, res, next) => (req.path === '/api/scan' ? next() : smallBody(req, res, next)));

/** Limite simples por IP para proteger a cota da chave Gemini. */
const WINDOW_MS = 10 * 60 * 1000;
const MAX_CALLS = Number(process.env.RATE_LIMIT ?? 120);
const hits = new Map<string, { count: number; reset: number }>();
/** `cost` é a quantidade aproximada de chamadas ao modelo que a rota faz. */
const rateLimit = (cost: number) => (req: Request, res: Response, next: NextFunction) => {
  const key = req.ip ?? 'local';
  const now = Date.now();
  const entry = hits.get(key);
  if (!entry || entry.reset < now) {
    if (hits.size > 10_000) for (const [k, v] of hits) if (v.reset < now) hits.delete(k);
    hits.set(key, { count: cost, reset: now + WINDOW_MS });
    return next();
  }
  if ((entry.count += cost) > MAX_CALLS) {
    res.status(429).json({ error: 'Muitas gerações seguidas. Tente de novo em alguns minutos.' });
    return;
  }
  next();
};

const handle =
  <T>(fn: (body: any) => Promise<T>) =>
  async (req: Request, res: Response) => {
    if (!hasKey()) {
      res.status(503).json({ error: 'IA indisponível: configure GEMINI_API_KEY no .env do servidor.' });
      return;
    }
    try {
      res.json(await fn(req.body ?? {}));
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error(`[gerador] ${req.path}: ${message}`);
      const status = err instanceof InputError ? 400 : /quota|429|RESOURCE_EXHAUSTED/i.test(message) ? 429 : 502;
      res.status(status).json({ error: message });
    }
  };

/** Rotas longas: transmite o que cada agente está fazendo, uma linha JSON por evento. */
const stream =
  <T extends StudioResult | RefineResult>(prepare: (body: any) => (ai: Llm, emit: (e: AgentEvent) => void) => Promise<T>) =>
  async (req: Request, res: Response) => {
    if (!hasKey()) {
      res.status(503).json({ error: 'IA indisponível: configure GEMINI_API_KEY no .env do servidor.' });
      return;
    }
    let work: ReturnType<typeof prepare>;
    try {
      work = prepare(req.body ?? {});
    } catch (err) {
      const invalid = err instanceof InputError || err instanceof AiValidationError;
      res.status(invalid ? 400 : 500).json({ error: invalid ? (err as Error).message : 'Erro interno.' });
      return;
    }
    // Fechou a página? Para de gastar cota.
    const abort = new AbortController();
    res.on('close', () => abort.abort());
    res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache');
    const send = (line: StreamLine<T>) => {
      if (!res.writableEnded && !res.destroyed) res.write(JSON.stringify(line) + '\n');
    };
    try {
      send({ type: 'result', result: await work(llm(abort.signal), (event) => send({ type: 'event', event })) });
    } catch (err) {
      if (abort.signal.aborted) return;
      const message = err instanceof Error ? err.message : String(err);
      console.error(`[gerador] ${req.path}: ${message}`);
      send({ type: 'error', error: message });
    }
    res.end();
  };

/** O projeto volta do navegador para ser refinado: passa pela mesma validação da resposta da IA. */
const parseStudio = (value: any, request: GenerationRequest): Studio => {
  const brief = Object.fromEntries(
    ['name', 'audience', 'tone', 'positioning', 'visualDirection', 'contentPlan'].map((k) => [k, String(value?.brief?.[k] ?? '').slice(0, 600)]),
  ) as unknown as Studio['brief'];
  return {
    brief,
    brand: parseBrand(value?.brand, { ...request, businessName: '' }),
    catalog: APPS[request.app].catalog ? parseStoredCatalog(value?.catalog) : undefined,
  };
};

const isBrand = (b: any): b is Brand => b && typeof b.name === 'string' && isMood(b.mood);
const isProduct = (p: any): p is Product => p && typeof p.name === 'string' && typeof p.category === 'string';

app.get('/api/health', (_req, res) => {
  const body: HealthResponse = { ai: hasKey(), images: imagesEnabled(), textModel: textModel(), imageModel: imageModel() };
  res.json(body);
});

app.post('/api/plan', rateLimit(1), handle((body) => planProject(llm(), String(body.idea ?? ''))));
app.post('/api/scan', rateLimit(2), express.json({ limit: '10mb' }), handle((body) => scanPhoto(llm(), parsePhoto(body.photo))));
app.post(
  '/api/studio',
  rateLimit(8),
  stream((body) => {
    const request = normalizeRequest(body.request);
    return (ai, emit) => runStudio(ai, request, emit);
  }),
);
app.post(
  '/api/refine',
  rateLimit(3),
  stream((body) => {
    const request = normalizeRequest(body.request);
    const studio = parseStudio(body.studio, request);
    const instruction = String(body.instruction ?? '');
    return (ai, emit) => refineStudio(ai, request, studio, instruction, emit);
  }),
);
app.post(
  '/api/image',
  rateLimit(1),
  handle(async (body) => {
    if (!imagesEnabled()) throw new InputError('Geração de imagens desativada (GENERATE_IMAGES=0).');
    if (!isProduct(body.product) || !isBrand(body.brand) || !Object.hasOwn(APPS, body.app)) throw new InputError('Requisição de imagem inválida.');
    return generateImage(body.product, body.brand, body.app);
  }),
);
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Rota não encontrada.' });
});

async function start() {
  if (isProd) {
    const dist = path.join(root, 'dist');
    app.use(express.static(dist));
    app.get(/.*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')));
  } else {
    const { createServer } = await import('vite');
    const vite = await createServer({ root, server: { middlewareMode: true }, appType: 'spa' });
    app.use(vite.middlewares);
  }
  app.listen(PORT, () => {
    console.log(`[gerador] http://localhost:${PORT} (${isProd ? 'produção' : 'desenvolvimento'})`);
    console.log(`[gerador] IA: ${hasKey() ? `ativa (${textModel()})` : 'sem GEMINI_API_KEY: usando dados de exemplo'}`);
  });
}

start().catch((err) => {
  console.error('[gerador] Falha ao iniciar:', err);
  process.exit(1);
});
