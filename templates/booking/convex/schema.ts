import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { assistantTables } from "./assistantTables";
import { catalogTable } from "./catalogTable";

export const scheduleFields = {
  /** Domingo (0) a sábado (6). Horários em minutos desde a meia-noite. */
  week: v.array(v.object({ open: v.boolean(), start: v.number(), end: v.number() })),
  /** Pausa diária (almoço). Início igual ao fim = sem pausa. */
  breakStart: v.number(),
  breakEnd: v.number(),
  /** De quantos em quantos minutos um horário pode começar. */
  step: v.number(),
  /** Antecedência mínima para agendar, em minutos. */
  notice: v.number(),
  /** Dias fechados (feriados, férias), em AAAA-MM-DD. */
  closedDates: v.array(v.string()),
  /** Fuso do negócio em minutos. Brasília = -180. */
  utcOffset: v.number(),
};

export default defineSchema({
  ...assistantTables,
  items: catalogTable,
  bookings: defineTable({
    clerkId: v.string(),
    customerName: v.string(),
    phone: v.string(),
    note: v.optional(v.string()),
    itemId: v.id("items"),
    serviceName: v.string(),
    price: v.number(),
    /** AAAA-MM-DD no fuso do negócio. */
    date: v.string(),
    /** Minutos desde a meia-noite. */
    start: v.number(),
    end: v.number(),
    status: v.union(v.literal("pending_payment"), v.literal("confirmed"), v.literal("done"), v.literal("no_show"), v.literal("cancelled")),
    /** Enquanto aguarda pagamento, o horário fica reservado até este instante. */
    holdUntil: v.optional(v.number()),
    paid: v.boolean(),
    /** Página de pagamento em uso, ou a que foi paga. */
    stripeSessionId: v.optional(v.string()),
    /** Páginas do Stripe que já foram pagas: o mesmo aviso repetido não conta duas vezes. */
    paidSessions: v.optional(v.array(v.string())),
    /** Pago depois que o horário já tinha sido perdido ou cancelado: precisa de reembolso. */
    needsRefund: v.optional(v.boolean()),
  })
    .index("by_date", ["date", "status", "start"])
    .index("by_hold", ["date", "status", "holdUntil"])
    .index("by_refund", ["needsRefund", "date"])
    .index("by_customer_status", ["clerkId", "status", "date"])
    .index("by_customer", ["clerkId", "date"]),
  schedule: defineTable(scheduleFields),
});
