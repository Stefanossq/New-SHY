/**
 * Compositor de projetos: monta o projeto final a partir de templates/
 * (arquivos compartilhados + app escolhido + recursos escolhidos) e injeta
 * o conteúdo gerado (marca, produtos e imagens).
 *
 * É uma função pura: recebe o mapa de arquivos dos templates e devolve o mapa
 * de arquivos do projeto. Roda igual no navegador, no app desktop e nos testes.
 */
import { APPS, AppId, FEATURES, FeatureId, envFor } from './catalog';
import { Brand, CORNER_RADIUS, FONT_STYLES, Product, ProductField, isLightPalette } from './content';

export type FileContent = string | { base64: string };
export type FileMap = Record<string, FileContent>;

export interface ProductImage {
  /** Extensão do arquivo: png/jpg/webp quando gerada pela IA, svg quando é placeholder. */
  ext: 'png' | 'jpg' | 'webp' | 'svg';
  content: FileContent;
}

export interface ComposeInput {
  app: AppId;
  features: FeatureId[];
  slug: string;
  brand: Brand;
  products?: Product[];
  /** Campos extras dos itens do catálogo. */
  productFields?: ProductField[];
  productImages?: ProductImage[];
  /** De onde veio o conteúdo: IA de verdade ou dados de exemplo. */
  contentSource: 'ai' | 'sample';
  generatorVersion: string;
}

/** Arquivos que ficam no repositório sem ponto no nome e ganham o ponto no projeto gerado. */
const RENAMES: Record<string, string> = { gitignore: '.gitignore' };

const layer = (source: FileMap, prefix: string, into: FileMap) => {
  const base = `${prefix}/`;
  for (const [path, content] of Object.entries(source)) {
    if (!path.startsWith(base)) continue;
    const rel = path.slice(base.length);
    into[RENAMES[rel] ?? rel] = content;
  }
};

export const slugify = (value: string, fallback: string): string => {
  const slug = value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50);
  return slug || fallback;
};

/** Camadas de recursos aplicadas para cada app, em ordem. */
const featureLayers = (app: AppId, feature: FeatureId): string[] => {
  if (feature === 'assistant') return ['_features/assistant'];
  const kind = app === 'store' ? 'store' : APPS[app].catalog ? 'charge' : 'subscription';
  return ['_features/payments/common', `_features/payments/${kind}`, `_features/payments/${app}`];
};

const ts = (value: unknown) => JSON.stringify(value, null, 2);

/** Indenta um JSON multilinha para caber dentro do objeto SITE. */
const nested = (value: unknown) => ts(value).replace(/\n/g, '\n  ');

export const siteFile = (input: ComposeInput): string =>
  `// Gerado pelo Gato Pingado. Pode editar à vontade: a paleta muda o site inteiro.
import type { SiteConfig } from "./siteTypes";

export const SITE: SiteConfig = {
  name: ${JSON.stringify(input.brand.name)},
  tagline: ${JSON.stringify(input.brand.tagline)},
  description: ${JSON.stringify(input.brand.description)},
  accentColor: ${JSON.stringify(input.brand.palette.accent)},
  palette: ${nested(input.brand.palette)},
  copy: ${nested(input.brand.copy)},
  style: ${nested({ font: input.brand.style.font, radius: CORNER_RADIUS[input.brand.style.corners], light: isLightPalette(input.brand.palette) })},
  productFields: ${nested(input.productFields ?? [])},
  features: {
    payments: ${input.features.includes('payments')},
    assistant: ${input.features.includes('assistant')},
  },
};
`;

/** next/font exige chamadas estáticas, então o arquivo é escrito só com as fontes escolhidas. */
export const fontsFile = (brand: Brand): string => {
  const { heading, body } = FONT_STYLES[brand.style.font];
  const id = (name: string) => name.replace(/ /g, '_');
  const options = (name: string, variable: string) =>
    `{ subsets: ["latin"], variable: "${variable}", display: "swap"${name === 'Archivo Black' ? ', weight: "400"' : ''} }`;
  if (heading === body) {
    return `import { ${id(body)} } from "next/font/google";

const font = ${id(body)}(${options(body, '--font-heading')});

/** Aplicada no <body>: fonte do texto + variável --font-heading para os títulos. */
export const fontClass = \`\${font.variable} \${font.className}\`;
`;
  }
  return `import { ${id(heading)}, ${id(body)} } from "next/font/google";

const heading = ${id(heading)}(${options(heading, '--font-heading')});
const body = ${id(body)}(${options(body, '--font-body')});

/** Aplicada no <body>: fonte do texto + variável --font-heading para os títulos. */
export const fontClass = \`\${heading.variable} \${body.className}\`;
`;
};

const seedFile = (app: AppId, products: Product[], imageUrls: string[]): string => {
  const def = APPS[app].catalog!;
  const rows = products.map(({ stock, ...p }, i) => ({ ...p, ...(def.withStock ? { stock } : {}), imageUrl: imageUrls[i] ?? '' }));
  return `// Catálogo inicial (${def.many}). Gerado pelo Gato Pingado.
// É inserido uma única vez com: npx convex run ${def.seed}
export const SEED_PRODUCTS${app === 'store' ? '' : ': SeedItem[]'} = ${ts(rows)};
${app === 'store' ? '' : `
export interface SeedItem {
  name: string;
  price: number;
  description: string;
  category: string;
  imageUrl: string;
  durationMinutes?: number;
  attributes: Record<string, string | number>;
}
`}`;
};

const envExample = (app: AppId, features: FeatureId[]): string => {
  const vars = envFor(app, features).filter((v) => v.where === 'next');
  return vars.map((v) => `# ${v.description}\n${v.name}=`).join('\n\n') + '\n';
};

export const readme = (input: ComposeInput): string => {
  const app = APPS[input.app];
  const features = input.features.filter((f) => app.features.includes(f));
  const convexVars = envFor(input.app, features).filter((v) => v.where === 'convex');
  const lines: string[] = [
    `# ${input.brand.name}`,
    '',
    input.brand.tagline,
    '',
    `Projeto gerado pelo Gato Pingado: **${app.name}** (${app.stack.join(', ')}).`,
    '',
    '## Recursos incluídos',
    '',
    `- ${app.description}`,
    ...features.map((f) => `- **${FEATURES[f].label}:** ${FEATURES[f].perApp[input.app]}`),
    '',
  ];
  if (input.contentSource === 'sample') {
    lines.push('> O conteúdo inicial foi gerado com **dados de exemplo** (sem IA). Edite-o pelo painel admin ou em `convex/seedData.ts`.', '');
  }
  lines.push(
    '## Como rodar',
    '',
    '```bash',
    'npm install',
    'npm run setup     # pergunta as chaves e configura Clerk e Convex por você',
    'npm run dev:all   # site + backend; abra http://localhost:3000',
    '```',
    '',
    'O `setup` cria o `.env.local`, cria o JWT template `convex` no seu Clerk (se ainda não existir), publica o backend, configura as variáveis' +
      (app.catalog ? ` e insere os ${app.catalog.many} iniciais.` : '.'),
    'Use `npm run setup -- --local` para um backend Convex local, sem conta. Pode rodar de novo quando quiser: o que já está pronto é mantido.',
    '',
    'Depois de criar sua conta no site, vire administrador:',
    '',
    '```bash',
    'npm run setup -- --admin voce@email.com',
    '```',
    '',
    '<details><summary>Configurar à mão</summary>',
    '',
    '1. `npx convex dev` cria o backend e grava a URL no `.env.local`.',
    '2. No Clerk, crie um JWT template chamado **convex** (dashboard.clerk.com → JWT Templates → Convex).',
    '3. Preencha no `.env.local`:',
    '',
    ...envFor(input.app, features)
      .filter((v) => v.where === 'next')
      .map((v) => `   - \`${v.name}\`: ${v.description}`),
    '',
    '4. Configure as variáveis do backend:',
    '',
    '```bash',
    ...convexVars.map((v) => `npx convex env set ${v.name} <valor>   # ${v.description}`),
    ...(app.catalog ? [`npx convex run ${app.catalog.seed}`] : []),
    '```',
    '',
    '</details>',
    '',
  );
  if (features.includes('payments')) {
    lines.push(
      '## Pagamentos (Stripe)',
      '',
      '- No Stripe, crie um webhook apontando para `https://<seu-deployment>.convex.site/stripe/webhook` com os eventos:',
      APPS[input.app].catalog
        ? '  `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`.'
        : '  `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`.',
      '- Para testar localmente use as chaves `sk_test_...` e o cartão de teste 4242 4242 4242 4242.',
      '- Os preços são sempre calculados no servidor; o navegador nunca define o valor cobrado.',
      '',
    );
  }
  if (input.app !== 'travel') {
    lines.push(
      '## Administração',
      '',
      `O painel fica em \`${input.app === 'blog' ? '/admin/dashboard' : '/admin'}\` e só aceita os usuários listados em \`ADMIN_USER_IDS\` (IDs do Clerk, ex.: \`user_2abc...\`).`,
      '',
    );
  }
  lines.push(
    '## Deploy',
    '',
    '- Backend: `npx convex deploy`',
    '- Frontend: Vercel (ou outro host de Next.js) com as mesmas variáveis do `.env.local`.',
    '',
  );
  return lines.join('\n');
};

export const compose = (input: ComposeInput, source: FileMap): FileMap => {
  const app = APPS[input.app];
  if (!app) throw new Error(`App desconhecido: ${input.app}`);
  const features = [...new Set(input.features)].filter((f) => app.features.includes(f)).sort();

  const files: FileMap = {};
  layer(source, '_shared', files);
  for (const prefix of app.layers) layer(source, prefix, files);
  for (const feature of features) {
    for (const prefix of featureLayers(input.app, feature)) layer(source, prefix, files);
  }

  // package.json: nome do projeto + dependências dos recursos
  const pkgRaw = files['package.json'];
  if (typeof pkgRaw !== 'string') throw new Error(`Template ${app.id} sem package.json`);
  const pkg = JSON.parse(pkgRaw);
  pkg.name = input.slug;
  pkg.scripts = { ...pkg.scripts, 'dev:all': 'convex dev --start "next dev"', setup: 'node scripts/setup.mjs' };
  pkg.dependencies = { ...pkg.dependencies };
  for (const feature of features) Object.assign(pkg.dependencies, FEATURES[feature].dependencies);
  pkg.dependencies = Object.fromEntries(Object.entries(pkg.dependencies).sort(([a], [b]) => a.localeCompare(b)));
  files['package.json'] = ts(pkg) + '\n';

  const normalized: ComposeInput = { ...input, features };
  files['src/lib/site.ts'] = siteFile(normalized);
  files['src/lib/fonts.ts'] = fontsFile(input.brand);
  files['.env.local.example'] = envExample(input.app, features);
  files['README.md'] = readme(normalized);
  files['shy.json'] =
    ts({ generator: `gato-pingado@${input.generatorVersion}`, app: input.app, features, contentSource: input.contentSource, seed: app.catalog?.seed, env: envFor(input.app, features) }) + '\n';

  if (app.catalog) {
    const products = input.products ?? [];
    const images = input.productImages ?? [];
    const urls: string[] = [];
    products.forEach((_, i) => {
      const image = images[i];
      if (!image) {
        urls.push('');
        return;
      }
      const path = `public/images/product-${i + 1}.${image.ext}`;
      files[path] = image.content;
      urls.push(`/images/product-${i + 1}.${image.ext}`);
    });
    files['convex/seedData.ts'] = seedFile(input.app, products, urls);
  }

  return Object.fromEntries(Object.entries(files).sort(([a], [b]) => a.localeCompare(b)));
};
