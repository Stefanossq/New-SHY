import { query, internalMutation, internalQuery, QueryCtx } from "./_generated/server";
import { v } from "convex/values";

const ACTIVE = new Set(["active", "trialing"]);
/** Assinatura que ainda existe no Stripe, mesmo com o pagamento atrasado: não se vende outra. */
export const LIVE = new Set([...ACTIVE, "past_due", "unpaid", "paused"]);

const subscriptionsOf = (ctx: QueryCtx, clerkId: string) =>
  ctx.db.query("subscriptions").withIndex("by_clerk", (q) => q.eq("clerkId", clerkId)).order("desc").take(20);

export async function isPremium(ctx: QueryCtx, clerkId: string): Promise<boolean> {
  return (await subscriptionsOf(ctx, clerkId)).some((s) => ACTIVE.has(s.status));
}

/** Plano do usuário logado, para a interface. */
export const mine = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;
    const subs = await subscriptionsOf(ctx, identity.subject);
    return { premium: subs.some((s) => ACTIVE.has(s.status)), live: subs.some((s) => LIVE.has(s.status)) };
  },
});

export const customerFor = internalQuery({
  args: { clerkId: v.string() },
  handler: async (ctx, { clerkId }) =>
    (await ctx.db.query("stripeCustomers").withIndex("by_clerk", (q) => q.eq("clerkId", clerkId)).first())?.customerId ?? null,
});

export const saveCustomer = internalMutation({
  args: { clerkId: v.string(), customerId: v.string() },
  handler: async (ctx, args) => {
    const existing = await ctx.db.query("stripeCustomers").withIndex("by_clerk", (q) => q.eq("clerkId", args.clerkId)).first();
    if (!existing) await ctx.db.insert("stripeCustomers", args);
  },
});

/** Grava o estado lido no Stripe em `fetchedAt`. Uma leitura mais antiga nunca substitui a mais nova. */
export const upsertFromStripe = internalMutation({
  args: {
    clerkId: v.string(),
    stripeCustomerId: v.string(),
    stripeSubscriptionId: v.string(),
    status: v.string(),
    fetchedAt: v.number(),
  },
  handler: async (ctx, { fetchedAt, ...args }) => {
    const existing = await ctx.db
      .query("subscriptions")
      .withIndex("by_subscription", (q) => q.eq("stripeSubscriptionId", args.stripeSubscriptionId))
      .unique();
    if (!existing) await ctx.db.insert("subscriptions", { ...args, updatedAt: fetchedAt });
    else if (existing.updatedAt <= fetchedAt) await ctx.db.patch(existing._id, { status: args.status, updatedAt: fetchedAt });
  },
});
