import { query, mutation } from "./_generated/server";
import { requireAdmin } from "./authz";
import { ConvexError, v } from "convex/values";

// Buscar reviews de um produto
export const getByProduct = query({
  args: { productId: v.id("products") },
  handler: async (ctx, args) => {
    const reviews = await ctx.db
      .query("reviews")
      .withIndex("by_product", (q) => q.eq("productId", args.productId))
      .order("desc")
      .take(50);
    // O ID da conta de quem avaliou não é público.
    return reviews.map(({ userId: _userId, ...review }) => review);
  },
});

// Adicionar review: uma por pessoa em cada produto; avaliar de novo troca a anterior
export const add = mutation({
  args: {
    productId: v.id("products"),
    rating: v.number(),
    comment: v.string(),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new ConvexError("Login necessário para avaliar.");
    if (!Number.isInteger(args.rating) || args.rating < 1 || args.rating > 5) throw new ConvexError("Nota deve ser de 1 a 5.");
    const comment = args.comment.trim().slice(0, 1000);
    if (!comment) throw new ConvexError("Escreva um comentário.");
    if (!(await ctx.db.get(args.productId))) throw new ConvexError("Produto não encontrado.");

    const previous = await ctx.db
      .query("reviews")
      .withIndex("by_product_user", (q) => q.eq("productId", args.productId).eq("userId", identity.subject))
      .first();
    if (previous) {
      await ctx.db.patch(previous._id, { rating: args.rating, comment, createdAt: Date.now() });
      return;
    }
    await ctx.db.insert("reviews", {
      productId: args.productId,
      userId: identity.subject,
      userName: identity.name || "Usuário",
      rating: args.rating,
      comment,
      createdAt: Date.now(),
    });
  },
});

/** Moderação pelo dono da loja. */
export const remove = mutation({
  args: { id: v.id("reviews") },
  handler: async (ctx, { id }) => {
    await requireAdmin(ctx);
    await ctx.db.delete(id);
  },
});
