import { describe, expect, it } from 'vitest';
import { APP_LIST, envFor, type FeatureId } from '../shared/catalog';
import { compose, slugify, type ComposeInput } from '../shared/compose';
import { ART_IDS, artFor, artSvg } from '../shared/art';
import { paletteOf } from '../shared/moods';
import { sampleBrand, sampleCatalog } from '../shared/content';
import { buildZipBytes, readZip } from '../shared/zip';
import { fixtureBrand, fixtureCatalog } from '../scripts/fixtures';
import { loadTemplateSource } from '../scripts/templateSource';
import { TEMPLATE_SOURCE } from '../src/lib/templates';
import { sampleStudio } from '../shared/agents';
import { previewHtml } from '../src/lib/preview';
import type { Project } from '../src/lib/generate';

const source = loadTemplateSource();

const inputFor = (app: ComposeInput['app'], features: ComposeInput['features']): ComposeInput => {
  const brand = sampleBrand({ app, businessName: 'Café do Sul', purpose: 'Loja de cafés especiais do Rio Grande do Sul.' });
  const { products } = sampleCatalog(app);
  return {
    app,
    features,
    slug: 'cafe-do-sul',
    brand,
    products,
    productImages: products.map((p, i) => ({ ext: 'svg', content: artSvg(artFor(p, app), paletteOf(brand), i) })),
    contentSource: 'sample',
    generatorVersion: 'test',
  };
};

describe('fonte dos templates', () => {
  it('o build (Vite) e o disco enxergam exatamente os mesmos arquivos', () => {
    expect(Object.keys(TEMPLATE_SOURCE).sort()).toEqual(Object.keys(source).sort());
    expect(TEMPLATE_SOURCE['_shared/src/app/favicon.ico']).toEqual(source['_shared/src/app/favicon.ico']);
  });
});

describe.each(APP_LIST.flatMap((app): [ComposeInput['app'], FeatureId[]][] => [[app.id, []], [app.id, app.features]]))('compose(%s, %j)', (app, features) => {
  const files = compose(inputFor(app, [...features]), source);
  const pkg = JSON.parse(files['package.json'] as string);
  const payments = features.includes('payments');
  const assistant = features.includes('assistant');

  it('não vaza pastas internas dos templates', () => {
    expect(Object.keys(files).some((p) => p.startsWith('_') || p.includes('_features') || p.includes('_shared'))).toBe(false);
  });

  it('gera os arquivos base do projeto', () => {
    for (const path of ['package.json', 'README.md', '.gitignore', '.env.local.example', 'tsconfig.json', 'src/lib/site.ts', 'convex/schema.ts', 'convex/authz.ts', 'src/middleware.ts']) {
      expect(files, path).toHaveProperty([path]);
    }
    expect(pkg.name).toBe('cafe-do-sul');
  });

  it('inclui o módulo de pagamentos somente quando escolhido', () => {
    expect(Boolean(pkg.dependencies.stripe)).toBe(payments);
    expect('convex/stripe.ts' in files).toBe(payments);
    expect('convex/http.ts' in files).toBe(payments);
    expect(files['src/lib/site.ts']).toContain(`payments: ${payments}`);
  });

  it('inclui o atendente com IA somente quando escolhido', () => {
    expect('convex/assistant.ts' in files).toBe(assistant);
    expect(files['src/lib/site.ts']).toContain(`assistant: ${assistant}`);
    expect((files['shy.json'] as string).includes('GEMINI_API_KEY')).toBe(assistant || app === 'blog' || app === 'travel');
  });

  it('traz a configuração guiada', () => {
    expect(files).toHaveProperty(['scripts/setup.mjs']);
    expect(pkg.scripts).toMatchObject({ setup: 'node scripts/setup.mjs' });
    expect(files['src/lib/fonts.ts']).toContain('next/font/google');
  });

  it('documenta todas as variáveis de ambiente necessárias', () => {
    const readme = files['README.md'] as string;
    for (const v of envFor(app, [...features])) expect(readme).toContain(v.name);
  });

  it('não contém mais o checkout falso com número de cartão', () => {
    const all = Object.values(files).filter((c): c is string => typeof c === 'string').join('\n');
    expect(all).not.toMatch(/luhn|cardNumber|cvc/i);
  });
});

describe('loja', () => {
  it('grava o catálogo e as imagens referenciadas', () => {
    const files = compose(inputFor('store', []), source);
    const seed = files['convex/seedData.ts'] as string;
    expect(seed).toContain('Camiseta de algodão');
    for (let i = 1; i <= 4; i++) {
      expect(files).toHaveProperty([`public/images/product-${i}.svg`]);
      expect(seed).toContain(`/images/product-${i}.svg`);
    }
  });
});

describe('traço nos templates', () => {
  // Sem isso, uma classe ou variável renomeada no CSS só apareceria na tela do cliente.
  const css = source['_shared/src/app/traco.css'] as string;
  const blogCss = source['blog/src/app/blog.css'] as string;
  const tsx = Object.entries(source).filter((e): e is [string, string] => e[0].endsWith('.tsx') && typeof e[1] === 'string');
  it('toda classe usada existe no CSS', () => {
    const missing = tsx.flatMap(([path, code]) =>
      [...code.matchAll(/className="([^"]+)"/g)].flatMap((m) => m[1].split(/\s+/)).filter((c) => !new RegExp(`\\.${c}(?![\\w-])`).test(css + blogCss)).map((c) => `${path}: ${c}`));
    expect(missing).toEqual([]);
  });
  it('toda variável usada está definida', () => {
    const defined = new Set([...`${source['_shared/src/lib/theme.ts']}${source['_shared/src/lib/fonts.ts']}${css}`.matchAll(/"?(--[a-z0-9-]+)"?\s*:|variable: "(--[a-z]+)"/g)].map((m) => m[1] ?? m[2]));
    const used = [['traco.css', css], ['blog.css', blogCss], ...tsx].flatMap(([path, code]) => [...code.matchAll(/var\((--[a-z0-9-]+)/g)].filter((m) => !defined.has(m[1])).map((m) => `${path}: ${m[1]}`));
    expect(used).toEqual([]);
  });
  it('a coleção de ilustrações vai no projeto e não vaza para o banco', () => {
    const base = inputFor('menu', []);
    const f = compose({ ...base, products: base.products!.map((p) => ({ ...p, art: 'pizza' as const })) }, source);
    for (const id of ART_IDS) expect(f).toHaveProperty([`public/arte/${id}.svg`]);
    expect(f['convex/seedData.ts']).not.toContain('"art"');
  });
});

describe('personalização da IA', () => {
  const brand = fixtureBrand('store', 'Café do Sul');
  const catalog = fixtureCatalog();
  const files = compose(
    { ...inputFor('store', []), brand, products: catalog.products, productFields: catalog.fields },
    source,
  );
  const site = files['src/lib/site.ts'] as string;

  it('grava paleta, textos e campos em src/lib/site.ts', () => {
    expect(site).toContain('import type { SiteConfig } from "./siteTypes";');
    expect(site).toContain('"accent": "#e58e26"');
    expect(site).toContain('"heroTitle": "Café do Sul: verificação"');
    expect(site).toContain('"key": "pesoGramas"');
    expect(site).toContain('"unit": "g"');
  });

  it('grava os valores dos campos no catálogo inicial', () => {
    const seed = files['convex/seedData.ts'] as string;
    expect(seed).toContain('"torra": "Média"');
    expect(seed).toContain('"pesoGramas": 250');
  });

  it('os templates usam a paleta e os textos (nada fixo no lugar)', () => {
    for (const app of APP_LIST) {
      const f = compose({ ...inputFor(app.id, []), brand: fixtureBrand(app.id) }, source);
      expect(f['src/app/layout.tsx'] as string, app.id).toContain('themeVars(SITE)');
      const pages = `${f['src/app/page.tsx']}${f['src/components/Traco.tsx']}`;
      expect(pages, app.id).toContain('SITE.copy.heroTitle');
      expect(f['src/app/layout.tsx'] as string, app.id).toContain('./traco.css');
      for (const pose of ['espreita', 'espia', 'dorme', 'alerta']) expect(f, app.id).toHaveProperty([`public/gato/${pose}.webp`]);
      expect(f).toHaveProperty(['src/lib/theme.ts']);
      expect(f).toHaveProperty(['src/lib/siteTypes.ts']);
    }
  });
});

describe('prévia', () => {
  it.each(APP_LIST.map((a) => a.id))('%s mostra a marca e neutraliza HTML vindo da IA', (app) => {
    const studio = sampleStudio({ app, businessName: 'Teste', purpose: 'Projeto de teste da prévia.' });
    studio.brand.copy.heroTitle = '<script>alert(1)</script>';
    const project: Project = { input: { app, businessName: '', purpose: 'Projeto de teste da prévia.', features: [], useAI: false }, studio, photos: {}, contentSource: 'sample', warnings: [] };
    const html = previewHtml(project);
    expect(html).toContain('Teste');
    expect(html).not.toContain('<script>alert(1)');
    expect(html).toContain(paletteOf(studio.brand).accent);
  });
});

describe('zip entregue', () => {
  it('contém exatamente os arquivos do projeto, dentro de uma pasta', async () => {
    const files = compose(inputFor('store', ['payments']), source);
    const { root, files: unzipped } = await readZip(await buildZipBytes(files, 'cafe-do-sul'));
    expect(root).toBe('cafe-do-sul');
    expect([...unzipped.keys()].sort()).toEqual(Object.keys(files).sort());
    expect(new TextDecoder().decode(unzipped.get('package.json'))).toBe(files['package.json']);
    const favicon = files['src/app/favicon.ico'] as { base64: string };
    expect(Buffer.from(unzipped.get('src/app/favicon.ico')!).toString('base64')).toBe(favicon.base64);
  });
});

describe('slugify', () => {
  it('normaliza acentos e símbolos', () => {
    expect(slugify('Café & Cia. São João!', 'x')).toBe('cafe-cia-sao-joao');
    expect(slugify('***', 'fallback')).toBe('fallback');
  });
});
