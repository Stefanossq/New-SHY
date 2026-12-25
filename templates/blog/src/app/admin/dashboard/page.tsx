"use client";
import { FormEvent, useState } from "react";
import { useAction, useMutation, useQuery } from "convex/react";
import { Pencil, Trash2 } from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { AdminGate, Tabs } from "@/components/AdminGate";
import { Empty } from "@/components/Traco";
import { errorText } from "@/lib/errors";

function Posts() {
  const posts = useQuery(api.jikan.getPosts);
  const remove = useMutation(api.mutations.deletePost);
  const update = useMutation(api.mutations.updatePost);
  const [editing, setEditing] = useState<Doc<"posts"> | null>(null);
  const [error, setError] = useState("");

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const { _id: id, title, slug, content_markdown, image_url } = editing;
    try {
      await update({ id, title, slug, content_markdown, image_url });
      setEditing(null);
      setError("");
    } catch (err) {
      setError(errorText(err));
    }
  };

  if (!posts) return <p className="muted" role="status">Carregando…</p>;
  if (editing) {
    const set = (patch: Partial<Doc<"posts">>) => setEditing({ ...editing, ...patch });
    return (
      <form className="panel stack" onSubmit={save}>
        <h2>Editar post</h2>
        <label className="field">Título<input required value={editing.title} onChange={(e) => set({ title: e.target.value })} /></label>
        <div className="two">
          <label className="field">Endereço do post<input required value={editing.slug} onChange={(e) => set({ slug: e.target.value })} /></label>
          <label className="field">Link da imagem<input required value={editing.image_url} onChange={(e) => set({ image_url: e.target.value })} /></label>
        </div>
        <label className="field">Texto (Markdown)<textarea required style={{ minHeight: 320 }} value={editing.content_markdown} onChange={(e) => set({ content_markdown: e.target.value })} /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="row"><button className="btn">Salvar post</button><button type="button" className="btn ghost" onClick={() => setEditing(null)}>Cancelar</button></div>
      </form>
    );
  }
  if (posts.length === 0) return <Empty>Nenhum post ainda. Abra “Criar com IA” e gere os primeiros.</Empty>;
  return (
    <ul className="list">
      {posts.map((p) => (
        <li key={p._id} className="panel row" style={{ padding: 14 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={p.image_url} alt="" className="thumb" />
          <div style={{ flex: 1, minWidth: 180 }}><h3>{p.title}</h3><p className="small muted">{new Date(p.published_date).toLocaleDateString("pt-BR")}</p></div>
          <button className="icon-btn" onClick={() => setEditing(p)} aria-label={`Editar ${p.title}`}><Pencil size={18} /></button>
          <button className="icon-btn" onClick={() => confirm(`Excluir “${p.title}”?`) && remove({ id: p._id })} aria-label={`Excluir ${p.title}`}><Trash2 size={18} /></button>
        </li>
      ))}
    </ul>
  );
}

function Create() {
  const jobs = [
    { title: "Três posts novos", hint: "Sorteia animes e escreve uma recomendação para cada um.", run: useAction(api.jikan.generateContent) },
    { title: "Jogo da semana", hint: "Escolhe um jogo gratuito e escreve a chamada.", run: useAction(api.jikan.generateGame) },
    { title: "Vídeo em destaque", hint: "Troca o trailer mostrado na página de posts.", run: useAction(api.jikan.generatePromoVideo) },
  ];
  const [busy, setBusy] = useState("");
  const [status, setStatus] = useState("");

  const start = async (job: (typeof jobs)[number]) => {
    setBusy(job.title);
    setStatus("");
    try {
      setStatus(await job.run());
    } catch (err) {
      setStatus(`Não deu certo: ${errorText(err)}`);
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="stack">
      {jobs.map((job) => (
        <div key={job.title} className="panel row between">
          <div style={{ flex: 1, minWidth: 220 }}><h3>{job.title}</h3><p className="muted">{job.hint}</p></div>
          <button className="btn small" disabled={!!busy} onClick={() => start(job)}>{busy === job.title ? "Criando…" : "Criar"}</button>
        </div>
      ))}
      <p role="status">{status}</p>
    </div>
  );
}

function Log() {
  const logs = useQuery(api.jikan.getAuditLogs);
  if (!logs) return <p className="muted" role="status">Carregando…</p>;
  if (logs.length === 0) return <Empty>Nada registrado ainda.</Empty>;
  return (
    <ul className="list">
      {logs.map((log) => (
        <li key={log._id} className="panel row" style={{ padding: 16 }}>
          <span className={log.status === "SUCCESS" ? "badge" : "error"}>{log.status === "SUCCESS" ? "Certo" : "Falhou"}</span>
          <span style={{ flex: 1, minWidth: 200 }}>{log.output_summary}</span>
          <span className="small muted">{new Date(log.timestamp).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}</span>
        </li>
      ))}
    </ul>
  );
}

export default function AdminDashboard() {
  return (
    <AdminGate>
      <div className="wrap page">
        <Tabs tabs={[{ label: "Posts", content: <Posts /> }, { label: "Criar com IA", content: <Create /> }, { label: "Registro", content: <Log /> }]} />
      </div>
    </AdminGate>
  );
}
