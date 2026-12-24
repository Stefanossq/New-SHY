"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { PAY_ON_DELIVERY } from "@/convex/payOptions";
import { useBag } from "@/components/BagContext";
import { Quantity } from "@/components/BagSheet";
import { Empty, ScreenHead } from "@/components/Traco";
import SignInGate from "@/components/SignInGate";
import { usePayOnline } from "@/components/payOnline";
import { brl, errorText } from "@/lib/format";

export default function CheckoutPage() {
  const router = useRouter();
  const { lines, loading, subtotal, clear } = useBag();
  const settings = useQuery(api.settings.get);
  const create = useMutation(api.orders.create);
  const payOnline = usePayOnline();
  const [mode, setMode] = useState<"delivery" | "pickup">("delivery");
  const [pay, setPay] = useState(payOnline ? "online" : PAY_ON_DELIVERY[0]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const fee = mode === "delivery" ? (settings?.deliveryFee ?? 0) : 0;

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const value = (name: string) => String(data.get(name) ?? "");
    setBusy(true);
    setError(null);
    try {
      const id = await create({
        lines: lines.map((l) => ({ itemId: l.item._id, quantity: l.quantity })),
        mode,
        customerName: value("name"),
        phone: value("phone"),
        address: mode === "delivery" ? value("address") : undefined,
        note: value("note") || undefined,
        payOnDelivery: pay === "online" ? undefined : pay,
      });
      clear();
      // Se o Stripe não abrir, a página do pedido oferece tentar pagar de novo.
      if (pay === "online" && payOnline) await payOnline(id).catch(() => router.push(`/pedido/${id}`));
      else router.push(`/pedido/${id}`);
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  };

  return (
    <div className="wrap page narrow stack">
      <ScreenHead>Finalizar pedido</ScreenHead>
      {loading ? (
        <p className="muted" role="status">Carregando…</p>
      ) : lines.length === 0 && !busy ? (
        <Empty action={<Link href="/" className="btn">Ver cardápio</Link>}>Sua sacola está vazia.</Empty>
      ) : (
        <SignInGate reason="Entre na sua conta para fazer o pedido e acompanhar o preparo ao vivo.">
          <form onSubmit={submit} className="stack">
            <ul className="panel list">
              {lines.map(({ item, quantity }) => (
                <li key={item._id} className="row between">
                  <span style={{ flex: 1 }}>{item.name}</span>
                  <Quantity id={item._id} name={item.name} value={quantity} />
                  <span className="price">{brl(item.price * quantity)}</span>
                </li>
              ))}
            </ul>
            <div className="row" role="group" aria-label="Como você quer receber">
              <button type="button" className="chip" aria-pressed={mode === "delivery"} onClick={() => setMode("delivery")}>Entrega</button>
              <button type="button" className="chip" aria-pressed={mode === "pickup"} onClick={() => setMode("pickup")}>Retirar no local</button>
            </div>
            <div className="two">
              <label className="field">Seu nome<input name="name" required maxLength={80} autoComplete="name" /></label>
              <label className="field">Telefone com DDD<input name="phone" required type="tel" maxLength={30} autoComplete="tel" /></label>
            </div>
            {mode === "delivery" && <label className="field">Endereço de entrega<input name="address" required maxLength={240} autoComplete="street-address" placeholder="Rua, número, complemento e bairro" /></label>}
            <label className="field">Observações (opcional)<textarea name="note" maxLength={300} placeholder="Ex.: sem cebola, troco para 100" /></label>
            <div className="stack" role="group" aria-label="Forma de pagamento">
              <h2>Pagamento</h2>
              <div className="row">
                {payOnline && <button type="button" className="chip" aria-pressed={pay === "online"} onClick={() => setPay("online")}>Pagar agora</button>}
                {PAY_ON_DELIVERY.map((p) => (
                  <button key={p} type="button" className="chip" aria-pressed={pay === p} onClick={() => setPay(p)}>{p} {mode === "delivery" ? "na entrega" : "na retirada"}</button>
                ))}
              </div>
            </div>
            <div className="panel stack">
              <div className="row between"><span>Subtotal</span><span className="price">{brl(subtotal)}</span></div>
              {mode === "delivery" && <div className="row between"><span>Entrega</span><span className="price">{fee ? brl(fee) : "Grátis"}</span></div>}
              <div className="row between" style={{ fontSize: "1.25rem" }}><strong>Total</strong><strong className="price">{brl(subtotal + fee)}</strong></div>
            </div>
            {error && <p className="error" role="alert">{error}</p>}
            <button className="btn" disabled={busy || !settings?.open}>
              {busy ? "Enviando…" : settings && !settings.open ? "Fechado no momento" : pay === "online" ? "Pagar e pedir" : "Fazer pedido"}
            </button>
          </form>
        </SignInGate>
      )}
    </div>
  );
}
