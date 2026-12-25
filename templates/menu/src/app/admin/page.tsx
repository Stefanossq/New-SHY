"use client";
import { FormEvent, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { AdminGate, Tabs } from "@/components/AdminGate";
import CatAlert from "@/components/CatAlert";
import CatalogAdmin from "@/components/CatalogAdmin";
import { Empty } from "@/components/Traco";
import { brl, errorText } from "@/lib/format";
import { Order, orderCode } from "@/lib/order";

const COLUMNS: { status: Order["status"]; title: string; next?: Order["status"]; action?: string }[] = [
  { status: "received", title: "Novos", next: "preparing", action: "Começar a preparar" },
  { status: "preparing", title: "Em preparo", next: "on_the_way" },
  { status: "on_the_way", title: "Pronto ou a caminho", next: "done", action: "Concluir" },
  { status: "done", title: "Últimos concluídos" },
];

function Ticket({ order, next, action, onMove }: { order: Order; next?: Order["status"]; action?: string; onMove: (o: Order, s: Order["status"]) => void }) {
  return (
    <article className="ticket">
      <div className="row between">
        <strong>{orderCode(order._id)}</strong>
        <span className="small muted">{new Date(order._creationTime).toLocaleTimeString("pt-BR", { timeStyle: "short" })}</span>
      </div>
      <ul style={{ listStyle: "none" }}>{order.lines.map((l) => <li key={l.itemId}><strong>{l.quantity}×</strong> {l.name}</li>)}</ul>
      {order.note && <p className="notice small">{order.note}</p>}
      <p className="small muted">
        {order.customerName} · {order.phone}<br />
        {order.mode === "delivery" ? order.address : "Retira no local"}<br />
        {brl(order.total)} · {order.paid ? "pago online" : `cobrar: ${order.payOnDelivery ?? "a confirmar"}`}
      </p>
      {next && (
        <div className="row">
          <button className="btn small" onClick={() => onMove(order, next)}>{next === "on_the_way" ? (order.mode === "delivery" ? "Saiu para entrega" : "Pronto para retirar") : action}</button>
          <button className="btn ghost small" onClick={() => confirm(order.paid ? "Cancelar? Você precisará devolver o valor no painel do Stripe." : "Cancelar este pedido?") && onMove(order, "cancelled")}>Cancelar</button>
        </div>
      )}
    </article>
  );
}

function Kitchen() {
  const orders = useQuery(api.orders.kitchen);
  const setStatus = useMutation(api.orders.setStatus);
  const refunds = useQuery(api.orders.refunds);
  const markRefunded = useMutation(api.orders.markRefunded);
  const [error, setError] = useState<string | null>(null);
  if (orders === undefined) return <p className="muted" role="status">Carregando…</p>;
  const move = (o: Order, status: Order["status"]) => setStatus({ id: o._id, status }).then(() => setError(null), (err) => setError(errorText(err)));
  return (
    <>
      {error && <p className="error" role="alert">{error}</p>}
      {refunds?.map((o) => (
        <div key={o._id} className="notice row between">
          <span>Devolva {brl(o.total)} a {o.customerName} ({orderCode(o._id)}) no painel do Stripe.</span>
          <button className="btn ghost small" onClick={() => markRefunded({ id: o._id })}>Já devolvi</button>
        </div>
      ))}
      <div className="board">
        {COLUMNS.map((c) => {
          const list = orders.filter((o) => o.status === c.status);
          return (
            <section key={c.status}>
              <h2>{c.title}<span className="muted">{list.length}</span></h2>
              {list.map((o) => <Ticket key={o._id} order={o} next={c.next} action={c.action} onMove={move} />)}
              {list.length === 0 && <Empty tight>{c.status === "received" ? "Os pedidos aparecem aqui na hora." : "Nada por aqui."}</Empty>}
            </section>
          );
        })}
      </div>
    </>
  );
}

/** Montado em qualquer seção: o aviso não depende de a cozinha estar aberta. */
function NewOrderAlert() {
  const orders = useQuery(api.orders.kitchen);
  return orders ? <CatAlert ids={orders.filter((o) => o.status === "received").map((o) => o._id)} message="Chegou pedido novo!" /> : null;
}

function Settings() {
  const settings = useQuery(api.settings.get);
  const save = useMutation(api.settings.save);
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);
  if (!settings) return <p className="muted" role="status">Carregando…</p>;
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    try {
      await save({
        open: data.get("open") === "on",
        deliveryFee: Number(data.get("deliveryFee")),
        minimumOrder: Number(data.get("minimumOrder")),
        estimate: String(data.get("estimate")),
      });
      setMessage({ error: false, text: "Configurações salvas." });
    } catch (err) {
      setMessage({ error: true, text: errorText(err) });
    }
  };
  return (
    <form onSubmit={submit} className="panel stack narrow">
      <label className="row"><input type="checkbox" name="open" defaultChecked={settings.open} style={{ width: 22, height: 22 }} /> <strong>Recebendo pedidos</strong></label>
      <div className="two">
        <label className="field">Taxa de entrega (R$)<input name="deliveryFee" type="number" min="0" step="0.01" required defaultValue={settings.deliveryFee} /></label>
        <label className="field">Pedido mínimo (R$)<input name="minimumOrder" type="number" min="0" step="0.01" required defaultValue={settings.minimumOrder} /></label>
        <label className="field">Prazo mostrado ao cliente<input name="estimate" required maxLength={40} defaultValue={settings.estimate} /></label>
      </div>
      {message && <p className={message.error ? "error" : "muted"} role="status">{message.text}</p>}
      <button className="btn" style={{ justifySelf: "start" }}>Salvar configurações</button>
    </form>
  );
}

export default function AdminPage() {
  return (
    <AdminGate>
      <div className="wrap page" style={{ maxWidth: 1600 }}>
        <NewOrderAlert />
        <Tabs tabs={[
          { label: "Cozinha", content: <Kitchen /> },
          { label: "Cardápio", content: <CatalogAdmin /> },
          { label: "Configurações", content: <Settings /> },
        ]} />
      </div>
    </AdminGate>
  );
}
