import { ConvexError, v } from "convex/values";
import { mutation, query, QueryCtx } from "./_generated/server";
import { requireAdmin } from "./authz";

const DEFAULTS = { open: true, deliveryFee: 8, minimumOrder: 20, estimate: "40 a 60 min" };

export async function readSettings(ctx: QueryCtx) {
  const row = await ctx.db.query("settings").first();
  return row ? { open: row.open, deliveryFee: row.deliveryFee, minimumOrder: row.minimumOrder, estimate: row.estimate } : DEFAULTS;
}

export const get = query({ args: {}, handler: async (ctx) => await readSettings(ctx) });

export const save = mutation({
  args: { open: v.boolean(), deliveryFee: v.number(), minimumOrder: v.number(), estimate: v.string() },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    for (const n of [args.deliveryFee, args.minimumOrder]) if (!Number.isFinite(n) || n < 0) throw new ConvexError("Use valores a partir de zero.");
    const row = await ctx.db.query("settings").first();
    if (row) await ctx.db.patch(row._id, args);
    else await ctx.db.insert("settings", args);
  },
});
