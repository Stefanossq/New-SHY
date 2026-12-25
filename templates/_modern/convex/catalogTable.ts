import { defineTable } from "convex/server";
import { v } from "convex/values";

export const itemFields = {
  name: v.string(),
  /** Em reais. */
  price: v.number(),
  description: v.string(),
  category: v.string(),
  imageUrl: v.string(),
  /** Duração em minutos (só em apps de agendamento). */
  durationMinutes: v.optional(v.number()),
  /** Campos extras definidos em src/lib/site.ts (SITE.productFields), pela chave do campo. */
  attributes: v.record(v.string(), v.union(v.string(), v.number())),
  /** Itens indisponíveis somem do site, mas continuam no painel. */
  available: v.boolean(),
  position: v.number(),
};

export const catalogTable = defineTable(itemFields).index("by_position", ["position"]).index("by_available", ["available", "position"]);
