"use client";
import { FormEvent, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useAction, useQuery } from "convex/react";
import { MessageCircle, Send, X } from "lucide-react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import ItemAction from "@/components/ItemAction";
import SignInGate from "@/components/SignInGate";
import { brl, errorText } from "@/lib/format";
import { SITE } from "@/lib/site";

type Message = { role: "user" | "model"; text: string; itemIds?: Id<"items">[] };

const STARTERS = ["O que você recomenda?", "Qual é a opção mais em conta?", "Me ajuda a escolher"];

export default function Assistant() {
  const path = usePathname();
  const items = useQuery(api.catalog.list);
  const ask = useAction(api.assistant.ask);
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [messages, busy]);
  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open]);

  const send = async (text: string) => {
    if (!text.trim() || busy) return;
    const next: Message[] = [...messages, { role: "user", text: text.trim() }];
    setMessages(next);
    setDraft("");
    setBusy(true);
    setError(null);
    try {
      const answer = await ask({ messages: next.map(({ role, text }) => ({ role, text })) });
      setMessages([...next, { role: "model", text: answer.reply, itemIds: answer.itemIds }]);
    } catch (err) {
      // Devolve a pergunta para o campo: a pessoa não precisa digitar de novo.
      setMessages(messages);
      setDraft(text);
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  if (path.startsWith("/admin")) return null;
  if (!open) return <button className="btn fab" onClick={() => setOpen(true)}><MessageCircle size={20} /> Tirar dúvida</button>;

  return (
    <aside className="sheet" role="dialog" aria-label={`Atendente de ${SITE.name}`}>
      <header>
        <div>
          <h2 style={{ fontSize: "1.25rem" }}>Atendente de {SITE.name}</h2>
          <p className="small muted">Respostas por IA. Confirme com a equipe o que for importante, como alergias.</p>
        </div>
        <button autoFocus className="icon-btn" aria-label="Fechar atendente" onClick={() => setOpen(false)}><X /></button>
      </header>
      <div className="scroll">
        <SignInGate reason="Entre na sua conta para conversar com o atendente.">
          <div className="stack" aria-live="polite">
            {messages.length === 0 && STARTERS.map((s) => <button key={s} className="chip" style={{ justifySelf: "start" }} onClick={() => send(s)}>{s}</button>)}
            {messages.map((m, i) => (
              <div key={i} className="stack" style={{ gap: 8, justifyItems: m.role === "user" ? "end" : "start" }}>
                <p className={m.role === "user" ? "notice" : "panel"} style={{ padding: "10px 16px", maxWidth: "90%" }}>{m.text}</p>
                {m.itemIds?.map((id) => {
                  const item = items?.find((x) => x._id === id);
                  return item && (
                    <div key={id} className="panel row between" style={{ padding: 12, width: "100%" }}>
                      <span><strong>{item.name}</strong><span className="small muted" style={{ display: "block" }}>{brl(item.price)}</span></span>
                      <ItemAction item={item} />
                    </div>
                  );
                })}
              </div>
            ))}
            {busy && <p className="muted">Escrevendo…</p>}
            {error && <p className="error" role="alert">{error}</p>}
            <div ref={end} />
          </div>
        </SignInGate>
      </div>
      <footer>
        <form className="row" style={{ width: "100%", flexWrap: "nowrap" }} onSubmit={(e: FormEvent) => { e.preventDefault(); void send(draft); }}>
          <label className="field" style={{ flex: 1 }}><input aria-label="Sua pergunta" placeholder="Escreva a sua pergunta" maxLength={600} value={draft} onChange={(e) => setDraft(e.target.value)} /></label>
          <button className="btn small" aria-label="Enviar" disabled={busy || !draft.trim()}><Send size={18} /></button>
        </form>
      </footer>
    </aside>
  );
}
