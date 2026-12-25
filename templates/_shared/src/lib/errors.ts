import { ConvexError } from "convex/values";

/** Mensagem para o cliente. Erros de regra vêm como ConvexError; o resto não expõe detalhes internos. */
export const errorText = (err: unknown): string =>
  err instanceof ConvexError && typeof err.data === "string" ? err.data : "Algo deu errado. Tente de novo.";
