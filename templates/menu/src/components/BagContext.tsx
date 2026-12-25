"use client";
import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from "react";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Item } from "@/lib/format";

const KEY = "sacola";

interface Bag {
  loading: boolean;
  lines: { item: Item; quantity: number }[];
  count: number;
  subtotal: number;
  open: boolean;
  setOpen: (open: boolean) => void;
  setQuantity: (id: string, quantity: number) => void;
  add: (id: string) => void;
  clear: () => void;
}

const BagContext = createContext<Bag | null>(null);

export const useBag = () => {
  const bag = useContext(BagContext);
  if (!bag) throw new Error("useBag precisa estar dentro de BagProvider");
  return bag;
};

/** Guarda só ids e quantidades no navegador; nome e preço vêm sempre do cardápio atual. */
export function BagProvider({ children }: { children: ReactNode }) {
  const items = useQuery(api.catalog.list);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? "{}");
      if (saved && typeof saved === "object") setQuantities(saved as Record<string, number>);
    } catch {
      // sacola salva ilegível: começa vazia
    }
    setReady(true);
  }, []);
  useEffect(() => {
    if (ready) localStorage.setItem(KEY, JSON.stringify(quantities));
  }, [quantities, ready]);

  const bag = useMemo<Bag>(() => {
    const lines = (items ?? []).filter((i) => quantities[i._id] > 0).map((item) => ({ item, quantity: quantities[item._id] }));
    const setQuantity = (id: string, quantity: number) =>
      setQuantities((prev) => {
        const { [id]: _removed, ...rest } = prev;
        return quantity > 0 ? { ...prev, [id]: Math.min(quantity, 30) } : rest;
      });
    return {
      loading: !ready || items === undefined,
      lines,
      count: lines.reduce((n, l) => n + l.quantity, 0),
      subtotal: lines.reduce((n, l) => n + l.quantity * l.item.price, 0),
      open,
      setOpen,
      setQuantity,
      add: (id) => setQuantities((prev) => ({ ...prev, [id]: Math.min((prev[id] ?? 0) + 1, 30) })),
      clear: () => setQuantities({}),
    };
  }, [items, quantities, open, ready]);

  return <BagContext.Provider value={bag}>{children}</BagContext.Provider>;
}
