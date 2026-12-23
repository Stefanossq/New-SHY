import { useState, type FormEvent } from 'react';
import { ArrowRight, BriefcaseBusiness, CalendarCheck, Loader2, Newspaper, Plane, ShoppingBag, UtensilsCrossed } from 'lucide-react';
import { APP_LIST, type AppId } from '../../shared/catalog';
import { LIMITS } from '../../shared/config';
import { Button } from './ui';

export const APP_ICONS: Record<AppId, typeof Plane> = {
  store: ShoppingBag,
  menu: UtensilsCrossed,
  booking: CalendarCheck,
  services: BriefcaseBusiness,
  blog: Newspaper,
  travel: Plane,
};

const EXAMPLES = [
  'Hamburgueria de bairro em Porto Alegre, smash burger e entrega à noite',
  'Barbearia clássica em Curitiba que vive perdendo cliente no WhatsApp',
  'Fotógrafa de casamentos no litoral que quer receber pedidos de orçamento',
];

export default function StartScreen({ idea, busy, onIdea, onSubmit, onPick }: {
  idea: string;
  busy: boolean;
  onIdea: (idea: string) => void;
  onSubmit: () => void;
  onPick: (app: AppId) => void;
}) {
  const [touched, setTouched] = useState(false);
  const short = idea.trim().length < 10;
  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    setTouched(true);
    if (!short && !busy) onSubmit();
  };
  return (
    <div className="space-y-20">
      <section className="grid items-center gap-8 pt-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)]">
        <div>
          <h1 className="gp-title text-5xl sm:text-7xl">Conte a ideia.<br />O gato monta o app.</h1>
          <p className="mt-5 max-w-[52ch] text-xl text-cream-2">
            Uma equipe de agentes de IA cria marca, textos e catálogo, critica o próprio trabalho e entrega o código completo, com login, banco e painel.
          </p>
          <form onSubmit={submit} className="gp-frame mt-8">
            <div className="gp-card p-4">
              <label htmlFor="idea" className="gp-title text-2xl">Qual é o negócio, e para quem?</label>
              <textarea
                id="idea"
                rows={3}
                value={idea}
                maxLength={LIMITS.purpose}
                disabled={busy}
                aria-describedby="idea-help"
                onChange={(e) => onIdea(e.target.value)}
                onKeyDown={(e) => (e.ctrlKey || e.metaKey) && e.key === 'Enter' && submit()}
                placeholder="Ex.: confeitaria caseira em Santa Maria, bolos por encomenda e doces para festa"
                className="mt-2 w-full resize-none bg-transparent text-xl leading-snug outline-none placeholder:text-[#6d6774]"
              />
              <div className="flex flex-wrap items-center justify-between gap-3 border-t-2 border-dashed border-[#c9bfae] pt-3">
                <p id="idea-help" className={`text-base ${touched && short ? 'font-bold text-[#9c2f2f]' : 'text-[#5a5560]'}`} role={touched && short ? 'alert' : undefined}>
                  {touched && short ? 'Escreva pelo menos uma frase sobre o negócio.' : 'Uma ou duas frases já bastam.'}
                </p>
                <Button type="submit" disabled={busy} className="!bg-ink !text-cream !shadow-none">
                  {busy ? <><Loader2 className="h-5 w-5 animate-spin" /> Escolhendo o app…</> : <>Montar meu app <ArrowRight className="h-5 w-5" /></>}
                </Button>
              </div>
            </div>
          </form>
          <ul className="mt-5 flex flex-wrap gap-2" aria-label="Exemplos de ideias">
            {EXAMPLES.map((ex) => (
              <li key={ex}>
                <button type="button" disabled={busy} onClick={() => onIdea(ex)} className="rounded-full border-2 border-line px-4 py-1.5 text-left text-base text-cream-2 transition hover:border-cream-2">
                  {ex}
                </button>
              </li>
            ))}
          </ul>
        </div>
        <img src="/gato/cat-hero.webp" alt="" className="mx-auto hidden w-full max-w-[420px] [mask-image:linear-gradient(to_right,transparent,#000_12%,#000_88%,transparent)] lg:block" />
      </section>

      <section aria-labelledby="models">
        <h2 id="models" className="gp-title text-4xl">Ou comece por um modelo</h2>
        <ul className="mt-6 grid gap-x-10 gap-y-2 md:grid-cols-2">
          {APP_LIST.map((app) => {
            const Icon = APP_ICONS[app.id];
            return (
              <li key={app.id}>
                <button onClick={() => onPick(app.id)} disabled={busy} className="group flex w-full items-center gap-4 border-b-2 border-line py-4 text-left transition hover:border-cream-2">
                  <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border-[3px] border-ink bg-cream text-ink transition group-hover:-rotate-6 group-hover:bg-lav group-hover:text-cream">
                    <Icon className="h-7 w-7" />
                  </span>
                  <span className="flex-1">
                    <span className="gp-title block text-2xl">{app.name}</span>
                    <span className="block leading-snug text-cream-2">{app.tagline}</span>
                  </span>
                  <ArrowRight className="h-5 w-5 shrink-0 text-muted transition group-hover:translate-x-1 group-hover:text-cream" />
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
