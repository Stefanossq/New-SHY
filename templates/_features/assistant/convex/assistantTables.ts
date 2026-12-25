import { defineTable } from "convex/server";
import { v } from "convex/values";

// Tabelas do atendente com IA.
export const assistantTables = {
  /** Conta as perguntas de cada pessoa na hora corrente, para proteger a cota da IA. */
  assistantUsage: defineTable({ clerkId: v.string(), windowStart: v.number(), count: v.number() }).index("by_clerk", ["clerkId"]),
};
