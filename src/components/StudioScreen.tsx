import { APPS, type AppId } from '../../shared/catalog';
import { creatorsFor } from '../../shared/agents';
import { AgentRow, type TeamState } from './Team';
import { Button, Notice, ScreenTitle } from './ui';

/** A equipe trabalhando: uma pessoa define o rumo, as outras criam em paralelo, a última critica. */
export default function StudioScreen({ app, team, progress, error, onCancel, onRetry }: {
  app: AppId;
  team: TeamState;
  progress: string;
  error: string | null;
  onCancel: () => void;
  onRetry: () => void;
}) {
  const revising = Object.values(team).some((e) => e.status === 'revising');
  const stage = error
    ? 'A equipe parou no meio do caminho.'
    : progress || (revising ? 'O crítico pediu ajustes. A equipe está refazendo.' : team.critic ? 'Tudo criado. Agora vem a crítica.' : team.writer ? (creatorsFor(app).length > 1 ? 'Textos e catálogo sendo criados ao mesmo tempo, a partir do mesmo briefing.' : 'Escrevendo os textos a partir do briefing.') : 'Primeiro, entender o seu negócio.');
  return (
    <section className="grid gap-12 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,0.7fr)]">
      <div>
        <ScreenTitle sub={<span role="status">{stage}</span>}>{error ? 'Não deu desta vez' : `Criando ${APPS[app].name.toLowerCase()}`}</ScreenTitle>
        <div className="mt-10">
          <AgentRow id="strategist" event={team.strategist} />
          <div className="my-6 ml-7 space-y-6 border-l-2 border-dashed border-line pl-9">
            {creatorsFor(app).map((id) => <AgentRow key={id} id={id} event={team[id]} />)}
          </div>
          <AgentRow id="critic" event={team.critic} />
        </div>
        <div className="mt-10 space-y-4">
          {error && <Notice tone="error">{error}</Notice>}
          <div className="flex flex-wrap gap-4">
            <Button variant="ghost" onClick={onCancel}>{error ? 'Voltar ao plano' : 'Cancelar'}</Button>
            {error && <Button onClick={onRetry}>Tentar de novo</Button>}
          </div>
        </div>
      </div>
      <img src="/gato/cat-sleep.webp" alt="" className="hidden w-full self-end opacity-90 lg:block" />
    </section>
  );
}
