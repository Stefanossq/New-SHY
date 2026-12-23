import { ConvexError, v } from "convex/values";
import { internalMutation, QueryCtx } from "./_generated/server";
import { Doc } from "./_generated/dataModel";
import { bookingsOn } from "./bookings";
import { isActive } from "./slots";

/** O horário desta reserva foi ocupado por outra pessoa? */
const taken = async (ctx: QueryCtx, booking: Doc<"bookings">) => {
  const now = Date.now();
  return (await bookingsOn(ctx, booking.date)).some((b) => b._id !== booking._id && isActive(b, now) && b.start < booking.end && booking.start < b.end);
};

/** Confere a reserva e segura o horário enquanto durar a página de pagamento. */
export const prepare = internalMutation({
  args: { id: v.string(), clerkId: v.string() },
  handler: async (ctx, { id, clerkId }) => {
    const bookingId = ctx.db.normalizeId("bookings", id);
    const booking = bookingId && (await ctx.db.get(bookingId));
    if (!booking || booking.clerkId !== clerkId) throw new ConvexError("Reserva não encontrada.");
    if (booking.status !== "pending_payment") throw new ConvexError("Esta reserva não está aguardando pagamento.");
    if (!isActive(booking, Date.now()) && (await taken(ctx, booking))) throw new ConvexError("O prazo acabou e o horário foi ocupado. Escolha outro.");
    await ctx.db.patch(booking._id, { holdUntil: Date.now() + 35 * 60 * 1000 });
    return { lines: [{ name: booking.serviceName, price: booking.price, quantity: 1 }], returnPath: "/reservas" };
  },
});

/** Confirmado pelo webhook. Se o horário se perdeu antes do pagamento, avisa o painel para reembolsar. */
export const markPaid = internalMutation({
  args: { id: v.string() },
  handler: async (ctx, { id }) => {
    const bookingId = ctx.db.normalizeId("bookings", id);
    const booking = bookingId && (await ctx.db.get(bookingId));
    if (!booking || booking.paid) return;
    if (booking.status !== "pending_payment" || (await taken(ctx, booking))) {
      await ctx.db.patch(booking._id, { paid: true, needsRefund: true, status: "cancelled" });
      return;
    }
    await ctx.db.patch(booking._id, { paid: true, status: "confirmed", holdUntil: undefined });
  },
});
