"use client";
import Link from "next/link";
import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Empty, ScreenHead } from "@/components/Traco";
import SignInGate from "@/components/SignInGate";
import { usePayOnline } from "@/components/payOnline";
import { brl, errorText } from "@/lib/format";
import { clock, longDate, STATUS_LABEL } from "@/lib/time";

function Bookings() {
  const bookings = useQuery(api.bookings.mine);
  const cancel = useMutation(api.bookings.cancel);
  const payOnline = usePayOnline();
  const [error, setError] = useState<string | null>(null);
  if (bookings === undefined) return <p className="muted" role="status">Carregando…</p>;
  if (bookings.length === 0) return <Empty action={<Link href="/agendar" className="btn">Escolher um horário</Link>}>Você ainda não marcou nada.</Empty>;
  const run = (work: Promise<unknown>) => work.then(() => setError(null), (err) => setError(errorText(err)));
  return (
    <>
      {error && <p className="error" role="alert">{error}</p>}
      <ul className="list">
        {bookings.map((b) => (
          <li key={b._id} className="panel stack">
            <div className="row between">
              <h2>{b.serviceName}</h2>
              <span className="badge">{STATUS_LABEL[b.status]}</span>
            </div>
            <p>{longDate(b.date)}, das {clock(b.start)} às {clock(b.end)} · {brl(b.price)}{b.paid ? ", pago" : ""}</p>
            {b.needsRefund && <p className="notice small">Seu pagamento será devolvido pela equipe.</p>}
            {(b.status === "confirmed" || b.status === "pending_payment") && (
              <div className="row">
                {b.status === "pending_payment" && payOnline && <button className="btn small" onClick={() => run(payOnline(b._id))}>Pagar agora</button>}
                <button className="btn ghost small" onClick={() => confirm("Cancelar este horário?") && run(cancel({ id: b._id }))}>Cancelar horário</button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}

export default function BookingsPage() {
  return (
    <div className="wrap page narrow stack">
      <ScreenHead>Meus horários</ScreenHead>
      <SignInGate reason="Entre para ver os seus horários."><Bookings /></SignInGate>
    </div>
  );
}
