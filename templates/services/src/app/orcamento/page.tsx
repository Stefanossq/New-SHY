"use client";
import { useSearchParams } from "next/navigation";
import { FormEvent, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import Hydrated from "@/components/Hydrated";
import { Cat, ScreenHead } from "@/components/Traco";
import { errorText } from "@/lib/format";
import { SITE } from "@/lib/site";

function QuoteForm() {
  const params = useSearchParams();
  const items = useQuery(api.catalog.list);
  const create = useMutation(api.leads.create);
  const [service, setService] = useState(params.get("servico") ?? "");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const value = (name: string) => String(data.get(name) ?? "");
    setState("sending");
    setError(null);
    try {
      await create({ name: value("name"), contact: value("contact"), message: value("message"), itemId: service || undefined, website: value("website") });
      setState("sent");
    } catch (err) {
      setError(errorText(err));
      setState("idle");
    }
  };

  if (state === "sent") {
    return (
      <div className="empty" role="status">
        <Cat pose="espia" />
        <h2>Pedido enviado</h2>
        <p>{SITE.name} recebeu a sua mensagem e vai responder no contato que você deixou.</p>
      </div>
    );
  }
  return (
    <form onSubmit={submit} className="stack">
      <label className="field">
        Serviço
        <select value={service} onChange={(e) => setService(e.target.value)}>
          <option value="">Ainda não sei</option>
          {items?.map((i) => <option key={i._id} value={i._id}>{i.name}</option>)}
        </select>
      </label>
      <div className="two">
        <label className="field">Seu nome<input name="name" required maxLength={80} autoComplete="name" /></label>
        <label className="field">E-mail ou telefone com DDD<input name="contact" required maxLength={120} /></label>
      </div>
      <label className="field">O que você precisa?<textarea name="message" required minLength={10} maxLength={1500} rows={6} placeholder="Datas, tamanho, referências: o que ajudar a entender." /></label>
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: "absolute", left: -9999 }} />
      {error && <p className="error" role="alert">{error}</p>}
      <button className="btn" style={{ justifySelf: "start" }} disabled={state === "sending"}>{state === "sending" ? "Enviando…" : "Enviar pedido"}</button>
    </form>
  );
}

export default function QuotePage() {
  return (
    <div className="wrap page narrow stack">
      <ScreenHead sub="Conte o que precisa. Não precisa criar conta.">Pedir orçamento</ScreenHead>
      <Hydrated fallback={<p className="muted">Carregando…</p>}><QuoteForm /></Hydrated>
    </div>
  );
}
