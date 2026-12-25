"use node";
import Stripe from "stripe";
import { ConvexError, v } from "convex/values";
import { action, internalAction } from "./_generated/server";
import { internal } from "./_generated/api";

const env = (name: string) => {
  const value = process.env[name];
  if (!value) {
    // O dono do site vê o motivo nos logs; o cliente recebe uma mensagem que faz sentido para ele.
    console.error(`Variável ${name} não configurada no Convex (npx convex env set ${name} ...).`);
    throw new ConvexError("O pagamento online ainda não está ligado neste site.");
  }
  return value;
};

const stripe = () => new Stripe(env("STRIPE_SECRET_KEY"));

/** Abre o checkout do Stripe para algo do próprio usuário. Valores vêm sempre do banco (convex/payments.ts). */
export const createCheckout = action({
  args: { id: v.string() },
  returns: v.string(),
  handler: async (ctx, { id }): Promise<string> => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new ConvexError("Faça login para pagar.");
    const charge = await ctx.runMutation(internal.payments.prepare, { id, clerkId: identity.subject });
    if (charge.sessionId) {
      const current = await stripe().checkout.sessions.retrieve(charge.sessionId);
      if (current.status === "open" && current.url) return current.url;
      if (current.status === "complete") throw new ConvexError("Seu pagamento está sendo confirmado. Aguarde um instante.");
    }
    const siteUrl = env("SITE_URL").replace(/\/$/, "");
    const session = await stripe().checkout.sessions.create({
      mode: "payment",
      line_items: charge.lines.map((line) => ({
        quantity: line.quantity,
        price_data: { currency: "brl", unit_amount: Math.round(line.price * 100), product_data: { name: line.name } },
      })),
      client_reference_id: id,
      metadata: { chargeId: id },
      customer_email: identity.email,
      expires_at: Math.floor(Date.now() / 1000) + 31 * 60,
      success_url: `${siteUrl}${charge.returnPath}`,
      cancel_url: `${siteUrl}${charge.returnPath}`,
    });
    if (!session.url) throw new Error("O Stripe não retornou a URL de pagamento.");
    await ctx.runMutation(internal.payments.attach, { id, sessionId: session.id });
    return session.url;
  },
});

/** Chamado pelo endpoint HTTP /stripe/webhook (convex/http.ts). */
export const handleWebhook = internalAction({
  args: { payload: v.string(), signature: v.string() },
  handler: async (ctx, { payload, signature }): Promise<{ ok: boolean; error?: string }> => {
    let event: Stripe.Event;
    try {
      event = stripe().webhooks.constructEvent(payload, signature, env("STRIPE_WEBHOOK_SECRET"));
    } catch (err) {
      return { ok: false, error: `Assinatura inválida: ${(err as Error).message}` };
    }
    if (!event.type.startsWith("checkout.session.")) return { ok: true };
    const session = event.data.object as Stripe.Checkout.Session;
    const id = session.metadata?.chargeId;
    if (!id) return { ok: true };
    // Pix e boleto ficam "unpaid" no completed e são confirmados em async_payment_succeeded.
    const paid =
      event.type === "checkout.session.async_payment_succeeded" ||
      (event.type === "checkout.session.completed" && session.payment_status === "paid");
    if (paid) await ctx.runMutation(internal.payments.markPaid, { id, sessionId: session.id });
    return { ok: true };
  },
});
