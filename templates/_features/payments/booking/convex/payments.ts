import { ConvexError, v } from "convex/values";
import { internalMutation, QueryCtx } from "./_generated/server";
import { Doc } from "./_generated/dataModel";
import { bookingsOn } from "./bookings";
import { readSchedule } from "./schedule";
import { isActive, localNow } from "./slots";

/** O horário desta reserva foi ocupado por outra pessoa? */
const taken = async (ctx: QueryCtx, booking: Doc<"bookings">) => {
  const now = Date.now();
  return (await bookingsOn(ctx, booking.date)).some((b) => b._id !== booking._id && isActive(b, now) && b.start < booking.end && booking.start < b.end);
};

/** A hora marcada já passou? */
const past = async (ctx: QueryCtx, booking: Doc<"bookings">) => {
  const now = localNow(Date.now(), (await readSchedule(ctx)).utcOffset);
  return booking.date < now.date || (booking.date === now.date && booking.start <= now.minute);
};

/** Sem pagar, ninguém segura um horário por mais do que isto. */
const MAX_HOLD_MS = 2 * 60 * 60 * 1000;

/** Confere a reserva e segura o horário enquanto durar a página de pagamento. */
export const prepare = internalMutation({
  args: { id: v.string(), clerkId: v.string() },
  handler: async (ctx, { id, clerkId }) => {
    const bookingId = ctx.db.normalizeId("bookings", id);
    const booking = bookingId && (await ctx.db.get(bookingId));
    if (!booking || booking.clerkId !== clerkId) throw new ConvexError("Reserva não encontrada.");
    if (booking.status !== "pending_payment") throw new ConvexError("Esta reserva não está aguardando pagamento.");
    if (await past(ctx, booking)) throw new ConvexError("Este horário já passou. Marque outro.");
    if (Date.now() - booking._creationTime > MAX_HOLD_MS) throw new ConvexError("O prazo para pagar acabou. Marque o horário de novo.");
    if (!isActive(booking, Date.now()) && (await taken(ctx, booking))) throw new ConvexError("O prazo acabou e o horário foi ocupado. Escolha outro.");
    await ctx.db.patch(booking._id, { holdUntil: Date.now() + 35 * 60 * 1000 });
    return { lines: [{ name: booking.serviceName, price: booking.price, quantity: 1 }], returnPath: "/reservas", sessionId: booking.stripeSessionId };
  },
});

export const attach = internalMutation({
  args: { id: v.string(), sessionId: v.string() },
  handler: async (ctx, { id, sessionId }) => {
    const bookingId = ctx.db.normalizeId("bookings", id);
    const booking = bookingId && (await ctx.db.get(bookingId));
    if (booking && !booking.paid) await ctx.db.patch(booking._id, { stripeSessionId: sessionId });
  },
});

/** Confirmado pelo webhook. Se o horário se perdeu antes do pagamento, avisa o painel para reembolsar. */
export const markPaid = internalMutation({
  args: { id: v.string(), sessionId: v.string() },
  handler: async (ctx, { id, sessionId }) => {
    const bookingId = ctx.db.normalizeId("bookings", id);
    const booking = bookingId && (await ctx.db.get(bookingId));
    const paidSessions = booking?.paidSessions ?? [];
    if (!booking || paidSessions.includes(sessionId)) return;
    await ctx.db.patch(booking._id, { paidSessions: [...paidSessions, sessionId] });
    if (paidSessions.length > 0) {
      await ctx.db.patch(booking._id, { needsRefund: true });
      return;
    }
    if (booking.status !== "pending_payment" || (await past(ctx, booking)) || (await taken(ctx, booking))) {
      await ctx.db.patch(booking._id, { paid: true, stripeSessionId: sessionId, needsRefund: true, status: "cancelled" });
      return;
    }
    await ctx.db.patch(booking._id, { paid: true, stripeSessionId: sessionId, status: "confirmed", holdUntil: undefined });
  },
});
