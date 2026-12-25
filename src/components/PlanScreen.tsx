import { CreditCard, MessageCircle, Sparkles } from 'lucide-react';
import { APPS, APP_LIST, FEATURES, type AppId, type FeatureId } from '../../shared/catalog';
import { LIMITS } from '../../shared/config';
import type { AiStatus } from '../lib/ai';
import type { WizardInput } from '../lib/generate';
import ScanReview, { type ScanInfo } from './ScanReview';
import { APP_ICONS } from './StartScreen';
import { Button, Notice, ScreenTitle } from './ui';

const FEATURE_ICONS: Record<FeatureId, typeof CreditCard> = { payments: CreditCard, assistant: MessageCircle };

const Toggle = ({ icon: Icon, title, children, checked, disabled, onChange }: {
  icon: typeof CreditCard;
  title: string;
  children: React.ReactNode;
  checked: boolean;
  disabled?: boolean;
  onChange: (value: boolean) => void;
}) => (
  <label className={`flex items-start gap-4 border-b-2 border-line py-5 ${disabled ? 'opacity-60' : 'cursor-pointer'}`}>
    <Icon className="mt-1 h-6 w-6 shrink-0 text-lav-soft" />
    <span className="flex-1">
      <span className="gp-title block text-2xl">{title}</span>
      <span className="mt-1 block text-lg leading-snug text-cream-2">{children}</span>
    </span>
    <input type="checkbox" role="switch" className="gp-switch" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
  </label>
);

export default function PlanScreen({ input, reason, scan, ai, onChange, onScan, onApp, onBack, onGenerate }: {
  input: WizardInput;
  /** Por que este app foi escolhido (vazio quando a pessoa escolheu o modelo). */
  reason: string;
  /** Leitura da foto enviada, se houve uma. */
  scan: ScanInfo | null;
  ai: AiStatus | null;
  onChange: (patch: Partial<WizardInput>) => void;
  onScan: (scan: ScanInfo) => void;
  onApp: (app: AppId) => void;
  onBack: () => void;
  onGenerate: () => void;
}) {
  const app = APPS[input.app];
  const valid = input.purpose.trim().length >= 10;
  const doubts = input.catalog && app.catalog ? (scan?.doubts.length ?? 0) : 0;
  const team = input.useAI && Boolean(ai?.available);
  const toggle = (id: FeatureId, on: boolean) => onChange({ features: on ? [...input.features, id] : input.features.filter((f) => f !== id) });
  return (
    <section className="grid grid-cols-[minmax(0,1fr)] gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      {input.catalog && app.catalog && scan && <ScanReview catalog={input.catalog} info={scan} onChange={(catalog) => onChange({ catalog })} onInfo={onScan} />}
      <div>
        <ScreenTitle sub={reason || app.tagline}>{app.name}</ScreenTitle>
        <p className="mt-5 text-lg text-cream-2">{app.description}</p>
        <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Trocar de modelo">
          {APP_LIST.map((a) => {
            const Icon = APP_ICONS[a.id];
            return (
              <button key={a.id} aria-pressed={a.id === input.app} onClick={() => onApp(a.id)} className={`inline-flex items-center gap-2 rounded-full border-2 px-4 py-1.5 text-base transition ${a.id === input.app ? 'border-cream bg-cream text-ink' : 'border-line text-cream-2 hover:border-cream-2'}`}>
                <Icon className="h-4 w-4" /> {a.name}
              </button>
            );
          })}
        </div>

        <label className="mt-8 block text-xl" htmlFor="purpose">O negócio e o público</label>
        <textarea id="purpose" rows={4} value={input.purpose} maxLength={LIMITS.purpose} placeholder={app.purposePlaceholder} onChange={(e) => onChange({ purpose: e.target.value })} className="gp-input mt-2" />
        <label className="mt-5 block text-xl" htmlFor="name">Nome do negócio</label>
        <input id="name" value={input.businessName} maxLength={LIMITS.businessName} placeholder={team ? 'Deixe vazio para a equipe sugerir' : ''} onChange={(e) => onChange({ businessName: e.target.value })} className="gp-input mt-2" />
      </div>

      <div>
        <h2 className="gp-title text-3xl">O que vai junto</h2>
        <p className="mt-1 text-lg text-cream-2">Login, banco em tempo real{input.app !== 'travel' ? ', painel admin' : ''} e configuração guiada já estão inclusos.</p>
        <div className="mt-3">
          {app.features.map((id) => (
            <Toggle key={id} icon={FEATURE_ICONS[id]} title={FEATURES[id].label} checked={input.features.includes(id)} onChange={(on) => toggle(id, on)}>
              {FEATURES[id].perApp[input.app]}
            </Toggle>
          ))}
          <Toggle icon={Sparkles} title="Equipe de agentes" checked={team} disabled={!ai?.available} onChange={(useAI) => onChange({ useAI })}>
            {input.catalog && app.catalog ? 'Cria marca e textos em volta dos itens da sua foto.' : app.catalog ? `Cria marca, textos e ${app.catalog.many} para o seu negócio.` : 'Cria marca e textos para o seu negócio.'} {input.catalog && app.catalog ? 'Sem ela, os textos saem de exemplo.' : 'Sem ela, o projeto sai com dados de exemplo.'}
          </Toggle>
        </div>
        {ai && !ai.available && <div className="mt-5"><Notice tone="warning">IA indisponível: {ai.reason}</Notice></div>}
        <div className="mt-8 flex flex-wrap gap-4">
          <Button variant="ghost" onClick={onBack}>Voltar</Button>
          <Button onClick={onGenerate} disabled={!ai || !valid || doubts > 0}>{team ? 'Chamar a equipe' : 'Montar com exemplos'}</Button>
        </div>
        {doubts > 0 && <p className="mt-3 text-lg text-warn">Falta confirmar {doubts === 1 ? 'um preço' : `${doubts} preços`} da foto.</p>}
        {!valid && <p className="mt-3 text-lg text-warn">Descreva o negócio em pelo menos uma frase para continuar.</p>}
      </div>
    </section>
  );
}
