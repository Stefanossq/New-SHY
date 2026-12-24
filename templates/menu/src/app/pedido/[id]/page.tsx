"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { useQuery } from "convex/react";
import { Check } from "lucide-react";
import { api } from "@/convex/_generated/api";
import { Cat, type Pose, ScreenHead } from "@/components/Traco";
import SignInGate from "@/components/SignInGate";
import { usePayOnline } from "@/components/payOnline";
import { brl, errorText } from "@/lib/format";
import { Order, orderCode, statusLabel } from "@/lib/order";

const STEPS: Order["status"][] = ["received", "preparing", "on_the_way", "done"];

/** O gato acompanha o preparo: se assusta com o pedido novo, vigia a cozinha e dorme quando chega. */
const POSE: Partial<Record<Order["status"], Pose>> = { received: "alerta", preparing: "espia", on_the_way: "espreita", done: "dorme" };

function Tracking() {
  const { id } = useParams<{ id: string }>();
  const order = useQuery(api.orders.get, { id });
  const payOnline = usePayOnline();
  const [error, setError] = useState<string | null>(null);
  if (order === undefined) return <p className="muted" role="status">Carregando…</p>;
  if (order === null) return <p>Não encontramos este pedido na sua conta. <Link href="/pedidos"><u>Ver meus pedidos</u></Link></p>;
  const current = STEPS.indexOf(order.status);
  return (
    <>
      <div aria-live="polite"><ScreenHead sub={`Pedido ${orderCode(order._id)}`}>{statusLabel(order)}</ScreenHead></div>
      <Cat pose={POSE[order.status] ?? "dorme"} className="track-cat" />
      {current >= 0 && (
        <ol className="panel checks">
          {STEPS.map((status, i) => (
            <li key={status} className="row" aria-current={i === current ? "step" : undefined}>
              <span className={i <= current ? "ck" : "ck todo"}>
                {i <= current && <Check size={17} />}
              </span>
              {statusLabel({ status, mode: order.mode })}
            </li>
          ))}
        </ol>
      )}
      {order.status === "pending_payment" && (
        <div className="notice stack" style={{ justifyItems: "start" }}>
          <p>Assim que o pagamento for confirmado, o pedido entra na cozinha e esta página atualiza sozinha.</p>
          {payOnline && <button className="btn small" onClick={() => payOnline(order._id).catch((err) => setError(errorText(err)))}>Pagar agora</button>}
          {error && <p className="error" role="alert">{error}</p>}
        </div>
      )}
      {current >= 0 && current < 3 && <p className="muted">Pode deixar esta página aberta: ela atualiza sozinha.</p>}
      <div className="panel stack">
        {order.lines.map((l) => <div key={l.itemId} className="row between"><span>{l.quantity}× {l.name}</span><span className="price">{brl(l.price * l.quantity)}</span></div>)}
        {order.deliveryFee > 0 && <div className="row between"><span>Entrega</span><span className="price">{brl(order.deliveryFee)}</span></div>}
        <div className="row between"><strong>Total</strong><strong className="price">{brl(order.total)}</strong></div>
        <p className="muted small">{order.paid ? "Pago online" : order.payOnDelivery ? `Pagar com ${order.payOnDelivery.toLowerCase()}` : ""}{order.address ? ` · ${order.address}` : ""}</p>
      </div>
    </>
  );
}

export default function OrderPage() {
  return (
    <div className="wrap page narrow stack">
      <SignInGate reason="Entre na sua conta para acompanhar o pedido."><Tracking /></SignInGate>
    </div>
  );
}
