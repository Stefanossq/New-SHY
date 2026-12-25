"use client";
import { Plus } from "lucide-react";
import { useBag } from "@/components/BagContext";
import { Quantity } from "@/components/BagSheet";
import { Item } from "@/lib/format";

/** Ação do cartão: põe na sacola; se já está lá, mostra a quantidade. */
export default function ItemAction({ item }: { item: Item }) {
  const { lines, add } = useBag();
  const line = lines.find((l) => l.item._id === item._id);
  if (line) return <Quantity id={item._id} name={item.name} value={line.quantity} />;
  return (
    <button className="btn small" onClick={() => add(item._id)} aria-label={`Adicionar ${item.name}`}>
      <Plus size={16} /> Adicionar
    </button>
  );
}
