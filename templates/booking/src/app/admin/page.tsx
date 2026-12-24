"use client";
import { FormEvent, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { api } from "@/convex/_generated/api";
import { addDays, localNow } from "@/convex/slots";
import { AdminGate, Tabs } from "@/components/AdminGate";
import CatalogAdmin from "@/components/CatalogAdmin";
import { Empty } from "@/components/Traco";
import { brl, errorText } from "@/lib/format";
import { clock, longDate, parseClock, STATUS_LABEL } from "@/lib/time";

const DAYS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

function Agenda() {
  const schedule = useQuery(api.schedule.get);
  const [picked, setPicked] = useState<string | null>(null);
  const date = picked ?? (schedule ? localNow(Date.now(), schedule.utcOffset).date : null);
  const bookings = useQuery(api.bookings.agenda, date ? { date } : "skip");
  const setStatus = useMutation(api.bookings.setStatus);
  const refunds = useQuery(api.bookings.refunds);
  const markRefunded = useMutation(api.bookings.markRefunded);
  const [error, setError] = useState<string | null>(null);
  if (!date) return <p className="muted" role="status">Carregando…</p>;
  return (
    <div className="stack">
      {refunds?.map((b) => (
        <div key={b._id} className="notice row between">
          <span>Devolva {brl(b.price)} a {b.customerName} ({b.serviceName}, {longDate(b.date)}) no painel do Stripe.</span>
          <button className="btn ghost small" onClick={() => markRefunded({ id: b._id })}>Já devolvi</button>
        </div>
      ))}
      <div className="row">
        <button className="icon-btn" aria-label="Dia anterior" onClick={() => setPicked(addDays(date, -1))}><ChevronLeft /></button>
        <label className="field"><input type="date" aria-label="Dia" value={date} onChange={(e) => e.target.value && setPicked(e.target.value)} /></label>
        <button className="icon-btn" aria-label="Próximo dia" onClick={() => setPicked(addDays(date, 1))}><ChevronRight /></button>
        <h2>{longDate(date)}</h2>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {bookings === undefined && <p className="muted" role="status">Carregando…</p>}
      {bookings?.length === 0 && <Empty>Nenhum horário marcado neste dia.</Empty>}
      <ul className="list">
        {bookings?.map((b) => (
          <li key={b._id} className="panel row between">
            <span className="price" style={{ minWidth: 110 }}>{clock(b.start)} – {clock(b.end)}</span>
            <span style={{ flex: 1, minWidth: 200 }}>
              <strong>{b.customerName}</strong> · {b.serviceName}
              <span className="small muted" style={{ display: "block" }}>{b.phone} · {brl(b.price)}{b.paid ? " (pago)" : ""}{b.note ? ` · ${b.note}` : ""}</span>
            </span>
            <span className="badge">{STATUS_LABEL[b.status]}</span>
            {b.status === "confirmed" && (
              <span className="row">
                {([["done", "Atendido"], ["no_show", "Faltou"], ["cancelled", "Cancelar"]] as const).map(([status, label]) => (
                  <button key={status} className="btn ghost small" onClick={() => (status !== "cancelled" || confirm("Cancelar este horário?")) && setStatus({ id: b._id, status }).then(() => setError(null), (err) => setError(errorText(err)))}>{label}</button>
                ))}
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Hours() {
  const schedule = useQuery(api.schedule.get);
  const save = useMutation(api.schedule.save);
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);
  if (!schedule) return <p className="muted" role="status">Carregando…</p>;
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const time = (name: string) => parseClock(String(data.get(name)));
    try {
      await save({
        week: DAYS.map((_, i) => ({ open: data.get(`open${i}`) === "on", start: time(`start${i}`), end: time(`end${i}`) })),
        breakStart: time("breakStart"),
        breakEnd: time("breakEnd"),
        step: Number(data.get("step")),
        notice: Number(data.get("notice")),
        closedDates: String(data.get("closedDates")).split(/[\s,;]+/).filter(Boolean),
        utcOffset: schedule.utcOffset,
      });
      setMessage({ error: false, text: "Expediente salvo." });
    } catch (err) {
      setMessage({ error: true, text: errorText(err) });
    }
  };
  return (
    <form className="panel stack narrow" onSubmit={submit}>
      {DAYS.map((day, i) => (
        <div key={day} className="row">
          <label className="row" style={{ width: 130 }}><input type="checkbox" name={`open${i}`} defaultChecked={schedule.week[i].open} style={{ width: 20, height: 20 }} /> {day}</label>
          <label className="field"><input type="time" required aria-label={`${day}, início`} name={`start${i}`} defaultValue={clock(schedule.week[i].start)} /></label>
          <span>às</span>
          <label className="field"><input type="time" required aria-label={`${day}, fim`} name={`end${i}`} defaultValue={clock(schedule.week[i].end)} /></label>
        </div>
      ))}
      <div className="two">
        <label className="field">Início da pausa<input type="time" required name="breakStart" defaultValue={clock(schedule.breakStart)} /></label>
        <label className="field">Fim da pausa<input type="time" required name="breakEnd" defaultValue={clock(schedule.breakEnd)} /></label>
        <label className="field">Um horário a cada (min)<input type="number" required min={5} max={240} step={5} name="step" defaultValue={schedule.step} /></label>
        <label className="field">Antecedência mínima (min)<input type="number" required min={0} name="notice" defaultValue={schedule.notice} /></label>
      </div>
      <p className="small muted">Para não ter pausa, use o mesmo horário no início e no fim.</p>
      <label className="field">Dias fechados<textarea name="closedDates" defaultValue={schedule.closedDates.join(", ")} placeholder="2027-01-01, 2027-02-16" /></label>
      {message && <p className={message.error ? "error" : "muted"} role="status">{message.text}</p>}
      <button className="btn" style={{ justifySelf: "start" }}>Salvar expediente</button>
    </form>
  );
}

export default function AdminPage() {
  return (
    <AdminGate>
      <div className="wrap page" style={{ maxWidth: 1600 }}>
        <Tabs tabs={[
          { label: "Agenda", content: <Agenda /> },
          { label: "Serviços", content: <CatalogAdmin withDuration /> },
          { label: "Expediente", content: <Hours /> },
        ]} />
      </div>
    </AdminGate>
  );
}
