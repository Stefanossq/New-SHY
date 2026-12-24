"use client";
import Link from "next/link";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Empty, ScreenHead } from "@/components/Traco";
import SignInGate from "@/components/SignInGate";
import { brl } from "@/lib/format";
import { orderCode, statusLabel } from "@/lib/order";

function Orders() {
  const orders = useQuery(api.orders.mine);
  if (orders === undefined) return <p className="muted" role="status">Carregando…</p>;
  if (orders.length === 0) return <Empty action={<Link href="/" className="btn">Ver o cardápio</Link>}>Você ainda não fez pedidos.</Empty>;
  return (
    <ul className="list">
      {orders.map((o) => (
        <li key={o._id}>
          <Link href={`/pedido/${o._id}`} className="panel row between">
            <span>
              <strong>Pedido {orderCode(o._id)}</strong>
              <span className="small muted" style={{ display: "block" }}>{new Date(o._creationTime).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })} · {o.lines.map((l) => l.name).join(", ")}</span>
            </span>
            <span className="row"><span className="badge">{statusLabel(o)}</span><span className="price">{brl(o.total)}</span></span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default function OrdersPage() {
  return (
    <div className="wrap page narrow stack">
      <ScreenHead>Meus pedidos</ScreenHead>
      <SignInGate reason="Entre para ver os seus pedidos."><Orders /></SignInGate>
    </div>
  );
}
