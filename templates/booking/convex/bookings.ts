import { ConvexError, v } from "convex/values";
import { mutation, query, QueryCtx } from "./_generated/server";
import { Doc } from "./_generated/dataModel";
import { requireAdmin, requireUser } from "./authz";
import { readSchedule } from "./schedule";
import { freeSlots, isActive, localNow } from "./slots";
import { SITE } from "../src/lib/site";

const HOLD_MS = 35 * 60 * 1000;
const MAX_UPCOMING = 5;

const OCCUPYING = ["confirmed", "done", "no_show"] as const;

/**
 * Reservas que ocupam a agenda do dia. As canceladas e as que venceram sem pagamento ficam de fora
 * já na leitura: se contassem para o limite, esconderiam reservas de verdade.
 */
export const bookingsOn = async (ctx: QueryCtx, date: string): Promise<Doc<"bookings">[]> => {
  const groups = await Promise.all(
    OCCUPYING.map((status) => ctx.db.query("bookings").withIndex("by_date", (q) => q.eq("date", date).eq("status", status)).take(300)),
  );
  const held = await ctx.db.query("bookings").withIndex("by_hold", (q) => q.eq("date", date).eq("status", "pending_payment").gt("holdUntil", Date.now())).take(300);
  return [...groups.flat(), ...held].sort((a, b) => a.start - b.start);
};

/** Horários livres. `now` vem do navegador só para a tela; quem decide é `create`. */
export const available = query({
  args: { itemId: v.string(), date: v.string(), now: v.number() },
  returns: v.array(v.number()),
  handler: async (ctx, { itemId, date, now }) => {
    const id = ctx.db.normalizeId("items", itemId);
    const item = id && (await ctx.db.get(id));
    if (!item?.available || !item.durationMinutes) return [];
    return freeSlots(await readSchedule(ctx), date, item.durationMinutes, await bookingsOn(ctx, date), now);
  },
});

/**
 * Reserva um horário. Leitura da agenda e gravação acontecem na mesma transação do Convex:
 * se duas pessoas confirmarem o mesmo horário ao mesmo tempo, só uma consegue.
 */
export const create = mutation({
  args: { itemId: v.id("items"), date: v.string(), start: v.number(), customerName: v.string(), phone: v.string(), note: v.optional(v.string()) },
  returns: v.id("bookings"),
  handler: async (ctx, args) => {
    const identity = await requireUser(ctx);
    if (!args.customerName.trim()) throw new ConvexError("Informe o seu nome.");
    if (args.phone.replace(/\D/g, "").length < 10) throw new ConvexError("Informe um telefone com DDD.");
    const item = await ctx.db.get(args.itemId);
    if (!item?.available || !item.durationMinutes) throw new ConvexError("Este serviço não está disponível.");
    const now = Date.now();
    const schedule = await readSchedule(ctx);
    const free = freeSlots(schedule, args.date, item.durationMinutes, await bookingsOn(ctx, args.date), now);
    if (!free.includes(args.start)) throw new ConvexError("Este horário acabou de ser ocupado. Escolha outro.");

    // Evita que uma conta bloqueie a agenda inteira.
    const today = localNow(now, schedule.utcOffset).date;
    const upcoming = async (status: "confirmed" | "pending_payment") =>
      await ctx.db.query("bookings").withIndex("by_customer_status", (q) => q.eq("clerkId", identity.subject).eq("status", status).gte("date", today)).take(100);
    const mine = [...(await upcoming("confirmed")), ...(await upcoming("pending_payment"))];
    if (mine.filter((b) => isActive(b, now)).length >= MAX_UPCOMING) {
      throw new ConvexError(`Você já tem ${MAX_UPCOMING} horários marcados. Cancele um para marcar outro.`);
    }

    const online = SITE.features.payments;
    return await ctx.db.insert("bookings", {
      clerkId: identity.subject,
      customerName: args.customerName.trim().slice(0, 80),
      phone: args.phone.trim().slice(0, 30),
      note: args.note?.trim().slice(0, 300) || undefined,
      itemId: item._id,
      serviceName: item.name,
      price: item.price,
      date: args.date,
      start: args.start,
      end: args.start + item.durationMinutes,
      status: online ? "pending_payment" : "confirmed",
      holdUntil: online ? now + HOLD_MS : undefined,
      paid: false,
    });
  },
});

export const mine = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];
    return await ctx.db.query("bookings").withIndex("by_customer", (q) => q.eq("clerkId", identity.subject)).order("desc").take(50);
  },
});

/** Cancelamento pelo próprio cliente, até a hora marcada. */
export const cancel = mutation({
  args: { id: v.id("bookings") },
  handler: async (ctx, { id }) => {
    const identity = await requireUser(ctx);
    const booking = await ctx.db.get(id);
    if (!booking || booking.clerkId !== identity.subject) throw new ConvexError("Horário não encontrado.");
    if (booking.status !== "confirmed" && booking.status !== "pending_payment") throw new ConvexError("Este horário não pode mais ser cancelado.");
    const { utcOffset } = await readSchedule(ctx);
    const now = localNow(Date.now(), utcOffset);
    if (booking.date < now.date || (booking.date === now.date && booking.start <= now.minute)) throw new ConvexError("Este horário já passou.");
    await ctx.db.patch(id, { status: "cancelled", needsRefund: booking.paid || undefined });
  },
});

export const agenda = query({
  args: { date: v.string() },
  handler: async (ctx, { date }) => {
    await requireAdmin(ctx);
    return await bookingsOn(ctx, date);
  },
});

/** Pagamentos que o dono precisa devolver, de qualquer dia. */
export const refunds = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    return await ctx.db.query("bookings").withIndex("by_refund", (q) => q.eq("needsRefund", true)).take(50);
  },
});

export const markRefunded = mutation({
  args: { id: v.id("bookings") },
  handler: async (ctx, { id }) => {
    await requireAdmin(ctx);
    await ctx.db.patch(id, { needsRefund: undefined });
  },
});

export const setStatus = mutation({
  args: { id: v.id("bookings"), status: v.union(v.literal("done"), v.literal("no_show"), v.literal("cancelled")) },
  handler: async (ctx, { id, status }) => {
    await requireAdmin(ctx);
    const booking = await ctx.db.get(id);
    if (!booking) throw new ConvexError("Horário não encontrado.");
    if (booking.status === "cancelled") throw new ConvexError("Este horário já foi cancelado.");
    await ctx.db.patch(id, { status, needsRefund: status === "cancelled" && booking.paid ? true : booking.needsRefund });
  },
});
