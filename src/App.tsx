import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { KeyRound, RotateCcw } from 'lucide-react';
import { APPS, type AppId } from '../shared/catalog';
import { aiPlan, aiScan, getAiStatus, type AiStatus } from './lib/ai';
import { createProject, GENERATOR_VERSION, type Project, type WizardInput } from './lib/generate';
import { readPhoto } from './lib/photo';
import { isDesktop } from './lib/platform';
import ApiKeyModal from './components/ApiKeyModal';
import PlanScreen from './components/PlanScreen';
import type { ScanInfo } from './components/ScanReview';
import StartScreen from './components/StartScreen';
import StudioScreen from './components/StudioScreen';
import { reduceTeam, type TeamState } from './components/Team';

// A tela final traz os templates e o visualizador de código: só é baixada quando a pessoa segue para o plano.
const loadWorkspace = () => import('./components/Workspace');
const Workspace = lazy(loadWorkspace);

type Screen = 'start' | 'plan' | 'studio' | 'workspace';

const EMPTY: WizardInput = { app: 'menu', businessName: '', purpose: '', features: [], useAI: true };

export default function App() {
  const [screen, setScreen] = useState<Screen>('start');
  const [input, setInput] = useState<WizardInput>(EMPTY);
  const [reason, setReason] = useState('');
  const [planning, setPlanning] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scan, setScan] = useState<ScanInfo | null>(null);
  const [ai, setAi] = useState<AiStatus | null>(null);
  const [team, setTeam] = useState<TeamState>({});
  const [progress, setProgress] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [project, setProject] = useState<Project | null>(null);
  const [keyModal, setKeyModal] = useState(false);
  const run = useRef<AbortController | null>(null);

  const refreshAi = useCallback(() => void getAiStatus().then(setAi), []);
  useEffect(refreshAi, [refreshAi]);
  // Com chaves: no Chrome atual scrollTo devolve uma Promise, que o React tomaria por função de limpeza.
  useEffect(() => {
    window.scrollTo(0, 0);
    // Se a rede falhar aqui, o carregamento se repete ao abrir a tela.
    if (screen === 'plan') loadWorkspace().catch(() => {});
  }, [screen]);

  const pickApp = (app: AppId) => {
    setInput((prev) => ({ ...prev, app, features: APPS[app].features.filter((f) => prev.features.includes(f)) }));
    setReason('');
    setScreen('plan');
  };

  const planFromPhoto = async (file: File) => {
    setScanning(true);
    setScanError(null);
    try {
      const photo = await readPhoto(file);
      const { reason: read, unpriced, doubts, checked, ...plan } = await aiScan(photo);
      setInput((prev) => ({ ...prev, ...plan, useAI: true }));
      setScan({ unpriced, doubts, checked, photoUrl: photo.mimeType.startsWith('image/he') ? '' : `data:${photo.mimeType};base64,${photo.base64}` });
      setReason(read);
      setScreen('plan');
    } catch (err) {
      setScanError(err instanceof Error ? err.message : String(err));
    }
    setScanning(false);
  };

  const planFromIdea = async () => {
    setPlanning(true);
    const plan = await aiPlan(input.purpose, ai);
    setInput((prev) => ({ ...prev, app: plan.app, features: plan.features, businessName: plan.businessName, catalog: undefined }));
    setReason(plan.reason);
    setPlanning(false);
    setScreen('plan');
  };

  const generate = async () => {
    if (!ai) return;
    const controller = new AbortController();
    run.current = controller;
    setTeam({});
    setProgress('');
    setError(null);
    setScreen('studio');
    try {
      const created = await createProject(
        input,
        ai,
        (e) => !controller.signal.aborted && setTeam((t) => reduceTeam(t, e)),
        (message) => !controller.signal.aborted && setProgress(message),
        controller.signal,
      );
      if (controller.signal.aborted) return;
      setProject(created);
      setScreen('workspace');
    } catch (err) {
      if (!controller.signal.aborted) setError(err instanceof Error ? err.message : String(err));
    }
  };

  const cancel = () => {
    run.current?.abort();
    setScreen('plan');
  };

  const restart = () => {
    if (project && !confirm('Começar outro projeto? O atual só continua com você se já tiver sido baixado.')) return;
    run.current?.abort();
    setProject(null);
    setInput(EMPTY);
    setScreen('start');
  };

  return (
    <div className="flex min-h-screen flex-col">
      <header className="mx-auto flex w-full max-w-[1320px] items-center justify-between gap-4 px-4 py-4 sm:px-8">
        <button onClick={restart} className="flex items-center gap-3" aria-label="Gato Pingado, voltar ao início">
          <img src="/gato/logo.webp" alt="" className="h-14 w-auto" />
        </button>
        <div className="flex flex-wrap items-center justify-end gap-4 text-base">
          {ai && (
            <span className="flex items-center gap-2 text-cream-2" title={ai.available ? `Modelo ${ai.textModel}` : ai.reason}>
              <span className={`h-2.5 w-2.5 rounded-full ${ai.available ? 'bg-ok' : 'bg-warn'}`} />
              {ai.available ? 'Equipe de IA pronta' : 'IA desligada, usando exemplos'}
            </span>
          )}
          {isDesktop() && <button onClick={() => setKeyModal(true)} className="btn-ghost !px-4 !py-2 !text-lg"><KeyRound className="h-4 w-4" /> Chave Gemini</button>}
          {screen !== 'start' && <button onClick={restart} className="btn-ghost !px-4 !py-2 !text-lg"><RotateCcw className="h-4 w-4" /> Novo projeto</button>}
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 pt-4 pb-16 sm:px-8">
        {screen === 'start' && (
          <StartScreen idea={input.purpose} busy={planning || scanning} scanning={scanning} canScan={Boolean(ai?.available)} scanError={scanError} onPhoto={planFromPhoto} onIdea={(purpose) => setInput((prev) => ({ ...prev, purpose }))} onSubmit={planFromIdea} onPick={pickApp} />
        )}
        {screen === 'plan' && (
          <PlanScreen input={input} scan={scan} onScan={setScan} reason={reason} ai={ai} onChange={(patch) => setInput((prev) => ({ ...prev, ...patch }))} onApp={pickApp} onBack={() => setScreen('start')} onGenerate={generate} />
        )}
        {screen === 'studio' && <StudioScreen app={input.app} team={team} progress={progress} error={error} onCancel={cancel} onRetry={generate} />}
        {screen === 'workspace' && project && ai && (
          <Suspense fallback={<p className="text-xl text-cream-2" role="status">Abrindo o seu projeto…</p>}>
            <Workspace initial={project} ai={ai} />
          </Suspense>
        )}
      </main>

      <footer className="py-6 text-center text-base text-muted">Gato Pingado {GENERATOR_VERSION}. O código gerado é seu.</footer>

      {isDesktop() && <ApiKeyModal open={keyModal} onClose={() => setKeyModal(false)} onChanged={refreshAi} />}
    </div>
  );
}
