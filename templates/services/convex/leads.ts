import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { requireAdmin } from "./authz";
import { leadStage } from "./schema";

const HOUR = 60 * 60 * 1000;
const MAX_PER_HOUR = 120;
const MAX_PER_CONTACT = 3;

/** Pedido de orçamento vindo do site, sem login. Limites por contato e por hora seguram robôs. */
export const create = mutation({
  args: { name: v.string(), contact: v.string(), message: v.string(), itemId: v.optional(v.string()), website: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    // Campo invisível para pessoas: se veio preenchido, foi um robô.
    if (args.website) return null;
    const name = args.name.trim().slice(0, 80);
    const contact = args.contact.trim().toLowerCase().slice(0, 120);
    const message = args.message.trim().slice(0, 1500);
    if (!name) throw new ConvexError("Informe o seu nome.");
    if (!/^\S+@\S+\.\S+$/.test(contact) && contact.replace(/\D/g, "").length < 10) throw new ConvexError("Informe um e-mail ou um telefone com DDD.");
    if (message.length < 10) throw new ConvexError("Conte um pouco mais sobre o que você precisa.");

    const since = Date.now() - HOUR;
    const same = await ctx.db.query("leads").withIndex("by_contact", (q) => q.eq("contact", contact).gt("_creationTime", since)).take(MAX_PER_CONTACT);
    if (same.length >= MAX_PER_CONTACT) throw new ConvexError("Já recebemos o seu pedido. Vamos responder em breve.");
    const recent = await ctx.db.query("leads").withIndex("by_creation_time", (q) => q.gt("_creationTime", since)).take(MAX_PER_HOUR);
    if (recent.length >= MAX_PER_HOUR) throw new ConvexError("Muitos pedidos agora. Tente de novo mais tarde.");

    const itemId = args.itemId ? ctx.db.normalizeId("items", args.itemId) : null;
    const item = itemId && (await ctx.db.get(itemId));
    await ctx.db.insert("leads", { name, contact, message, serviceName: item?.name, stage: "new", notes: "" });
    return null;
  },
});

const STAGES = ["new", "talking", "proposal", "won", "lost"] as const;

export const funnel = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const columns = await Promise.all(STAGES.map((stage) => ctx.db.query("leads").withIndex("by_stage", (q) => q.eq("stage", stage)).order("desc").take(stage === "new" ? 200 : 60)));
    return columns.flat();
  },
});

export const update = mutation({
  args: { id: v.id("leads"), stage: v.optional(leadStage), notes: v.optional(v.string()), value: v.optional(v.number()) },
  handler: async (ctx, { id, stage, notes, value }) => {
    await requireAdmin(ctx);
    if (!(await ctx.db.get(id))) throw new ConvexError("Este contato não existe mais.");
    if (value !== undefined && (!Number.isFinite(value) || value < 0)) throw new ConvexError("Valor inválido.");
    await ctx.db.patch(id, { ...(stage ? { stage } : {}), ...(notes !== undefined ? { notes: notes.slice(0, 3000) } : {}), ...(value !== undefined ? { value } : {}) });
  },
});

export const remove = mutation({
  args: { id: v.id("leads") },
  handler: async (ctx, { id }) => {
    await requireAdmin(ctx);
    await ctx.db.delete(id);
  },
});
