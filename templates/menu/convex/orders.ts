import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { requireAdmin, requireUser } from "./authz";
import { readSettings } from "./settings";
import { orderStatus } from "./schema";
import { SITE } from "../src/lib/site";

const MAX_LINES = 40;
const MAX_QUANTITY = 30;

/**
 * Cria o pedido. O navegador manda só ids e quantidades: nomes, preços e taxa vêm do banco.
 * Com pagamento online o pedido nasce "pending_payment" e só entra na cozinha pelo webhook do Stripe.
 */
export const create = mutation({
  args: {
    lines: v.array(v.object({ itemId: v.id("items"), quantity: v.number() })),
    mode: v.union(v.literal("delivery"), v.literal("pickup")),
    customerName: v.string(),
    phone: v.string(),
    address: v.optional(v.string()),
    note: v.optional(v.string()),
    payOnDelivery: v.optional(v.string()),
  },
  returns: v.id("orders"),
  handler: async (ctx, args) => {
    const identity = await requireUser(ctx);
    const settings = await readSettings(ctx);
    if (!settings.open) throw new ConvexError("Não estamos recebendo pedidos agora.");
    if (!args.customerName.trim()) throw new ConvexError("Informe o seu nome.");
    if (args.phone.replace(/\D/g, "").length < 10) throw new ConvexError("Informe um telefone com DDD.");
    if (args.mode === "delivery" && !args.address?.trim()) throw new ConvexError("Informe o endereço de entrega.");
    if (args.lines.length === 0) throw new ConvexError("Sua sacola está vazia.");
    if (args.lines.length > MAX_LINES) throw new ConvexError("Pedido grande demais. Fale com a gente.");

    const lines = [];
    let subtotal = 0;
    for (const { itemId, quantity } of args.lines) {
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) throw new ConvexError("Quantidade inválida.");
      const item = await ctx.db.get(itemId);
      if (!item || !item.available) throw new ConvexError(`${item?.name ?? "Um item"} saiu do cardápio. Remova da sacola para continuar.`);
      lines.push({ itemId, name: item.name, price: item.price, quantity });
      subtotal += item.price * quantity;
    }
    if (subtotal < settings.minimumOrder) {
      throw new ConvexError(`O pedido mínimo é R$ ${settings.minimumOrder.toFixed(2).replace(".", ",")}.`);
    }

    const online = SITE.features.payments && !args.payOnDelivery;
    if (!online && !args.payOnDelivery?.trim()) throw new ConvexError("Escolha a forma de pagamento.");
    const deliveryFee = args.mode === "delivery" ? settings.deliveryFee : 0;
    return await ctx.db.insert("orders", {
      clerkId: identity.subject,
      customerName: args.customerName.trim().slice(0, 80),
      phone: args.phone.trim().slice(0, 30),
      mode: args.mode,
      address: args.mode === "delivery" ? args.address!.trim().slice(0, 240) : undefined,
      note: args.note?.trim().slice(0, 300) || undefined,
      payOnDelivery: online ? undefined : args.payOnDelivery!.trim().slice(0, 40),
      lines,
      deliveryFee,
      total: Math.round((subtotal + deliveryFee) * 100) / 100,
      status: online ? "pending_payment" : "received",
      paid: false,
    });
  },
});

/** Pedido do próprio cliente. A página atualiza sozinha quando a cozinha muda o status. */
export const get = query({
  args: { id: v.string() },
  handler: async (ctx, { id }) => {
    const identity = await ctx.auth.getUserIdentity();
    const orderId = ctx.db.normalizeId("orders", id);
    const order = orderId && (await ctx.db.get(orderId));
    return identity && order && order.clerkId === identity.subject ? order : null;
  },
});

export const mine = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];
    return await ctx.db
      .query("orders")
      .withIndex("by_customer", (q) => q.eq("clerkId", identity.subject))
      .order("desc")
      .take(30);
  },
});

const ACTIVE = ["received", "preparing", "on_the_way"] as const;

/** Fila da cozinha, do mais antigo para o mais novo. */
export const kitchen = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const columns = await Promise.all(ACTIVE.map((status) => ctx.db.query("orders").withIndex("by_status", (q) => q.eq("status", status)).take(100)));
    const done = await ctx.db.query("orders").withIndex("by_status", (q) => q.eq("status", "done")).order("desc").take(10);
    return [...columns.flat(), ...done];
  },
});

export const setStatus = mutation({
  args: { id: v.id("orders"), status: orderStatus },
  handler: async (ctx, { id, status }) => {
    await requireAdmin(ctx);
    const order = await ctx.db.get(id);
    if (!order) throw new ConvexError("Pedido não encontrado.");
    if (order.status === "pending_payment" || status === "pending_payment") throw new ConvexError("O status de pagamento é definido pelo Stripe.");
    await ctx.db.patch(id, { status });
  },
});
