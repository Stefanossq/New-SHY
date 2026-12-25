"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { addDays, HORIZON_DAYS, isOpenDay, localNow } from "@/convex/slots";
import Hydrated from "@/components/Hydrated";
import { Empty, ScreenHead } from "@/components/Traco";
import SignInGate from "@/components/SignInGate";
import { usePayOnline } from "@/components/payOnline";
import { brl, duration, errorText } from "@/lib/format";
import { clock, dateLabel, longDate } from "@/lib/time";

function Scheduler() {
  const router = useRouter();
  const params = useSearchParams();
  const items = useQuery(api.catalog.list);
  const schedule = useQuery(api.schedule.get);
  const create = useMutation(api.bookings.create);
  const payOnline = usePayOnline();
  const [serviceId, setServiceId] = useState(params.get("servico") ?? "");
  const [pickedDate, setPickedDate] = useState("");
  const [start, setStart] = useState<number | null>(null);
  const [now, setNow] = useState(() => Math.floor(Date.now() / 60_000) * 60_000);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Horários que já passaram somem sem recarregar a página.
  useEffect(() => {
    const timer = setInterval(() => setNow(Math.floor(Date.now() / 60_000) * 60_000), 60_000);
    return () => clearInterval(timer);
  }, []);

  const days = useMemo(() => {
    if (!schedule) return [];
    const today = localNow(now, schedule.utcOffset).date;
    return Array.from({ length: HORIZON_DAYS + 1 }, (_, i) => addDays(today, i)).filter((d) => isOpenDay(schedule, d));
  }, [schedule, now]);

  const service = items?.find((i) => i._id === serviceId);
  const date = days.includes(pickedDate) ? pickedDate : (days[0] ?? "");
  const slots = useQuery(api.bookings.available, service && date ? { itemId: service._id, date, now } : "skip");
  // Se alguém ocupar o horário escolhido, ele deixa de estar selecionado na hora.
  const chosen = start !== null && slots?.includes(start) ? start : null;

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!service || chosen === null) return;
    const data = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    try {
      const id = await create({
        itemId: service._id,
        date,
        start: chosen,
        customerName: String(data.get("name")),
        phone: String(data.get("phone")),
        note: String(data.get("note") ?? "") || undefined,
      });
      if (payOnline) await payOnline(id).catch(() => router.push("/reservas"));
      else router.push("/reservas");
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  };

  if (!items || !schedule) return <p className="muted" role="status">Carregando…</p>;
  return (
    <div className="stack" style={{ gap: 32 }}>
      <section className="stack">
        <h2>Serviço</h2>
        <div className="grid" role="group" aria-label="Escolha o serviço">
          {items.map((item) => (
            <button key={item._id} type="button" className="panel" aria-pressed={item._id === serviceId} onClick={() => { setServiceId(item._id); setStart(null); }}
              style={{ textAlign: "left", padding: 18, background: item._id === serviceId ? "var(--accent)" : undefined, color: item._id === serviceId ? "var(--accent-text)" : undefined, borderColor: item._id === serviceId ? "var(--ink)" : undefined }}>
              <strong>{item.name}</strong>
              <span className="small" style={{ display: "block" }}>{brl(item.price)}{item.durationMinutes ? ` · ${duration(item.durationMinutes)}` : ""}</span>
            </button>
          ))}
        </div>
      </section>

      {service && (
        <section className="stack">
          <h2>Dia e horário</h2>
          <div className="chips" role="group" aria-label="Escolha o dia">
            {days.map((d) => (
              <button key={d} type="button" className="chip" aria-pressed={d === date} aria-label={longDate(d)} onClick={() => { setPickedDate(d); setStart(null); }} style={{ borderRadius: 18, textAlign: "center" }}>
                <span className="small" style={{ display: "block" }}>{dateLabel(d, { weekday: "short" }).replace(".", "")}</span>
                {dateLabel(d, { day: "2-digit", month: "2-digit" })}
              </button>
            ))}
          </div>
          {days.length === 0 && <p className="muted">A agenda está fechada nos próximos dias.</p>}
          {date && slots === undefined && <p className="muted" role="status">Buscando horários…</p>}
          {slots?.length === 0 && <Empty>Nenhum horário livre em {longDate(date)}. Tente outro dia.</Empty>}
          {slots && slots.length > 0 && (
            <div className="row" role="group" aria-label={`Horários de ${longDate(date)}`}>
              {slots.map((t) => <button key={t} type="button" className="chip price" aria-pressed={t === chosen} onClick={() => setStart(t)}>{clock(t)}</button>)}
            </div>
          )}
        </section>
      )}

      {service && chosen !== null && (
        <section className="stack narrow">
          <h2>Seus dados</h2>
          <p className="notice">{service.name}, {longDate(date)}, das {clock(chosen)} às {clock(chosen + (service.durationMinutes ?? 0))}. {brl(service.price)}</p>
          <SignInGate reason="Entre na sua conta para confirmar. Assim você consegue ver e cancelar o horário depois.">
            <form className="stack" onSubmit={submit}>
              <div className="two">
                <label className="field">Seu nome<input name="name" required maxLength={80} autoComplete="name" /></label>
                <label className="field">Telefone com DDD<input name="phone" required type="tel" maxLength={30} autoComplete="tel" /></label>
              </div>
              <label className="field">Observações (opcional)<textarea name="note" maxLength={300} /></label>
              {error && <p className="error" role="alert">{error}</p>}
              <button className="btn" disabled={busy}>{busy ? "Reservando…" : payOnline ? "Pagar e confirmar" : "Confirmar horário"}</button>
            </form>
          </SignInGate>
        </section>
      )}
      {error && chosen === null && <p className="error" role="alert">{error}</p>}
    </div>
  );
}

export default function BookPage() {
  return (
    <div className="wrap page stack" style={{ gap: 28 }}>
      <ScreenHead sub="Escolha o serviço, o dia e a hora.">Agendar horário</ScreenHead>
      <Hydrated fallback={<p className="muted">Carregando…</p>}><Scheduler /></Hydrated>
    </div>
  );
}
