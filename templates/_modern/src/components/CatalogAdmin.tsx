"use client";
import { FormEvent, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import ImageField from "@/components/ImageField";
import { brl, duration, errorText, Item } from "@/lib/format";
import { SITE } from "@/lib/site";

type Draft = {
  id?: Id<"items">;
  name: string;
  price: string;
  description: string;
  category: string;
  imageUrl: string;
  durationMinutes: string;
  attributes: Record<string, string>;
  available: boolean;
};

const toDraft = (item?: Item): Draft => ({
  id: item?._id,
  name: item?.name ?? "",
  price: item ? String(item.price) : "",
  description: item?.description ?? "",
  category: item?.category ?? "",
  imageUrl: item?.imageUrl ?? "",
  durationMinutes: item?.durationMinutes ? String(item.durationMinutes) : "30",
  attributes: Object.fromEntries(Object.entries(item?.attributes ?? {}).map(([k, v]) => [k, String(v)])),
  available: item?.available ?? true,
});

/** Lista, cria, edita e esconde itens do catálogo. */
export default function CatalogAdmin({ withDuration = false }: { withDuration?: boolean }) {
  const items = useQuery(api.catalog.listAll);
  const save = useMutation(api.catalog.save);
  const setAvailable = useMutation(api.catalog.setAvailable);
  const remove = useMutation(api.catalog.remove);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async (work: () => Promise<unknown>) => {
    setError(null);
    try {
      await work();
      return true;
    } catch (err) {
      setError(errorText(err));
      return false;
    }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    setBusy(true);
    const attributes: Record<string, string | number> = {};
    for (const f of SITE.productFields) {
      const raw = draft.attributes[f.key]?.trim();
      if (raw) attributes[f.key] = f.type === "number" ? Number(raw) : raw;
    }
    const done = await run(() =>
      save({
        id: draft.id,
        item: {
          name: draft.name,
          price: Number(draft.price),
          description: draft.description,
          category: draft.category,
          imageUrl: draft.imageUrl,
          durationMinutes: withDuration ? Number(draft.durationMinutes) : undefined,
          attributes,
          available: draft.available,
        },
      }),
    );
    setBusy(false);
    if (done) setDraft(null);
  };

  if (items === undefined) return <p className="muted" role="status">Carregando…</p>;
  const set = (patch: Partial<Draft>) => setDraft((d) => (d ? { ...d, ...patch } : d));

  if (draft) {
    return (
      <form onSubmit={submit} className="panel stack narrow">
        <h2>{draft.id ? "Editar item" : "Novo item"}</h2>
        <ImageField value={draft.imageUrl} onChange={(imageUrl) => set({ imageUrl })} />
        <label className="field">Nome<input required maxLength={80} value={draft.name} onChange={(e) => set({ name: e.target.value })} /></label>
        <label className="field">Descrição<textarea maxLength={400} value={draft.description} onChange={(e) => set({ description: e.target.value })} /></label>
        <div className="two">
          <label className="field">Preço (R$)<input required type="number" min="0.01" step="0.01" value={draft.price} onChange={(e) => set({ price: e.target.value })} /></label>
          <label className="field">
            Categoria
            <input required maxLength={40} list="categorias" value={draft.category} onChange={(e) => set({ category: e.target.value })} />
            <datalist id="categorias">{[...new Set(items.map((i) => i.category))].map((c) => <option key={c} value={c} />)}</datalist>
          </label>
          {withDuration && (
            <label className="field">Duração (min)<input required type="number" min="5" max="480" step="5" value={draft.durationMinutes} onChange={(e) => set({ durationMinutes: e.target.value })} /></label>
          )}
          {SITE.productFields.map((f) => (
            <label key={f.key} className="field">
              {f.label}{f.unit ? ` (${f.unit})` : ""}
              <input type={f.type === "number" ? "number" : "text"} step="any" value={draft.attributes[f.key] ?? ""} onChange={(e) => set({ attributes: { ...draft.attributes, [f.key]: e.target.value } })} />
            </label>
          ))}
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="row">
          <button className="btn" disabled={busy}>{busy ? "Salvando…" : "Salvar item"}</button>
          <button type="button" className="btn ghost" onClick={() => { setDraft(null); setError(null); }}>Cancelar</button>
        </div>
      </form>
    );
  }

  return (
    <div className="stack">
      <div className="row between">
        <p className="muted">{items.length} itens</p>
        <button className="btn small" onClick={() => setDraft(toDraft())}><Plus size={18} /> Novo item</button>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <ul className="list">
        {items.map((item) => (
          <li key={item._id} className="panel row" style={{ padding: 14, opacity: item.available ? 1 : 0.6 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {item.imageUrl && <img src={item.imageUrl} alt="" className="thumb" />}
            <div style={{ flex: 1, minWidth: 160 }}>
              <h3>{item.name}</h3>
              <p className="small muted">{item.category} · {brl(item.price)}{withDuration && item.durationMinutes ? ` · ${duration(item.durationMinutes)}` : ""}</p>
            </div>
            <button className="btn ghost small" onClick={() => run(() => setAvailable({ id: item._id, available: !item.available }))}>
              {item.available ? "Esconder do site" : "Mostrar no site"}
            </button>
            <button className="icon-btn" aria-label={`Editar ${item.name}`} onClick={() => { setError(null); setDraft(toDraft(item)); }}><Pencil size={18} /></button>
            <button className="icon-btn" aria-label={`Excluir ${item.name}`} onClick={() => confirm(`Excluir "${item.name}"?`) && run(() => remove({ id: item._id }))}><Trash2 size={18} /></button>
          </li>
        ))}
      </ul>
    </div>
  );
}
