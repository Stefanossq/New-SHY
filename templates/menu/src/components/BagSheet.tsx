"use client";
import Link from "next/link";
import { useEffect } from "react";
import { Minus, Plus, X } from "lucide-react";
import { useBag } from "@/components/BagContext";
import { brl } from "@/lib/format";

export function Quantity({ id, name, value }: { id: string; name: string; value: number }) {
  const { setQuantity } = useBag();
  return (
    <span className="row" style={{ gap: 4, flexWrap: "nowrap" }}>
      <button type="button" className="icon-btn" aria-label={`Tirar um ${name}`} onClick={() => setQuantity(id, value - 1)}><Minus size={16} /></button>
      <span className="price" aria-live="polite" style={{ minWidth: 18, textAlign: "center" }}>{value}</span>
      <button type="button" className="icon-btn" aria-label={`Mais um ${name}`} onClick={() => setQuantity(id, value + 1)}><Plus size={16} /></button>
    </span>
  );
}

export default function BagSheet() {
  const { lines, subtotal, open, setOpen } = useBag();
  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open, setOpen]);
  if (!open) return null;
  return (
    <>
      <div className="scrim" onClick={() => setOpen(false)} />
      <aside className="sheet" role="dialog" aria-modal="true" aria-label="Sacola">
        <header>
          <h2 style={{ fontSize: "1.4rem" }}>Sua sacola</h2>
          <button autoFocus className="icon-btn" aria-label="Fechar sacola" onClick={() => setOpen(false)}><X /></button>
        </header>
        <div className="scroll">
          {lines.length === 0 ? (
            <p className="muted">Ainda não tem nada aqui. Escolha algo do cardápio.</p>
          ) : (
            <ul className="list">
              {lines.map(({ item, quantity }) => (
                <li key={item._id} className="row" style={{ flexWrap: "nowrap" }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {item.imageUrl && <img src={item.imageUrl} alt="" className="thumb" />}
                  <div style={{ flex: 1 }}>
                    <h3>{item.name}</h3>
                    <span className="small muted">{brl(item.price * quantity)}</span>
                  </div>
                  <Quantity id={item._id} name={item.name} value={quantity} />
                </li>
              ))}
            </ul>
          )}
        </div>
        {lines.length > 0 && (
          <footer>
            <span>Subtotal <strong className="price">{brl(subtotal)}</strong></span>
            <Link href="/finalizar" className="btn" onClick={() => setOpen(false)}>Finalizar pedido</Link>
          </footer>
        )}
      </aside>
    </>
  );
}
