import { Check, ClipboardList, Eye, LayoutList, Loader2, Palette, PenLine, RotateCw, TriangleAlert } from 'lucide-react';
import { AGENTS, type AgentEvent, type AgentId } from '../../shared/agents';

const ICONS: Record<AgentId, typeof Eye> = { strategist: ClipboardList, art: Palette, writer: PenLine, curator: LayoutList, critic: Eye };

export type TeamState = Partial<Record<AgentId, AgentEvent>>;
export const reduceTeam = (state: TeamState, e: AgentEvent): TeamState => ({ ...state, [e.agent]: e });

const STATUS: Record<AgentEvent['status'], { icon: typeof Eye; className: string; label: string }> = {
  working: { icon: Loader2, className: 'animate-spin text-lav-soft', label: 'trabalhando' },
  revising: { icon: RotateCw, className: 'animate-spin text-warn', label: 'revisando' },
  done: { icon: Check, className: 'text-ok', label: 'pronto' },
  failed: { icon: TriangleAlert, className: 'text-warn', label: 'não concluiu' },
};

/** Uma pessoa da equipe: o que faz e o que está fazendo agora. */
export const AgentRow = ({ id, event, compact = false }: { id: AgentId; event?: AgentEvent; compact?: boolean }) => {
  const Icon = ICONS[id];
  const status = event && STATUS[event.status];
  const active = event?.status === 'working' || event?.status === 'revising';
  return (
    <div className={`flex items-start gap-4 transition-opacity ${event ? '' : 'opacity-45'}`}>
      <span className={`flex shrink-0 items-center justify-center rounded-2xl border-[3px] border-ink transition ${compact ? 'h-9 w-9' : 'h-14 w-14'} ${active ? '-rotate-6 bg-lav text-cream' : 'bg-cream text-ink'}`}>
        <Icon className={compact ? 'h-4 w-4' : 'h-7 w-7'} />
      </span>
      <div className="min-w-0 flex-1">
        <p className={`gp-title flex items-center gap-2 ${compact ? 'text-xl' : 'text-2xl'}`}>
          {AGENTS[id].name}
          {status && <status.icon className={`h-4 w-4 ${status.className}`} strokeWidth={3} aria-label={status.label} />}
        </p>
        <p className={`leading-snug text-cream-2 ${compact ? 'text-base' : 'text-lg'}`}>{event?.message ?? AGENTS[id].role}</p>
      </div>
    </div>
  );
};
