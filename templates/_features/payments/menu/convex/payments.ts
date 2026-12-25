import { ConvexError, v } from "convex/values";
import { internalMutation, MutationCtx } from "./_generated/server";
import { readSettings } from "./settings";

const HOUR = 60 * 60 * 1000;

const load = async (ctx: MutationCtx, id: string) => {
  const orderId = ctx.db.normalizeId("orders", id);
  return orderId && (await ctx.db.get(orderId));
};

export const prepare = internalMutation({
  args: { id: v.string(), clerkId: v.string() },
  handler: async (ctx, { id, clerkId }) => {
    const order = await load(ctx, id);
    if (!order || order.clerkId !== clerkId) throw new ConvexError("Pedido não encontrado.");
    if (order.status !== "pending_payment") throw new ConvexError("Este pedido não está aguardando pagamento.");
    // Preços e horário de ontem não valem hoje.
    if (Date.now() - order._creationTime > HOUR) throw new ConvexError("Este pedido venceu. Faça um novo pelo cardápio.");
    if (!(await readSettings(ctx)).open) throw new ConvexError("Não estamos recebendo pedidos agora.");
    const lines = order.lines.map(({ name, price, quantity }) => ({ name, price, quantity }));
    if (order.deliveryFee > 0) lines.push({ name: "Entrega", price: order.deliveryFee, quantity: 1 });
    return { lines, returnPath: `/pedido/${order._id}`, sessionId: order.stripeSessionId };
  },
});

export const attach = internalMutation({
  args: { id: v.string(), sessionId: v.string() },
  handler: async (ctx, { id, sessionId }) => {
    const order = await load(ctx, id);
    if (order && !order.paid) await ctx.db.patch(order._id, { stripeSessionId: sessionId });
  },
});

/** Confirmado pelo webhook: o pedido entra na cozinha. O mesmo pagamento repetido não muda nada. */
export const markPaid = internalMutation({
  args: { id: v.string(), sessionId: v.string() },
  handler: async (ctx, { id, sessionId }) => {
    const order = await load(ctx, id);
    const paidSessions = order?.paidSessions ?? [];
    if (!order || paidSessions.includes(sessionId)) return;
    await ctx.db.patch(order._id, { paidSessions: [...paidSessions, sessionId] });
    if (paidSessions.length > 0) {
      await ctx.db.patch(order._id, { needsRefund: true });
      return;
    }
    // Boleto, por exemplo, pode cair dias depois: ninguém mais espera essa comida.
    const late = Date.now() - order._creationTime > 3 * HOUR;
    await ctx.db.patch(order._id, { paid: true, stripeSessionId: sessionId, ...(late ? { status: "cancelled" as const, needsRefund: true } : { status: "received" as const }) });
  },
});
