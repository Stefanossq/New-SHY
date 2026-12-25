import { ConvexError } from "convex/values";

// Modelo de texto da Gemini usado pelo app. Troque pela variável GEMINI_MODEL no Convex.
export const geminiModel = () => process.env.GEMINI_MODEL || "gemini-3.8-flash";

export const geminiKey = () => {
  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    console.error("GEMINI_API_KEY não configurada no Convex (npx convex env set GEMINI_API_KEY ...).");
    throw new ConvexError("A IA ainda não está ligada neste site.");
  }
  return key;
};

/** Usados, nesta ordem, quando o modelo principal está sobrecarregado ou demora. */
const FALLBACK_MODELS = ["gemini-3.6-flash", "gemini-3.1-flash-lite"];
const DEADLINE_MS = 45_000;

/**
 * Chama o modelo principal; se ele falhar, ou passar de `hedgeMs` sem responder, o próximo entra em paralelo.
 * Vale a primeira resposta boa, e o cliente nunca espera sem fim.
 */
export const withModels = <T>(call: (model: string) => Promise<T>, hedgeMs = 8_000): Promise<T> => {
  const queue = [...new Set([geminiModel(), ...FALLBACK_MODELS])];
  let running = 0;
  let settled = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  return new Promise<T>((resolve, reject) => {
    const settle = (finish: () => void) => {
      settled = true;
      clearTimeout(timer);
      finish();
    };
    const next = () => {
      clearTimeout(timer);
      const model = queue.shift()!;
      running++;
      timer = queue.length
        ? setTimeout(next, hedgeMs)
        : setTimeout(() => settle(() => reject(new Error("A Gemini não respondeu a tempo."))), DEADLINE_MS);
      call(model).then(
        (value) => settle(() => resolve(value)),
        (err: unknown) => {
          running--;
          if (settled) return;
          if (err instanceof ConvexError) return settle(() => reject(err));
          console.warn(`${model}: ${err instanceof Error ? err.message.slice(0, 200) : err}`);
          if (queue.length) next();
          else if (!running) settle(() => reject(err));
        },
      );
    };
    next();
  });
};
