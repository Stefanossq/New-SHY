import { ConvexError, v } from "convex/values";
import { internalMutation } from "./_generated/server";

export const prepare = internalMutation({
  args: { id: v.string(), clerkId: v.string() },
  handler: async (ctx, { id, clerkId }) => {
    const orderId = ctx.db.normalizeId("orders", id);
    const order = orderId && (await ctx.db.get(orderId));
    if (!order || order.clerkId !== clerkId) throw new ConvexError("Pedido não encontrado.");
    if (order.status !== "pending_payment") throw new ConvexError("Este pedido não está aguardando pagamento.");
    const lines = order.lines.map(({ name, price, quantity }) => ({ name, price, quantity }));
    if (order.deliveryFee > 0) lines.push({ name: "Entrega", price: order.deliveryFee, quantity: 1 });
    return { lines, returnPath: `/pedido/${order._id}` };
  },
});

/** Confirmado pelo webhook: o pedido entra na cozinha. Eventos repetidos não mudam nada. */
export const markPaid = internalMutation({
  args: { id: v.string() },
  handler: async (ctx, { id }) => {
    const orderId = ctx.db.normalizeId("orders", id);
    const order = orderId && (await ctx.db.get(orderId));
    if (!order || order.paid) return;
    await ctx.db.patch(order._id, { paid: true, status: "received" });
  },
});
