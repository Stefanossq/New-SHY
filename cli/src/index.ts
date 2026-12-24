/**
 * create-gato-pingado — gera um projeto Gato Pingado pelo terminal.
 *
 *   npx create-gato-pingado minha-loja --app store --purpose "Loja de cafés especiais" --payments
 *
 * Usa os mesmos catálogo, validação (zod) e compositor da interface web.
 * Com GEMINI_API_KEY no ambiente, a IA cria nome, clima, textos e catálogo; sem ela, sai com dados de exemplo.
 */
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline/promises';
import { APPS, APP_LIST, FEATURES, type AppId } from '../../shared/catalog';
import { artFor, artSvg } from '../../shared/art';
import { paletteOf } from '../../shared/moods';
import { compose, slugify, type FileMap, type ProductImage } from '../../shared/compose';
import { DEFAULT_IMAGE_MODEL, DEFAULT_TEXT_MODEL } from '../../shared/config';
import { extFromMime } from '../../shared/api';
import { InputError, normalizeRequest, type Brand, type Catalog } from '../../shared/content';
import { AGENTS, guessPlan, overallScore, planProject, runStudio, sampleStudio, type Llm, type Studio } from '../../shared/agents';
import * as gemini from '../../shared/gemini';

declare const __CLI_VERSION__: string;
const VERSION = typeof __CLI_VERSION__ === 'string' ? __CLI_VERSION__ : '0.0.0-dev';

const HELP = `
create-gato-pingado ${VERSION} — gera um app full-stack (Next.js + Convex + Clerk, Stripe opcional)

Uso:
  npx create-gato-pingado [pasta] [opções]

Opções:
${APP_LIST.map((a, i) => `  ${i ? '                    ' : '--app <modelo>      '}        ${a.id.padEnd(9)} ${a.name}`).join('\n')}
                              (sem --app, ele é escolhido pela sua descrição)
  --name <nome>               nome do negócio (opcional; a IA sugere um)
  --purpose <texto>           para que serve o app, o negócio e o público
  --payments                  incluir pagamentos com Stripe
  --assistant                 incluir atendente com IA no site (menu, booking e services)
  --no-ai                     não usar IA (dados de exemplo)
  --images                    gerar fotos dos produtos com IA (custa mais cota)
  -y, --yes                   não perguntar nada; usa os padrões para o que faltar
  -h, --help                  mostra esta ajuda
  -v, --version               mostra a versão

IA: defina GEMINI_API_KEY (https://aistudio.google.com/apikey). Opcional: GEMINI_MODEL, GEMINI_IMAGE_MODEL.
`;

const out = (msg = '') => process.stdout.write(`${msg}\n`);
const step = (msg: string) => out(`  • ${msg}`);
const warn = (msg: string) => out(`  ! ${msg}`);

export interface CliOptions {
  dir?: string;
  app?: AppId;
  name?: string;
  purpose?: string;
  payments?: boolean;
  assistant?: boolean;
  ai: boolean;
  images: boolean;
  yes: boolean;
}

export const parseCli = (argv: string[]): CliOptions | 'help' | 'version' => {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      app: { type: 'string' },
      name: { type: 'string' },
      purpose: { type: 'string' },
      payments: { type: 'boolean' },
      assistant: { type: 'boolean' },
      'no-ai': { type: 'boolean' },
      images: { type: 'boolean' },
      yes: { type: 'boolean', short: 'y' },
      help: { type: 'boolean', short: 'h' },
      version: { type: 'boolean', short: 'v' },
    },
  });
  if (values.help) return 'help';
  if (values.version) return 'version';
  if (values.app && !Object.hasOwn(APPS, values.app)) throw new InputError(`App desconhecido: ${values.app}. Use um destes: ${Object.keys(APPS).join(', ')}.`);
  return {
    dir: positionals[0],
    app: values.app as AppId | undefined,
    name: values.name,
    purpose: values.purpose,
    payments: values.payments,
    assistant: values.assistant,
    ai: !values['no-ai'],
    images: Boolean(values.images),
    yes: Boolean(values.yes),
  };
};

/** Pergunta o que faltou (só em terminal interativo e sem --yes). */
const fillInteractively = async (opts: CliOptions): Promise<CliOptions> => {
  if (opts.yes || !process.stdin.isTTY) return opts;
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    const filled = { ...opts };
    if (!filled.purpose) filled.purpose = (await rl.question(`Conte a sua ideia (${APPS[filled.app ?? 'menu'].purposePlaceholder})\n> `)).trim();
    if (!filled.app) {
      const guess = guessPlan(filled.purpose);
      out('Qual app você quer?');
      APP_LIST.forEach((a, i) => out(`  ${i + 1}) ${a.name} — ${a.tagline}`));
      const suggested = APP_LIST.findIndex((a) => a.id === guess.app) + 1;
      const answer = (await rl.question(`Número [${suggested}]: `)).trim() || String(suggested);
      filled.app = APP_LIST[Number(answer) - 1]?.id ?? guess.app;
    }
    const app = APPS[filled.app];
    if (filled.name === undefined) filled.name = (await rl.question('Nome do negócio (Enter para a IA sugerir): ')).trim();
    for (const feature of app.features) {
      if (filled[feature] === undefined) filled[feature] = /^s/i.test((await rl.question(`Incluir ${FEATURES[feature].label.toLowerCase()}? (s/N): `)).trim());
    }
    return filled;
  } finally {
    rl.close();
  }
};

/** templates.json fica ao lado do bundle (gerado por scripts/build-cli.ts). */
const templatesPath = () => path.join(path.dirname(fileURLToPath(import.meta.url)), 'templates.json');

export const loadTemplates = (file = templatesPath()): FileMap => JSON.parse(fs.readFileSync(file, 'utf8'));

export const writeProject = (files: FileMap, target: string) => {
  for (const [rel, content] of Object.entries(files)) {
    const full = path.join(target, rel);
    if (!full.startsWith(path.resolve(target) + path.sep)) throw new Error(`Caminho inválido: ${rel}`);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, typeof content === 'string' ? content : Buffer.from(content.base64, 'base64'));
  }
};

export interface RunResult {
  app: AppId;
  target: string;
  brand: Brand;
  catalog?: Catalog;
  contentSource: 'ai' | 'sample';
  files: number;
}

export const run = async (opts: CliOptions, env = process.env, templates?: FileMap): Promise<RunResult> => {
  const assertFree = (dir: string) => {
    if (fs.existsSync(dir) && fs.readdirSync(dir).length > 0) throw new InputError(`A pasta ${dir} já existe e não está vazia. Escolha outra.`);
  };
  // Com pasta informada, confere antes de gastar chamadas de IA.
  if (opts.dir) assertFree(path.resolve(opts.dir));

  const apiKey = env.GEMINI_API_KEY;
  const useAI = opts.ai && Boolean(apiKey);
  if (opts.ai && !apiKey) warn('GEMINI_API_KEY não definida: usando dados de exemplo.');
  const options: gemini.GeminiOptions | null = useAI
    ? {
        apiKey: apiKey!,
        textModel: env.GEMINI_MODEL || DEFAULT_TEXT_MODEL,
        imageModel: env.GEMINI_IMAGE_MODEL || DEFAULT_IMAGE_MODEL,
        onFallback: (model, reason) => warn(`usando ${model} (${reason.slice(0, 100)})`),
      }
    : null;
  const llm: Llm | null = options && { call: (prompt, schema) => gemini.geminiJson(options, prompt, schema) };

  let appId = opts.app;
  if (!appId) {
    const plan = (llm && (await planProject(llm, opts.purpose ?? '').catch(() => null))) || guessPlan(opts.purpose ?? '');
    appId = plan.app;
    step(`${APPS[appId].name}: ${plan.reason}`);
  }
  const app = APPS[appId];
  const request = normalizeRequest({ app: appId, businessName: opts.name ?? '', purpose: opts.purpose ?? '' });
  const features = app.features.filter((f) => opts[f]);

  let studio: Studio = sampleStudio(request);
  let usedSample = !llm;
  if (llm) {
    const result = await runStudio(llm, request, (e) => (e.status === 'failed' ? warn : step)(`${AGENTS[e.agent].name}: ${e.message}`));
    usedSample = result.failed.some((f) => f !== 'critic' && f !== 'strategist');
    studio = result;
    if (result.review) step(`Nota do crítico: ${overallScore(result.review)} de 10`);
  }
  const { brand, catalog } = studio;
  step(`Marca: ${brand.name} — ${brand.tagline}`);

  const images: ProductImage[] = [];
  for (const product of catalog?.products ?? []) {
    if (options && opts.images) {
      try {
        const img = await gemini.generateImage(options, product, brand, appId);
        images.push({ ext: extFromMime(img.mimeType), content: { base64: img.base64 } });
        continue;
      } catch (err) {
        warn(`foto de "${product.name}" falhou (${(err as Error).message}); usando a ilustração.`);
      }
    }
    images.push({ ext: 'svg', content: artSvg(artFor(product, appId), paletteOf(brand), images.length) });
  }

  const slug = slugify(opts.dir ? path.basename(opts.dir) : brand.name, app.defaultSlug);
  const target = path.resolve(opts.dir ?? slug);
  assertFree(target);

  const files = compose(
    {
      app: appId,
      features,
      slug,
      brand,
      products: catalog?.products,
      productFields: catalog?.fields,
      productImages: images,
      contentSource: usedSample ? 'sample' : 'ai',
      generatorVersion: VERSION,
    },
    templates ?? loadTemplates(),
  );
  writeProject(files, target);
  return { app: appId, target, brand, catalog, contentSource: usedSample ? 'sample' : 'ai', files: Object.keys(files).length };
};

const nextSteps = (r: RunResult) => {
  const rel = path.relative(process.cwd(), r.target) || '.';
  out(`\nPronto! ${r.files} arquivos em ${rel}\n`);
  out('Próximos passos:');
  out(`  cd ${rel}`);
  out('  npm install');
  out('  npm run setup      # pergunta as chaves e configura Clerk e Convex');
  out('  npm run dev:all    # abre em http://localhost:3000');
  out('\nO README do projeto explica cada passo.');
};

export const main = async (argv = process.argv.slice(2)): Promise<number> => {
  let parsed: ReturnType<typeof parseCli>;
  try {
    parsed = parseCli(argv);
  } catch (err) {
    out(`Erro: ${(err as Error).message}\n${HELP}`);
    return 1;
  }
  if (parsed === 'help') return out(HELP), 0;
  if (parsed === 'version') return out(VERSION), 0;

  out(`\nGato Pingado · create-gato-pingado ${VERSION}\n`);
  try {
    const opts = await fillInteractively(parsed);
    const result = await run(opts);
    nextSteps(result);
    return 0;
  } catch (err) {
    out(`\nErro: ${(err as Error).message}`);
    if (err instanceof InputError) out('Use --help para ver as opções.');
    return 1;
  }
};
