import { defineTable } from "convex/server";
import { v } from "convex/values";

/** Chamadas de IA de cada pessoa na hora corrente. */
export const aiUsageTable = defineTable({ clerkId: v.string(), windowStart: v.number(), count: v.number() }).index("by_clerk", ["clerkId"]);
