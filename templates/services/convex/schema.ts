import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { assistantTables } from "./assistantTables";
import { catalogTable } from "./catalogTable";

export const leadStage = v.union(v.literal("new"), v.literal("talking"), v.literal("proposal"), v.literal("won"), v.literal("lost"));

export default defineSchema({
  ...assistantTables,
  items: catalogTable,
  leads: defineTable({
    name: v.string(),
    contact: v.string(),
    serviceName: v.optional(v.string()),
    message: v.string(),
    stage: leadStage,
    /** Anotações internas da equipe. */
    notes: v.string(),
    /** Valor da proposta, em reais. */
    value: v.optional(v.number()),
  })
    .index("by_stage", ["stage"])
    .index("by_contact", ["contact"]),
});
