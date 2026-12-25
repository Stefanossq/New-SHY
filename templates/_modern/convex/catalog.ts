import { ConvexError, v } from "convex/values";
import { internalMutation, mutation, query } from "./_generated/server";
import { requireAdmin } from "./authz";
import { itemFields } from "./catalogTable";
import { SEED_PRODUCTS } from "./seedData";

/** Limite do catálogo: mantém as leituras previsíveis. */
const MAX_ITEMS = 300;

/** Itens à venda, na ordem do painel. */
export const list = query({
  args: {},
  handler: async (ctx) =>
    await ctx.db
      .query("items")
      .withIndex("by_available", (q) => q.eq("available", true))
      .take(MAX_ITEMS),
});

export const listAll = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    return await ctx.db.query("items").withIndex("by_position").take(MAX_ITEMS);
  },
});

const { position: _position, ...editable } = itemFields;

/** Cria (sem id) ou edita um item. */
export const save = mutation({
  args: { id: v.optional(v.id("items")), item: v.object(editable) },
  handler: async (ctx, { id, item }) => {
    await requireAdmin(ctx);
    if (!item.name.trim()) throw new ConvexError("Dê um nome ao item.");
    if (!Number.isFinite(item.price) || item.price <= 0) throw new ConvexError("O preço precisa ser maior que zero.");
    const duration = item.durationMinutes;
    if (duration !== undefined && (!Number.isInteger(duration) || duration < 5 || duration > 480)) throw new ConvexError("A duração precisa ficar entre 5 e 480 minutos.");
    const clean = { ...item, name: item.name.trim(), category: item.category.trim() || "Geral", price: Math.round(item.price * 100) / 100 };
    if (id) {
      if (!(await ctx.db.get(id))) throw new ConvexError("Este item não existe mais.");
      await ctx.db.patch(id, clean);
      return id;
    }
    const last = await ctx.db.query("items").withIndex("by_position").order("desc").take(MAX_ITEMS);
    if (last.length >= MAX_ITEMS) throw new ConvexError(`O catálogo aceita até ${MAX_ITEMS} itens.`);
    return await ctx.db.insert("items", { ...clean, position: (last[0]?.position ?? 0) + 1 });
  },
});

export const setAvailable = mutation({
  args: { id: v.id("items"), available: v.boolean() },
  handler: async (ctx, { id, available }) => {
    await requireAdmin(ctx);
    await ctx.db.patch(id, { available });
  },
});

export const remove = mutation({
  args: { id: v.id("items") },
  handler: async (ctx, { id }) => {
    await requireAdmin(ctx);
    await ctx.db.delete(id);
  },
});

/** Insere o catálogo inicial uma única vez: npx convex run catalog:seed */
export const seed = internalMutation({
  args: {},
  returns: v.string(),
  handler: async (ctx) => {
    if (await ctx.db.query("items").first()) return "O catálogo já tem itens; nada foi inserido.";
    for (const [i, item] of SEED_PRODUCTS.entries()) await ctx.db.insert("items", { ...item, available: true, position: i + 1 });
    return `${SEED_PRODUCTS.length} itens inseridos no catálogo.`;
  },
});
