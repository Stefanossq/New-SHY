"use client";
import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Doc } from "@/convex/_generated/dataModel";
import { AdminGate, Tabs } from "@/components/AdminGate";
import CatAlert from "@/components/CatAlert";
import CatalogAdmin from "@/components/CatalogAdmin";
import { Empty } from "@/components/Traco";
import { brl, errorText } from "@/lib/format";

type Lead = Doc<"leads">;

const STAGES: { id: Lead["stage"]; title: string }[] = [
  { id: "new", title: "Novos" },
  { id: "talking", title: "Conversando" },
  { id: "proposal", title: "Proposta enviada" },
  { id: "won", title: "Fechados" },
  { id: "lost", title: "Perdidos" },
];

const contactLink = (contact: string) => {
  if (contact.includes("@")) return `mailto:${contact}`;
  const digits = contact.replace(/\D/g, "");
  return `https://wa.me/${digits.startsWith("55") && digits.length > 11 ? digits : `55${digits}`}`;
};

function LeadCard({ lead, run }: { lead: Lead; run: (work: Promise<unknown>) => void }) {
  const update = useMutation(api.leads.update);
  const remove = useMutation(api.leads.remove);
  return (
    <article className="ticket">
      <div className="row between">
        <strong>{lead.name}</strong>
        <span className="small muted">{new Date(lead._creationTime).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}</span>
      </div>
      {lead.serviceName && <span className="badge" style={{ justifySelf: "start" }}>{lead.serviceName}</span>}
      <p className="small" style={{ whiteSpace: "pre-wrap" }}>{lead.message}</p>
      <a className="small" href={contactLink(lead.contact)} target="_blank" rel="noreferrer"><u>{lead.contact}</u></a>
      <label className="field small">Etapa
        <select value={lead.stage} onChange={(e) => run(update({ id: lead._id, stage: e.target.value as Lead["stage"] }))}>
          {STAGES.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
        </select>
      </label>
      <label className="field small">Valor (R$)
        <input type="number" min="0" step="0.01" defaultValue={lead.value ?? ""} onBlur={(e) => e.target.value !== "" && Number(e.target.value) !== lead.value && run(update({ id: lead._id, value: Number(e.target.value) }))} />
      </label>
      <label className="field small">Anotações
        <textarea defaultValue={lead.notes} maxLength={3000} style={{ minHeight: 64 }} onBlur={(e) => e.target.value !== lead.notes && run(update({ id: lead._id, notes: e.target.value }))} />
      </label>
      {lead.stage === "lost" && <button className="btn ghost small" onClick={() => confirm(`Excluir ${lead.name}?`) && run(remove({ id: lead._id }))}>Excluir contato</button>}
    </article>
  );
}

function Funnel() {
  const leads = useQuery(api.leads.funnel);
  const [error, setError] = useState<string | null>(null);
  if (leads === undefined) return <p className="muted" role="status">Carregando…</p>;
  const run = (work: Promise<unknown>) => void work.then(() => setError(null), (err) => setError(errorText(err)));
  return (
    <>
      {error && <p className="error" role="alert">{error}</p>}
      <CatAlert ids={leads.filter((l) => l.stage === "new").map((l) => l._id)} message="Alguém pediu orçamento!" />
      <div className="board">
        {STAGES.map((stage) => {
          const list = leads.filter((l) => l.stage === stage.id);
          const total = list.reduce((n, l) => n + (l.value ?? 0), 0);
          return (
            <section key={stage.id}>
              <h2>{stage.title}<span className="muted small">{list.length}{total > 0 ? ` · ${brl(total)}` : ""}</span></h2>
              {list.map((l) => <LeadCard key={l._id} lead={l} run={run} />)}
              {list.length === 0 && <Empty tight>{stage.id === "new" ? "Os pedidos do site aparecem aqui." : "Nada por aqui."}</Empty>}
            </section>
          );
        })}
      </div>
    </>
  );
}

export default function AdminPage() {
  return (
    <AdminGate>
      <div className="wrap page" style={{ maxWidth: 1600 }}>
        <Tabs tabs={[{ label: "Orçamentos", content: <Funnel /> }, { label: "Serviços", content: <CatalogAdmin /> }]} />
      </div>
    </AdminGate>
  );
}
