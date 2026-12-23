"use client";
import { ShoppingBag } from "lucide-react";
import { useBag } from "@/components/BagContext";

export default function HeaderExtra() {
  const { count, setOpen } = useBag();
  return (
    <button className="btn small" onClick={() => setOpen(true)} aria-label={`Abrir sacola, ${count} ${count === 1 ? "item" : "itens"}`}>
      <ShoppingBag size={18} /> {count}
    </button>
  );
}
