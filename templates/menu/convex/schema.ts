import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { assistantTables } from "./assistantTables";
import { catalogTable } from "./catalogTable";

export const orderStatus = v.union(
  v.literal("pending_payment"), // aguardando o Stripe; a cozinha ainda não vê
  v.literal("received"),
  v.literal("preparing"),
  v.literal("on_the_way"), // saiu para entrega, ou pronto para retirada
  v.literal("done"),
  v.literal("cancelled"),
);

export default defineSchema({
  ...assistantTables,
  items: catalogTable,
  orders: defineTable({
    clerkId: v.string(),
    customerName: v.string(),
    phone: v.string(),
    mode: v.union(v.literal("delivery"), v.literal("pickup")),
    address: v.optional(v.string()),
    note: v.optional(v.string()),
    /** Forma de pagamento na entrega; vazio quando o pagamento é online. */
    payOnDelivery: v.optional(v.string()),
    lines: v.array(v.object({ itemId: v.id("items"), name: v.string(), price: v.number(), quantity: v.number() })),
    deliveryFee: v.number(),
    total: v.number(),
    status: orderStatus,
    paid: v.boolean(),
    /** Página de pagamento em uso, ou a que foi paga. */
    stripeSessionId: v.optional(v.string()),
    /** Páginas do Stripe que já foram pagas: o mesmo aviso repetido não conta duas vezes. */
    paidSessions: v.optional(v.array(v.string())),
    /** Pago em dobro ou tarde demais: devolver no painel do Stripe. */
    needsRefund: v.optional(v.boolean()),
  })
    .index("by_customer", ["clerkId"])
    .index("by_status", ["status"])
    .index("by_refund", ["needsRefund"]),
  settings: defineTable({
    open: v.boolean(),
    deliveryFee: v.number(),
    minimumOrder: v.number(),
    estimate: v.string(),
  }),
});
