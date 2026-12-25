import { useMemo, useState, type FormEvent } from 'react';
import { Code2, Copy, Download, FolderDown, MonitorPlay, Redo2, Rocket, Send, Smartphone, Undo2 } from 'lucide-react';
import { APPS, FEATURES, envFor } from '../../shared/catalog';
import { paletteOf } from '../../shared/moods';
import { overallScore, type AgentId, type Review } from '../../shared/agents';
import { LIMITS } from '../../shared/config';
import type { AiStatus } from '../lib/ai';
import { exportProject } from '../lib/export';
import { projectFiles, projectSlug } from '../lib/files';
import { editBrand, refineProject, type Project } from '../lib/generate';
import { isDesktop } from '../lib/platform';
import { isExactPreview, previewHtml } from '../lib/preview';
import BrandEditor from './BrandEditor';
import FileExplorer from './FileExplorer';
import { AgentRow, reduceTeam, type TeamState } from './Team';
import { Button, Notice } from './ui';

type View = 'preview' | 'code' | 'run';
type Side = 'team' | 'brand';

const VIEWS: { id: View; label: string; icon: typeof Code2 }[] = [
  { id: 'preview', label: 'Prévia', icon: MonitorPlay },
  { id: 'code', label: 'Código', icon: Code2 },
  { id: 'run', label: 'Colocar no ar', icon: Rocket },
];

const SCORES: { key: keyof Review['scores']; label: string }[] = [
  { key: 'clarity', label: 'Clareza' },
  { key: 'identity', label: 'Identidade' },
  { key: 'persuasion', label: 'Persuasão' },
  { key: 'coherence', label: 'Coerência' },
];

const tab = (active: boolean) => `inline-flex items-center gap-2 rounded-full px-4 py-2 text-lg transition ${active ? 'bg-cream text-ink' : 'text-cream-2 hover:text-cream'}`;

const Verdict = ({ review }: { review: Review }) => (
  <div className="border-b-2 border-line pb-5">
    <p className="flex items-baseline gap-3">
      <span className="gp-title text-5xl">{overallScore(review).toLocaleString('pt-BR')}</span>
      <span className="text-lg text-cream-2">nota do crítico</span>
    </p>
    <p className="mt-2 leading-snug text-cream-2">{review.verdict}</p>
    <dl className="mt-4 space-y-1.5">
      {SCORES.map(({ key, label }) => (
        <div key={key} className="grid grid-cols-[88px_1fr_32px] items-center gap-3 text-base">
          <dt>{label}</dt>
          <dd className="h-2 rounded-full bg-frame" aria-hidden="true"><span className="block h-2 rounded-full bg-lav-soft" style={{ width: `${review.scores[key] * 10}%` }} /></dd>
          <dd className="text-right">{review.scores[key].toLocaleString('pt-BR')}</dd>
        </div>
      ))}
    </dl>
  </div>
);

const Command = ({ children, note }: { children: string; note: string }) => {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(children);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <li>
      <p className="text-lg">{note}</p>
      <div className="mt-2 flex items-center justify-between gap-3 rounded-2xl bg-ink px-4 py-2">
        <code className="overflow-x-auto py-1 text-sm whitespace-nowrap">{children}</code>
        <button onClick={copy} className="inline-flex shrink-0 items-center gap-2 rounded-full px-3 py-1 text-base text-cream-2 hover:text-cream" aria-label={`Copiar ${children}`}>
          <Copy className="h-4 w-4" /> {copied ? 'Copiado' : 'Copiar'}
        </button>
      </div>
    </li>
  );
};

export default function Workspace({ initial, ai }: { initial: Project; ai: AiStatus }) {
  // Cada pedido à equipe vira uma versão; edições à mão alteram a versão atual.
  const [versions, setVersions] = useState([initial]);
  const [index, setIndex] = useState(0);
  const project = versions[index];
  const [view, setView] = useState<View>('preview');
  const [side, setSide] = useState<Side>('team');
  const [phone, setPhone] = useState(false);
  const [wish, setWish] = useState('');
  const [team, setTeam] = useState<TeamState>({});
  const [progress, setProgress] = useState('');
  const [busy, setBusy] = useState(false);
  const [reply, setReply] = useState<{ error: boolean; text: string } | null>(null);
  const [saved, setSaved] = useState<{ error: boolean; text: string } | null>(null);

  const files = useMemo(() => projectFiles(project), [project]);
  const html = useMemo(() => previewHtml(project), [project]);
  const { app, features } = project.input;
  const def = APPS[app];
  const { brand, review } = project.studio;
  const slug = projectSlug(project);

  const ideas = [
    'Cores mais quentes',
    'Textos mais curtos e diretos',
    def.catalog ? `Troque os ${def.catalog.many} por opções mais em conta` : 'Um tom mais bem-humorado',
  ];

  const refine = async (instruction: string) => {
    if (busy || instruction.trim().length < 3) return;
    setBusy(true);
    setTeam({});
    setReply(null);
    try {
      const result = await refineProject(project, instruction, ai, (e) => setTeam((t) => reduceTeam(t, e)), setProgress);
      setReply({ error: false, text: result.reply });
      if (result.changed) {
        setVersions([...versions.slice(0, index + 1), result.project]);
        setIndex(index + 1);
        setView('preview');
      }
      setWish('');
    } catch (err) {
      setReply({ error: true, text: `Não consegui aplicar: ${err instanceof Error ? err.message : String(err)}` });
    } finally {
      setBusy(false);
      setProgress('');
      setTeam({});
    }
  };

  const save = async () => {
    setSaved(null);
    try {
      const r = await exportProject(files, slug);
      if (r.kind === 'cancelled') return;
      setSaved({ error: false, text: r.kind === 'zip' ? `${r.name} baixado. Veja em “Colocar no ar” o que fazer agora.` : `Projeto salvo em ${r.path}` });
    } catch (err) {
      setSaved({ error: true, text: `Não foi possível salvar: ${err instanceof Error ? err.message : String(err)}` });
    }
  };

  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <h1 className="gp-title text-5xl">{brand.name}</h1>
          <p className="mt-1 text-xl text-cream-2">{brand.tagline}</p>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          {versions.length > 1 && (
            <div className="flex items-center gap-1 text-base text-cream-2">
              <button className="p-2 disabled:opacity-35" disabled={index === 0 || busy} onClick={() => setIndex(index - 1)} aria-label="Versão anterior"><Undo2 className="h-5 w-5" /></button>
              <span aria-live="polite">Versão {index + 1} de {versions.length}</span>
              <button className="p-2 disabled:opacity-35" disabled={index === versions.length - 1 || busy} onClick={() => setIndex(index + 1)} aria-label="Próxima versão"><Redo2 className="h-5 w-5" /></button>
            </div>
          )}
          <Button onClick={save} disabled={busy}>
            {isDesktop() ? <FolderDown className="h-5 w-5" /> : <Download className="h-5 w-5" />}
            {isDesktop() ? 'Salvar em uma pasta' : 'Baixar projeto'}
          </Button>
        </div>
      </div>

      <div className="mt-5 space-y-3">
        {saved && <Notice tone={saved.error ? 'error' : 'info'}>{saved.text}</Notice>}
        {project.contentSource === 'sample' && (
          <Notice tone="warning">
            {project.warnings.length ? 'Parte do conteúdo usa dados de exemplo.' : 'Este projeto usa dados de exemplo. Edite em Marca ou, depois, no painel admin.'}
          </Notice>
        )}
        {project.warnings.map((w) => <p key={w} className="text-base text-warn">{w}</p>)}
      </div>

      <div className="mt-6 grid items-start gap-8 lg:grid-cols-[330px_minmax(0,1fr)]">
        <aside className="order-2 lg:order-1">
          <div className="flex gap-1" role="tablist" aria-label="Ajustes">
            <button role="tab" aria-selected={side === 'team'} className={tab(side === 'team')} onClick={() => setSide('team')}>Equipe</button>
            <button role="tab" aria-selected={side === 'brand'} className={tab(side === 'brand')} onClick={() => setSide('brand')}>Marca</button>
          </div>
          <div className="mt-5" role="tabpanel" aria-label={side === 'team' ? 'Equipe' : 'Marca'}>
            {side === 'brand' ? (
              <fieldset disabled={busy}>
                <BrandEditor project={project} onChange={(patch) => setVersions(versions.map((v, i) => (i === index ? editBrand(v, patch) : v)))} />
              </fieldset>
            ) : (
              <div className="space-y-5">
                {review && <Verdict review={review} />}
                {ai.available ? (
                  <>
                    <form onSubmit={(e: FormEvent) => { e.preventDefault(); void refine(wish); }}>
                      <label htmlFor="wish" className="gp-title text-2xl">Peça um ajuste</label>
                      <textarea id="wish" rows={3} value={wish} maxLength={LIMITS.instruction} disabled={busy} onChange={(e) => setWish(e.target.value)} placeholder="Ex.: mais elegante, com verde escuro e sem gírias" className="gp-input mt-2" />
                      <Button type="submit" disabled={busy || wish.trim().length < 3} className="mt-3"><Send className="h-4 w-4" /> Pedir à equipe</Button>
                    </form>
                    {busy ? (
                      <div className="space-y-4" aria-live="polite">
                        {(Object.keys(team) as AgentId[]).map((id) => <AgentRow key={id} id={id} event={team[id]} compact />)}
                        {progress && <p className="text-cream-2">{progress}</p>}
                      </div>
                    ) : (
                      <ul className="space-y-2">
                        {ideas.map((s) => (
                          <li key={s}><button onClick={() => refine(s)} className="rounded-full border-2 border-line px-4 py-1 text-left text-base text-cream-2 transition hover:border-cream-2">{s}</button></li>
                        ))}
                      </ul>
                    )}
                    {reply && <Notice tone={reply.error ? 'error' : 'info'}>{reply.text}</Notice>}
                  </>
                ) : (
                  <Notice tone="warning">A equipe está desligada: {ai.reason} Você ainda pode editar tudo em Marca.</Notice>
                )}
              </div>
            )}
          </div>
        </aside>

        <div className="order-1 min-w-0 lg:order-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1" role="tablist" aria-label="Projeto">
              {VIEWS.map(({ id, label, icon: Icon }) => (
                <button key={id} role="tab" aria-selected={view === id} className={tab(view === id)} onClick={() => setView(id)}><Icon className="h-4 w-4" /> {label}</button>
              ))}
            </div>
            {view === 'preview' && (
              <button className={tab(phone)} aria-pressed={phone} onClick={() => setPhone(!phone)}><Smartphone className="h-4 w-4" /> Celular</button>
            )}
          </div>

          <div className="mt-4" role="tabpanel" aria-label={VIEWS.find((v) => v.id === view)!.label}>
            {view === 'preview' && (
              <>
                <div className={`mx-auto overflow-hidden rounded-3xl border-[6px] border-frame bg-frame transition-[max-width] duration-300 ${phone ? 'max-w-[402px]' : 'max-w-full'}`}>
                  <iframe title={`Prévia de ${brand.name}`} sandbox="allow-scripts" srcDoc={html} className="block h-[72vh] min-h-[520px] w-full rounded-[18px]" style={{ background: paletteOf(brand).background }} />
                </div>
                <p className="mt-3 text-base text-muted">
                  {isExactPreview(project)
                    ? 'Clique à vontade: é o visual do projeto, com login, banco e pagamento encenados.'
                    : 'Prévia da marca e do conteúdo. Este modelo tem um layout próprio, que você vê ao rodar o projeto.'}
                </p>
              </>
            )}
            {view === 'code' && <FileExplorer files={files} />}
            {view === 'run' && (
              <div className="gp-panel p-6 sm:p-8">
                <h2 className="gp-title text-3xl">Quatro comandos até o site abrir</h2>
                <p className="mt-2 max-w-[60ch] text-lg text-cream-2">Você precisa do Node.js 20 e de uma conta grátis no Clerk. O setup cuida do resto e explica cada chave que pedir.</p>
                <ol className="mt-6 space-y-5">
                  <Command note="1. Abra o terminal na pasta do projeto e instale.">npm install</Command>
                  <Command note="2. Configure login e banco. Ele pergunta só o que falta.">npm run setup</Command>
                  <Command note="3. Abra o site em localhost:3000.">npm run dev:all</Command>
                  <Command note={app === 'travel' ? '4. Crie sua conta no site e, se quiser, marque-a como administradora.' : '4. Crie sua conta no site e libere o painel admin para ela.'}>npm run setup -- --admin voce@email.com</Command>
                </ol>
                <h3 className="gp-title mt-8 text-2xl">Chaves que este projeto usa</h3>
                <dl className="mt-3 space-y-2">
                  {envFor(app, features).map((v) => (
                    <div key={v.name} className="grid gap-x-4 border-t-2 border-line pt-2 sm:grid-cols-[minmax(0,260px)_1fr]">
                      <dt><code className="text-sm break-all">{v.name}</code></dt>
                      <dd className="text-base text-cream-2">{v.description}</dd>
                    </div>
                  ))}
                </dl>
                {features.length > 0 && <p className="mt-6 text-cream-2">Recursos incluídos: {features.map((f) => FEATURES[f].label).join(', ')}.</p>}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
