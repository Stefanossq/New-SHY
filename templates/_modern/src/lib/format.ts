import { Doc } from "@/convex/_generated/dataModel";

export type Item = Doc<"items">;

export const brl = (value: number) => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export const duration = (minutes: number) => {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? `${h} h${m ? ` ${m} min` : ""}` : `${m} min`;
};

/** Agrupa por categoria, preservando a ordem do painel. */
export const byCategory = (items: Item[]): [string, Item[]][] => {
  const groups = new Map<string, Item[]>();
  for (const item of items) groups.set(item.category, [...(groups.get(item.category) ?? []), item]);
  return [...groups];
};

export { errorText } from "@/lib/errors";
