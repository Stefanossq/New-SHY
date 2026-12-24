import { query, mutation, internalMutation, internalQuery, MutationCtx } from "./_generated/server";
import { ConvexError, v } from "convex/values";
import { Doc, Id } from "./_generated/dataModel";
import { requireAdmin } from "./authz";
import { currentUser, getOrCreateUser } from "./users";
import { internal } from "./_generated/api";
import { SITE } from "../src/lib/site";

/** Pedidos com pagamento na entrega reservam estoque: limita quantos uma conta abre por dia. */
const MAX_PLACED_PER_DAY = 5;
const DAY = 24 * 60 * 60 * 1000;
/** Tempo para o cliente chegar ao Stripe antes de o estoque ser devolvido. */
const NO_SESSION_MS = 10 * 60 * 1000;

const shippingAddress = v.object({
  fullName: v.string(),
  address: v.string(),
  city: v.string(),
  postalCode: v.string(),
});

/** Devolve ao estoque os itens de um pedido cancelado. */
async function restoreStock(ctx: MutationCtx, order: Doc<"sales">) {
  for (const item of order.items) {
    const product = await ctx.db.get(item.productId);
    if (product) await ctx.db.patch(item.productId, { stock: product.stock + item.quantity });
  }
}

async function clearCart(ctx: MutationCtx, userId: Id<"users">) {
  const cart = await ctx.db.query("cart").withIndex("by_userId", (q) => q.eq("userId", userId)).unique();
  if (cart) await ctx.db.patch(cart._id, { items: [] });
}

/**
 * Cria o pedido a partir do carrinho salvo no servidor.
 * Preços e estoque vêm do banco, nunca do navegador. O estoque é reservado na criação.
 * Com pagamentos ativos o pedido nasce "pending_payment" e só vira "paid" pelo webhook do Stripe.
 */
export const createFromCart = mutation({
  args: { shippingAddress },
  handler: async (ctx, { shippingAddress }) => {
    for (const [field, value] of Object.entries(shippingAddress)) {
      if (!value.trim()) throw new ConvexError(`Preencha o campo ${field}.`);
    }
    const user = await getOrCreateUser(ctx);
    const cart = await ctx.db.query("cart").withIndex("by_userId", (q) => q.eq("userId", user._id)).unique();
    if (!cart || cart.items.length === 0) throw new ConvexError("Seu carrinho está vazio.");

    // Um cliente só tem um pagamento em aberto por vez: cancela os anteriores e devolve o estoque.
    const pending = await ctx.db
      .query("sales")
      .withIndex("by_user_status", (q) => q.eq("userId", user._id).eq("status", "pending_payment"))
      .take(20);
    for (const order of pending) {
      if (order.awaitingPayment) continue; // boleto já emitido: pode ser pago a qualquer momento
      await ctx.db.patch(order._id, { status: "cancelled" });
      await restoreStock(ctx, order);
    }

    if (!SITE.features.payments) {
      const recent = await ctx.db
        .query("sales")
        .withIndex("by_user_status", (q) => q.eq("userId", user._id).eq("status", "placed").gt("_creationTime", Date.now() - DAY))
        .take(MAX_PLACED_PER_DAY);
      if (recent.length >= MAX_PLACED_PER_DAY) throw new ConvexError("Você já tem vários pedidos em aberto hoje. Fale com a loja para fazer outro.");
    }

    const items = [];
    let total = 0;
    for (const item of cart.items) {
      const product = await ctx.db.get(item.productId);
      if (!product) throw new ConvexError("Um produto do carrinho não existe mais.");
      if (product.stock < item.quantity) throw new ConvexError(`Estoque insuficiente para "${product.name}".`);
      items.push({ productId: product._id, name: product.name, price: product.price, quantity: item.quantity });
      total += product.price * item.quantity;
    }
    for (const item of items) {
      const product = (await ctx.db.get(item.productId))!;
      await ctx.db.patch(item.productId, { stock: product.stock - item.quantity });
    }

    const status = SITE.features.payments ? "pending_payment" : "placed";
    const orderId = await ctx.db.insert("sales", {
      userId: user._id,
      items,
      total: Math.round(total * 100) / 100,
      status,
      shippingAddress,
    });
    if (status === "placed") await clearCart(ctx, user._id);
    else await ctx.scheduler.runAfter(NO_SESSION_MS, internal.orders.releaseIfAbandoned, { orderId });
    return orderId;
  },
});

/** Pedido do próprio usuário (para a página de confirmação). */
export const getById = query({
  args: { id: v.id("sales") },
  handler: async (ctx, { id }) => {
    const user = await currentUser(ctx);
    const order = await ctx.db.get(id);
    if (!user || !order || order.userId !== user._id) return null;
    return order;
  },
});

export const mine = query({
  args: {},
  handler: async (ctx) => {
    const user = await currentUser(ctx);
    if (!user) return [];
    return await ctx.db
      .query("sales")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .order("desc")
      .take(50);
  },
});

/** Todos os pedidos, só para administradores. */
export const all = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    return await ctx.db.query("sales").order("desc").take(200);
  },
});

/** O dono conclui ou cancela. Cancelar devolve os itens ao estoque. */
export const setStatus = mutation({
  args: { id: v.id("sales"), status: v.union(v.literal("delivered"), v.literal("cancelled")) },
  handler: async (ctx, { id, status }) => {
    await requireAdmin(ctx);
    const order = await ctx.db.get(id);
    if (!order) throw new ConvexError("Pedido não encontrado.");
    if (order.status !== "placed" && order.status !== "paid") throw new ConvexError("Este pedido não pode mais mudar.");
    if (status === "cancelled") await restoreStock(ctx, order);
    await ctx.db.patch(id, { status, needsRefund: (status === "cancelled" && order.status === "paid") || order.needsRefund });
  },
});

/** Pagamentos que o dono precisa devolver, de qualquer data. */
export const refunds = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    return await ctx.db.query("sales").withIndex("by_refund", (q) => q.eq("needsRefund", true)).take(50);
  },
});

/** O dono já devolveu o dinheiro no painel do Stripe. */
export const markRefunded = mutation({
  args: { id: v.id("sales") },
  handler: async (ctx, { id }) => {
    await requireAdmin(ctx);
    await ctx.db.patch(id, { needsRefund: undefined });
  },
});

// ---- Uso interno pelo módulo de pagamentos ----

/** Pedido do cliente e as páginas de pagamento de pedidos cancelados que ainda podem estar abertas no Stripe. */
export const getForPayment = internalQuery({
  args: { orderId: v.id("sales"), clerkId: v.string() },
  handler: async (ctx, { orderId, clerkId }) => {
    const order = await ctx.db.get(orderId);
    const user = order && (await ctx.db.get(order.userId));
    if (!order || user?.clerkId !== clerkId) return null;
    const cancelled = await ctx.db
      .query("sales")
      .withIndex("by_user_status", (q) => q.eq("userId", user._id).eq("status", "cancelled").gt("_creationTime", Date.now() - DAY))
      .order("desc")
      .take(5);
    return { order, staleSessions: cancelled.flatMap((o) => o.stripeSessionId ?? []) };
  },
});

/** Devolve false se o pedido foi cancelado enquanto a página do Stripe era criada. */
export const attachSession = internalMutation({
  args: { orderId: v.id("sales"), sessionId: v.string() },
  handler: async (ctx, { orderId, sessionId }) => {
    const order = await ctx.db.get(orderId);
    if (order?.status !== "pending_payment") return false;
    await ctx.db.patch(orderId, { stripeSessionId: sessionId });
    return true;
  },
});

/** Boleto ou Pix emitido: a compra está feita, falta o dinheiro cair. */
export const markAwaiting = internalMutation({
  args: { orderId: v.id("sales"), sessionId: v.string() },
  handler: async (ctx, { orderId, sessionId }) => {
    const order = await ctx.db.get(orderId);
    if (order?.status !== "pending_payment" || order.stripeSessionId !== sessionId || order.awaitingPayment) return;
    await ctx.db.patch(orderId, { awaitingPayment: true });
    await clearCart(ctx, order.userId);
  },
});

/** Confirmado pelo webhook. Idempotente: o mesmo pagamento repetido não altera nada. */
export const markPaid = internalMutation({
  args: { orderId: v.id("sales"), sessionId: v.string() },
  handler: async (ctx, { orderId, sessionId }) => {
    const order = await ctx.db.get(orderId);
    const paidSessions = order?.paidSessions ?? [];
    if (!order || paidSessions.includes(sessionId)) return;
    await ctx.db.patch(orderId, { paidSessions: [...paidSessions, sessionId] });
    if (paidSessions.length > 0) {
      // Outra página de pagamento do mesmo pedido já tinha sido paga.
      await ctx.db.patch(orderId, { needsRefund: true });
      return;
    }
    if (order.status === "cancelled") {
      // O pagamento chegou depois do cancelamento: só vale se ainda houver estoque para tudo.
      const products = await Promise.all(order.items.map((item) => ctx.db.get(item.productId)));
      if (order.items.some((item, i) => (products[i]?.stock ?? 0) < item.quantity)) {
        await ctx.db.patch(orderId, { needsRefund: true });
        return;
      }
      for (const [i, item] of order.items.entries()) await ctx.db.patch(item.productId, { stock: products[i]!.stock - item.quantity });
    }
    await ctx.db.patch(orderId, { status: "paid", stripeSessionId: sessionId, awaitingPayment: undefined });
    // Com boleto o carrinho já foi esvaziado na emissão; o que houver nele agora é outra compra.
    if (!order.awaitingPayment) await clearCart(ctx, order.userId);
  },
});

async function release(ctx: MutationCtx, order: Doc<"sales">) {
  await ctx.db.patch(order._id, { status: "cancelled" });
  await restoreStock(ctx, order);
}

export const markExpired = internalMutation({
  args: { orderId: v.id("sales"), sessionId: v.string() },
  handler: async (ctx, { orderId, sessionId }) => {
    const order = await ctx.db.get(orderId);
    if (order?.status === "pending_payment" && order.stripeSessionId === sessionId) await release(ctx, order);
  },
});

/** Se o cliente nunca chegou ao Stripe, nenhum webhook vem: devolve o estoque por aqui. */
export const releaseIfAbandoned = internalMutation({
  args: { orderId: v.id("sales") },
  handler: async (ctx, { orderId }) => {
    const order = await ctx.db.get(orderId);
    if (order?.status === "pending_payment" && !order.stripeSessionId) await release(ctx, order);
  },
});
