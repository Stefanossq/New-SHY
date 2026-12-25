import { describe, expect, it } from 'vitest';
import { refineStudio, runStudio, type Llm } from '../shared/agents';
import { LIMITS } from '../shared/config';
import { InputError, normalizeRequest, type Catalog } from '../shared/content';
import { compareReads, parsePhoto, scanPhoto } from '../shared/scan';

type Row = [name: string, price: number, section?: string];
const items = (rows: Row[]) => rows.map(([name, price, section = 'Lanches']) => ({ section, name, price }));
const photo = { mimeType: 'image/png', base64: 'AAAA' };

/** Modelo falso: a primeira leitura desce, a segunda sobe, e a terceira chamada completa os textos. */
const fake = (down: Row[] | Error, up: Row[] | Error, app = 'menu', rename = (n: string) => n) => {
  const prompts: { text: string; photo: boolean }[] = [];
  const llm: Llm = {
    wait: async () => {},
    call: async (text, schema, image) => {
      prompts.push({ text, photo: Boolean(image) });
      if ('app' in (schema as { properties: object }).properties) {
        const names = [...text.matchAll(/^(\d+)\. (.*?)(?: \(seção: (.*)\))?$/gm)];
        return { app, purpose: 'Lanchonete de bairro com xis.', items: names.map(([, n, name, section]) => ({ n: Number(n), name: rename(name), description: '', category: section, durationMinutes: 45, art: 'hamburguer' })) };
      }
      const climbing = text.includes('subindo');
      const rows = climbing ? up : down;
      if (rows instanceof Error) throw rows;
      return { businessName: 'Lanches do Zé', items: items(climbing ? [...rows].reverse() : rows) };
    },
  };
  return { llm, prompts };
};
const scan = (...args: Parameters<typeof fake>) => scanPhoto(fake(...args).llm, photo);
const prices = (s: { catalog: { products: { name: string; price: number }[] } }) => s.catalog.products.map((p) => [p.name, p.price]);

describe('foto → catálogo', () => {
  it('mantém nomes, preços e ordem do cliente', async () => {
    const rows: Row[] = [['Xis salada', 24.5], ['Batata', 18]];
    const s = await scan(rows, rows);
    expect(prices(s)).toEqual(rows);
    expect(s).toMatchObject({ businessName: 'Lanches do Zé', doubts: [], checked: true });
  });

  it('aponta onde as leituras discordam e não perde item visto uma vez só', async () => {
    const s = await scan([['Xis salada', 31.5], ['Xis bacon', 30], ['Xis calabresa', 0]], [['xis  Salada', 24], ['Xis bacon', 30], ['Xis calabresa', 27.5], ['Suco', 9]]);
    expect(s.doubts.map((d) => [d.name, d.prices])).toEqual([['Xis salada', [31.5, 24]], ['Xis calabresa', [27.5]], ['Suco', [9]]]);
    expect(s.catalog.products).toHaveLength(4);
  });

  it('põe o item visto uma vez só na seção dele', () => {
    const all = items([['Xis', 20, 'Lanches'], ['Pastel', 9, 'Lanches'], ['Suco', 8, 'Bebidas']]);
    expect(compareReads([all[0], all[2]], all).map((i) => i.name)).toEqual(['Xis', 'Pastel', 'Suco']);
  });

  it('separa itens de mesmo nome pela seção', () => {
    const a = items([['Queijo', 8, 'Pastel'], ['Queijo', 20, 'Pizza']]);
    expect(compareReads(a, [a[1], a[0]]).every((i) => !i.doubt.length)).toBe(true);
  });

  it('não inventa preço: o item sem valor fica de fora e é avisado', async () => {
    const rows: Row[] = [['Xis salada', 24.5], ['Camarão', 0]];
    const s = await scan(rows, rows);
    expect(s.catalog.products).toHaveLength(1);
    expect(s.unpriced).toEqual(['Camarão']);
  });

  it('quem escreve os textos não vê a foto nem os preços, e não troca o item', async () => {
    const rows: Row[] = [['Carne', 97.31, 'Pastel'], ['Queijo', 98.42, 'Pastel']];
    const f = fake(rows, rows, 'menu', (n) => (n === 'Carne' ? 'Pastel de carne' : 'Pastel de palmito'));
    expect(prices(await scanPhoto(f.llm, photo))).toEqual([['Pastel de carne', 97.31], ['Queijo', 98.42]]);
    expect(f.prompts.map((p) => p.photo)).toEqual([true, true, false]);
    expect(f.prompts[2].text).not.toMatch(/97|98/);
  });

  it('segue com uma leitura só, avisando que não conferiu', async () => {
    const rows: Row[] = [['Xis', 20], ['Suco', 8]];
    for (const s of [await scan(rows, new Error('sem rede')), await scan(new Error('sem rede'), rows)]) {
      expect(prices(s)).toEqual(rows);
      expect(s.checked).toBe(false);
    }
  });

  it('aceita uma lista maior que a que a IA cria sozinha', async () => {
    const many = Array.from({ length: LIMITS.scanItems + 5 }, (_, i): Row => [`Item ${i}`, 10 + i]);
    expect((await scan(many, many)).catalog.products).toHaveLength(LIMITS.scanItems);
  });

  it('guarda a duração só em agendamentos', async () => {
    const cut: Row[] = [['Corte', 50]];
    expect((await scan(cut, cut, 'booking')).catalog.products[0].durationMinutes).toBe(45);
    expect((await scan(cut, cut)).catalog.products[0].durationMinutes).toBeUndefined();
  });

  it('explica quando não dá para ler', async () => {
    await expect(scan([], [])).rejects.toThrow('Não encontrei itens');
    await expect(scan([['Xis', 0]], [['Xis', 0]])).rejects.toThrow('nenhum preço');
  });

  it('recusa arquivos que não são foto ou são grandes demais', () => {
    expect(() => parsePhoto({ mimeType: 'image/svg+xml', base64: 'AAAA' })).toThrow(InputError);
    expect(() => parsePhoto({ mimeType: 'image/png', base64: '<script>' })).toThrow(InputError);
    expect(() => parsePhoto({ mimeType: 'image/png', base64: 'A'.repeat(LIMITS.photoBase64 + 1) })).toThrow('grande demais');
    expect(() => parsePhoto(undefined)).toThrow(InputError);
  });
});

describe('equipe com a lista do cliente', () => {
  const catalog: Catalog = {
    fields: [],
    products: Array.from({ length: 12 }, (_, i) => ({ name: `Xis ${i}`, price: 20 + i, description: 'Bom', category: 'Xis', stock: 10, attributes: {} })),
  };
  const req = normalizeRequest({ app: 'menu', businessName: '', purpose: 'Lanchonete de bairro com xis e porções.', catalog });
  const answer = (schema: object) => {
    const keys = Object.keys((schema as { properties: object }).properties);
    if (keys.includes('audience')) return { name: 'Zé', audience: 'a', tone: 'b', positioning: 'c', mood: 'brasa', contentPlan: 'd' };
    if (keys.includes('copy')) return { tagline: 't', description: 'd', copy: { heroTitle: 'h', heroSubtitle: 's', ctaLabel: 'c', aboutTitle: 'a', aboutText: 'x' } };
    if (keys.includes('scores')) return { scores: { clarity: 5, identity: 5, persuasion: 5, coherence: 5 }, verdict: 'v', issues: [{ agent: 'curator', problem: 'caro', fix: 'troque' }] };
    return null;
  };

  it('ninguém mexe nos itens, nem a pedido do crítico', async () => {
    const asked: string[] = [];
    const llm: Llm = {
      wait: async () => {},
      call: async (prompt, schema) => {
        const a = answer(schema);
        if (!a) throw new Error('o curador não deveria ser chamado');
        asked.push(prompt);
        return a;
      },
    };
    const result = await runStudio(llm, req);
    expect(result.catalog).toEqual(catalog);
    expect(result.failed).toEqual([]);
    expect(asked[0]).toContain('Xis 11');
  });

  it('um ajuste pedido pelo cliente não corta a lista', async () => {
    const llm: Llm = {
      wait: async () => {},
      call: async (_, schema) =>
        'reply' in (schema as { properties: object }).properties
          ? { reply: 'ok', tasks: [{ agent: 'curator', instruction: 'suba o Xis 0' }] }
          : { fields: [], products: catalog.products.map((p) => ({ ...p, attributes: [] })) },
    };
    const start = await runStudio({ wait: async () => {}, call: async (_, s) => answer(s) }, req);
    const result = await refineStudio(llm, req, start, 'suba o preço do Xis 0');
    expect(result.catalog!.products).toHaveLength(12);
  });
});
