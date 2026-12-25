import { mutation } from "./_generated/server";
import { v } from "convex/values";
import { requireAdmin } from "./authz";

const MAX_BYTES = 5 * 1024 * 1024;

/** Passo 1: o painel admin pede um endereço temporário e envia o arquivo direto para o Convex. */
export const generateUploadUrl = mutation({
  args: {},
  returns: v.string(),
  handler: async (ctx) => {
    await requireAdmin(ctx);
    return await ctx.storage.generateUploadUrl();
  },
});

/** Passo 2: confere o arquivo recebido e devolve a URL pública da imagem. */
export const publishImage = mutation({
  args: { storageId: v.id("_storage") },
  returns: v.object({ url: v.union(v.string(), v.null()), error: v.optional(v.string()) }),
  handler: async (ctx, { storageId }) => {
    await requireAdmin(ctx);
    const file = await ctx.db.system.get(storageId);
    if (!file) return { url: null, error: "Arquivo não encontrado." };
    // SVG fica de fora: pode carregar scripts.
    const allowed = ["image/png", "image/jpeg", "image/webp", "image/avif", "image/gif"];
    const error = !allowed.includes(file.contentType ?? "")
      ? "Envie uma imagem PNG, JPG, WebP, AVIF ou GIF."
      : file.size > MAX_BYTES
        ? "A imagem precisa ter até 5 MB."
        : undefined;
    if (error) {
      // Devolve o erro em vez de lançar: lançar desfaria a exclusão do arquivo.
      await ctx.storage.delete(storageId);
      return { url: null, error };
    }
    return { url: await ctx.storage.getUrl(storageId) };
  },
});
