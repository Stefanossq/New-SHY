"use client";
import { FormEvent, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAction, useMutation } from "convex/react";
import { ConvexError } from "convex/values";
import { Send } from "lucide-react";
import { SignedIn, SignedOut, SignInButton } from "@clerk/nextjs";
import { api } from "@/convex/_generated/api";
import Itinerary, { type Plan, readPlan } from "@/components/Itinerary";
import { Cat, Empty, ScreenHead } from "@/components/Traco";
import { errorText } from "@/lib/errors";

const BUDGETS = ["Econômico", "Médio", "Alto"];
const TRAVELERS = ["Sozinho", "Casal", "Família", "Amigos"];

function Choice({ label, options, value, onChange }: { label: string; options: string[]; value: string; onChange: (v: string) => void }) {
  return (
    <div className="field" role="group" aria-label={label}>
      <span>{label}</span>
      <div className="row">{options.map((o) => <button key={o} type="button" className="chip" aria-pressed={o === value} onClick={() => onChange(o)}>{o}</button>)}</div>
    </div>
  );
}

function Planner() {
  const generate = useAction(api.ai.generateItinerary);
  const saveTrip = useMutation(api.trips.createTrip);
  const router = useRouter();
  const [form, setForm] = useState({ destination: "", days: 3, budget: BUDGETS[1], travelers: TRAVELERS[1] });
  const [result, setResult] = useState<{ form: typeof form; plan: Plan } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const run = async (task: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try {
      await task();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    run(async () => {
      const plan = readPlan(await generate(form));
      if (!plan) throw new ConvexError("O roteiro veio incompleto. Tente de novo.");
      setResult({ form, plan });
    });
  };
  // Salva o que foi pedido quando o roteiro foi feito, mesmo que o formulário já tenha mudado.
  const save = () => run(async () => {
    if (!result) return;
    await saveTrip({ ...result.form, itinerary: JSON.stringify(result.plan), title: result.plan.title });
    router.push("/my-trips");
  });

  return (
    <div className="stack" style={{ minWidth: 0, gap: 28 }}>
      <form onSubmit={submit} className="panel stack">
        <div className="two">
          <label className="field">Para onde?<input required maxLength={100} value={form.destination} onChange={(e) => setForm({ ...form, destination: e.target.value })} placeholder="Lisboa" /></label>
          <label className="field">Quantos dias?<input required type="number" min={1} max={15} value={form.days || ""} onChange={(e) => setForm({ ...form, days: Number(e.target.value) })} /></label>
        </div>
        <Choice label="Orçamento" options={BUDGETS} value={form.budget} onChange={(budget) => setForm({ ...form, budget })} />
        <Choice label="Quem vai?" options={TRAVELERS} value={form.travelers} onChange={(travelers) => setForm({ ...form, travelers })} />
        {error && <p className="error" role="alert">{error}</p>}
        <SignedIn><button className="btn" style={{ justifySelf: "start" }} disabled={busy}>{busy ? "Um momento…" : "Montar roteiro"}</button></SignedIn>
        <SignedOut><SignInButton mode="modal"><button type="button" className="btn" style={{ justifySelf: "start" }}>Entrar para montar</button></SignInButton></SignedOut>
      </form>
      {result ? (
        <section className="stack">
          <div className="row between">
            <div style={{ flex: 1, minWidth: 240 }}><h2>{result.plan.title}</h2><p className="muted">{result.plan.summary}</p></div>
            <button onClick={save} disabled={busy} className="btn lav small">Salvar roteiro</button>
          </div>
          <Itinerary plan={result.plan} />
        </section>
      ) : (
        <Empty>Diga para onde vai. O roteiro aparece aqui, dia a dia.</Empty>
      )}
    </div>
  );
}

function Chat() {
  const sendMessage = useAction(api.ai.chat);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<{ role: "user" | "model"; text: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const log = useRef<HTMLDivElement>(null);

  // Rola só a conversa, sem mexer na página.
  useEffect(() => { log.current?.scrollTo({ top: log.current.scrollHeight }); }, [messages]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text) return;
    setInput("");
    setBusy(true);
    setMessages((m) => [...m, { role: "user", text }]);
    try {
      const reply = await sendMessage({ message: text, history: messages.map((m) => ({ role: m.role, parts: [{ text: m.text }] })) });
      setMessages((m) => [...m, { role: "model", text: reply ?? "" }]);
    } catch (err) {
      setMessages((m) => [...m, { role: "model", text: errorText(err) }]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <aside className="panel stack">
      <h2>Tire uma dúvida</h2>
      <div ref={log} className="stack" aria-live="polite" style={{ maxHeight: 420, overflowY: "auto", padding: 5 }}>
        {messages.length === 0 && <><Cat pose="espia" /><p className="muted">Visto, clima, transporte: pergunte o que quiser sobre a viagem.</p></>}
        {messages.map((m, i) => <p key={i} className={m.role === "user" ? "bubble mine" : "bubble"} style={{ justifySelf: m.role === "user" ? "end" : "start" }}>{m.text}</p>)}
        {busy && <p className="muted">Escrevendo…</p>}
      </div>
      <form onSubmit={submit} className="field" style={{ display: "flex", gap: 12, alignItems: "center" }}>
        <input value={input} maxLength={1000} onChange={(e) => setInput(e.target.value)} aria-label="Pergunta" placeholder="Precisa de visto?" />
        <button className="btn small" disabled={busy} aria-label="Enviar"><Send size={18} /></button>
      </form>
    </aside>
  );
}

export default function PlanPage() {
  return (
    <div className="wrap page stack" style={{ gap: 28 }}>
      <ScreenHead sub="Destino, dias e jeito de viajar.">Planejar viagem</ScreenHead>
      <div className="detail" style={{ alignItems: "start" }}><Planner /><Chat /></div>
    </div>
  );
}
