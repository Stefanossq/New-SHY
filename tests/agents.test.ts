import { describe, expect, it } from 'vitest';
import { guessPlan, overallScore, planProject, refineStudio, runStudio, sampleStudio, type AgentEvent, type Llm } from '../shared/agents';
import { withFallback } from '../shared/gemini';
import { InputError, sampleCatalog, type GeminiSchema, type GenerationRequest } from '../shared/content';

const req: GenerationRequest = { app: 'menu', businessName: '', purpose: 'Hamburgueria artesanal de bairro em Porto Alegre.' };

const ANSWERS = {
  strategist: { name: 'Brasa 51', audience: 'vizinhos', tone: 'direto', positioning: 'smash na chapa', mood: 'brasa', contentPlan: 'lanches' },
  writer: { tagline: 'Chapa quente', description: 'Hamburgueria.', copy: { heroTitle: 'Título 1', heroSubtitle: 'Sub', ctaLabel: 'Pedir', aboutTitle: 'Sobre', aboutText: 'Texto' } },
  curator: { fields: [], products: [{ name: 'Smash', price: 29, description: 'Bom', category: 'Lanches', stock: 10, attributes: [] }] },
};
type Role = keyof typeof ANSWERS | 'critic' | 'router';
const roleOf = (schema: GeminiSchema): Role => {
  const keys = Object.keys(schema.properties as object);
  if (keys.includes('audience')) return 'strategist';
  if (keys.includes('copy')) return 'writer';
  if (keys.includes('products')) return 'curator';
  return keys.includes('scores') ? 'critic' : 'router';
};
const review = (n: number, issues: unknown[] = []) => ({ scores: { clarity: n, identity: n, persuasion: n, coherence: n }, verdict: `nota ${n}`, issues });
const writerIssue = { agent: 'writer', problem: 'título genérico', fix: 'cite a chapa' };

/** Modelo falso: responde por papel e guarda a ordem das chamadas. */
const fake = (override: Partial<Record<Role, (prompt: string, nth: number) => unknown>> = {}) => {
  const calls: { role: Role; prompt: string }[] = [];
  const llm: Llm = {
    wait: async () => {},
    call: async (prompt, schema) => {
      const role = roleOf(schema);
      calls.push({ role, prompt });
      const nth = calls.filter((c) => c.role === role).length;
      if (override[role]) return override[role](prompt, nth);
      return role === 'critic' ? review(9) : ANSWERS[role as keyof typeof ANSWERS];
    },
  };
  return { llm, calls, roles: () => calls.map((c) => c.role) };
};

describe('runStudio', () => {
  it('passa o briefing aos criadores e junta o trabalho de cada um', async () => {
    const f = fake();
    const result = await runStudio(f.llm, req);
    expect(f.roles()).toEqual(['strategist', 'writer', 'curator', 'critic']);
    expect(f.calls[1].prompt).toContain('smash na chapa');
    expect(result.brand).toMatchObject({ name: 'Brasa 51', mood: 'brasa', copy: { heroTitle: 'Título 1' } });
    expect(result.catalog!.products[0].name).toBe('Smash');
    expect(result.failed).toEqual([]);
  });

  it('só o agente criticado refaz, com a crítica no prompt', async () => {
    const f = fake({
      critic: (_, nth) => (nth === 1 ? review(6, [writerIssue]) : review(8)),
      writer: (_, nth) => ({ ...ANSWERS.writer, copy: { ...ANSWERS.writer.copy, heroTitle: `Título ${nth}` } }),
    });
    const events: AgentEvent[] = [];
    const result = await runStudio(f.llm, req, (e) => events.push(e));
    expect(f.roles().slice(4)).toEqual(['writer', 'critic']);
    expect(f.calls[4].prompt).toContain('cite a chapa');
    expect(result.brand.copy.heroTitle).toBe('Título 2');
    expect(overallScore(result.review!)).toBe(8);
    expect(events.some((e) => e.agent === 'writer' && e.status === 'revising')).toBe(true);
  });

  it('descarta a revisão que piorou a nota', async () => {
    const f = fake({
      critic: (_, nth) => (nth === 1 ? review(7, [writerIssue]) : review(4)),
      writer: (_, nth) => ({ ...ANSWERS.writer, copy: { ...ANSWERS.writer.copy, heroTitle: `Título ${nth}` } }),
    });
    const result = await runStudio(f.llm, req);
    expect(result.brand.copy.heroTitle).toBe('Título 1');
    expect(overallScore(result.review!)).toBe(7);
  });

  it('isola a falha: quem falhou usa exemplo, o resto fica', async () => {
    const f = fake({ curator: () => { throw new Error('Gemini HTTP 400: ruim'); } });
    const result = await runStudio(f.llm, req);
    expect(result.failed).toEqual(['curator']);
    expect(result.brand.mood).toBe('brasa');
    expect(result.catalog!.products).toEqual(sampleCatalog(req.app).products);
    expect(result.warnings[0]).toContain('Curador');
  });

  it('a falha do crítico não derruba o projeto', async () => {
    const result = await runStudio(fake({ critic: () => { throw new Error('HTTP 400'); } }).llm, req);
    expect(result.review).toBeUndefined();
    expect(result.brand.name).toBe('Brasa 51');
  });

  it('para de chamar o modelo quando é cancelado', async () => {
    const abort = new AbortController();
    const f = fake({ strategist: () => { abort.abort(); return ANSWERS.strategist; } });
    await expect(runStudio({ ...f.llm, signal: abort.signal }, req)).rejects.toThrow();
    expect(f.roles()).toEqual(['strategist']);
  });

  it('usa o nome dado pelo cliente e não chama o curador em apps sem catálogo', async () => {
    const f = fake();
    const result = await runStudio(f.llm, { app: 'blog', businessName: 'Meu Blog', purpose: 'Blog de animes da temporada.' });
    expect(result.brand.name).toBe('Meu Blog');
    expect(result.catalog).toBeUndefined();
    expect(f.roles()).not.toContain('curator');
  });
});

describe('refineStudio', () => {
  const studio = { ...sampleStudio(req), review: review(8) as never };
  it('aciona só quem o pedido exige', async () => {
    const f = fake({ router: () => ({ reply: 'Vou encurtar.', tasks: [{ agent: 'writer', instruction: 'mais curto' }] }) });
    const result = await refineStudio(f.llm, req, studio, 'textos mais curtos');
    expect(f.roles()).toEqual(['router', 'writer']);
    expect(result.changed).toEqual(['writer']);
    expect(result.catalog).toEqual(studio.catalog);
    expect(result.review).toBeUndefined();
  });
  it('troca de clima ou cor é imediata, sem chamar mais ninguém', async () => {
    const f = fake({ router: (_, nth) => ({ reply: 'Feito.', tasks: [], ...(nth === 1 ? { accent: '#00AA88' } : { mood: 'mare' }) }) });
    const green = await refineStudio(f.llm, req, studio, 'quero verde');
    expect(green).toMatchObject({ changed: ['mood'], brand: { mood: studio.brand.mood, accent: '#00aa88' } });
    const sea = await refineStudio(f.llm, req, green, 'mais frio');
    expect(sea.brand).toMatchObject({ mood: 'mare', accent: undefined });
    expect(f.roles()).toEqual(['router', 'router']);
  });
  it('pedido fora do alcance não muda nada e mantém a nota', async () => {
    const f = fake({ router: () => ({ reply: 'Isso exige programação.', tasks: [] }) });
    const result = await refineStudio(f.llm, req, studio, 'integra com meu ERP');
    expect(result.changed).toEqual([]);
    expect(result.brand).toEqual(studio.brand);
    expect(result.review).toEqual(studio.review);
  });
  it('recusa pedido vazio', async () => {
    await expect(refineStudio(fake().llm, req, studio, ' ')).rejects.toThrow(InputError);
  });
});

describe('recepção', () => {
  it.each([
    ['Pizzaria com entrega no centro', 'menu'],
    ['Barbearia que quer parar de marcar horário no WhatsApp', 'booking'],
    ['Fotógrafa de casamentos que recebe pedidos de orçamento', 'services'],
    ['Loja de roupas femininas com estoque', 'store'],
    ['Blog de reviews de animes', 'blog'],
    ['Roteiros de viagem personalizados', 'travel'],
  ])('sem IA: "%s" → %s', (idea, app) => {
    expect(guessPlan(idea).app).toBe(app);
  });
  it('com IA: descarta recurso que o app não tem', async () => {
    const llm: Llm = { call: async () => ({ app: 'services', features: ['payments', 'assistant'], reason: 'Vende por orçamento.' }) };
    expect(await planProject(llm, 'Arquiteta de interiores em Recife')).toMatchObject({ app: 'services', features: ['assistant'], businessName: '' });
  });
});

describe('withFallback', () => {
  const later = <T>(ms: number, value: T) => new Promise<T>((r) => setTimeout(() => r(value), ms));
  it('troca de modelo em sobrecarga, mas não em erro permanente', async () => {
    const tried: string[] = [];
    const ok = await withFallback(['a1', 'b1'], async (m) => { tried.push(m); if (m === 'a1') throw new Error('Gemini HTTP 503'); return m; });
    expect([ok, tried]).toEqual(['b1', ['a1', 'b1']]);
    await expect(withFallback(['c1', 'd1'], async (m) => { throw new Error(`Gemini HTTP 400 ${m}`); })).rejects.toThrow('400 c1');
  });
  it('modelo lento: o reserva corre em paralelo, o primeiro a responder vence e o outro é cancelado', async () => {
    const signals: Record<string, AbortSignal> = {};
    const result = await withFallback(['lento', 'rapido'], (m, signal) => { signals[m] = signal; return later(m === 'lento' ? 500 : 5, m); }, { hedgeMs: 20 });
    expect(result).toBe('rapido');
    expect(signals.lento.aborted).toBe(true);
  });
  it('não chama o reserva quando o principal responde a tempo', async () => {
    const tried: string[] = [];
    await withFallback(['a2', 'b2'], (m) => { tried.push(m); return later(5, m); }, { hedgeMs: 50 });
    await later(70, null);
    expect(tried).toEqual(['a2']);
  });
  it('quem acabou de sobrecarregar vai para o fim da fila', async () => {
    const tried: string[] = [];
    const call = async (m: string) => { tried.push(m); if (m === 'a3') throw new Error('503'); return m; };
    await withFallback(['a3', 'b3'], call);
    await withFallback(['a3', 'b3'], call);
    expect(tried).toEqual(['a3', 'b3', 'b3']);
  });
  it('falha com o último erro quando todos caem e obedece ao cancelamento', async () => {
    await expect(withFallback(['a4', 'b4'], async (m) => { throw new Error(`503 ${m}`); })).rejects.toThrow('503 b4');
    const abort = new AbortController();
    const pending = withFallback(['a5'], () => later(300, 'x'), { signal: abort.signal });
    abort.abort(new Error('fechou'));
    await expect(pending).rejects.toThrow('fechou');
  });
});
