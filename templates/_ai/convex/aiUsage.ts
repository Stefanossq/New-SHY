import { ConvexError, v } from "convex/values";
import { internalMutation } from "./_generated/server";

const HOUR = 60 * 60 * 1000;
/** Protege a cota da sua chave: sem isto, uma única conta poderia gastar tudo. */
const MAX_PER_HOUR = 30;

export const consume = internalMutation({
  args: { clerkId: v.string() },
  handler: async (ctx, { clerkId }) => {
    const now = Date.now();
    const usage = await ctx.db.query("aiUsage").withIndex("by_clerk", (q) => q.eq("clerkId", clerkId)).unique();
    if (!usage) await ctx.db.insert("aiUsage", { clerkId, windowStart: now, count: 1 });
    else if (now - usage.windowStart > HOUR) await ctx.db.patch(usage._id, { windowStart: now, count: 1 });
    else if (usage.count >= MAX_PER_HOUR) throw new ConvexError("Você já usou bastante a IA nesta hora. Tente de novo daqui a pouco.");
    else await ctx.db.patch(usage._id, { count: usage.count + 1 });
  },
});
