"use node";
import Stripe from "stripe";
import { action, internalAction } from "./_generated/server";
import { internal } from "./_generated/api";
import { ConvexError, v } from "convex/values";
import { LIVE } from "./subscriptions";
import { SITE } from "../src/lib/site";
import { PLAN } from "../src/lib/plan";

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
const siteUrl = () => env("SITE_URL").replace(/\/$/, "");

/** Abre o checkout de assinatura mensal e devolve a URL do Stripe. */
export const createSubscriptionCheckout = action({
  args: {},
  handler: async (ctx): Promise<string> => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new ConvexError("Faça login para assinar.");
    const clerkId = identity.subject;
    let customer = await ctx.runQuery(internal.subscriptions.customerFor, { clerkId });
    if (!customer) {
      // A chave de idempotência faz dois cliques simultâneos receberem o mesmo cliente.
      customer = (await stripe().customers.create({ email: identity.email, metadata: { clerkId } }, { idempotencyKey: `cliente-${clerkId}` })).id;
      await ctx.runMutation(internal.subscriptions.saveCustomer, { clerkId, customerId: customer });
    }
    // Pergunta ao Stripe, não ao banco: o webhook de uma compra recente pode ainda não ter chegado.
    const subscriptions = await stripe().subscriptions.list({ customer, status: "all", limit: 20 });
    if (subscriptions.data.some((s) => LIVE.has(s.status))) {
      // Quem já assina (mesmo com o cartão recusado) vai ao portal, para não ser cobrado duas vezes.
      return (await stripe().billingPortal.sessions.create({ customer, return_url: `${siteUrl()}/premium` })).url;
    }
    const open = await stripe().checkout.sessions.list({ customer, status: "open", limit: 20 });
    await Promise.allSettled(open.data.map((s) => stripe().checkout.sessions.expire(s.id)));

    const session = await stripe().checkout.sessions.create({
      mode: "subscription",
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "brl",
            unit_amount: PLAN.priceCents,
            recurring: { interval: "month" },
            product_data: { name: `${SITE.name} - ${PLAN.name}` },
          },
        },
      ],
      client_reference_id: clerkId,
      customer,
      subscription_data: { metadata: { clerkId } },
      success_url: `${siteUrl()}/premium?status=sucesso`,
      cancel_url: `${siteUrl()}/premium`,
    });
    if (!session.url) throw new Error("O Stripe não retornou a URL de pagamento.");
    return session.url;
  },
});

/** Portal do Stripe para o assinante trocar cartão ou cancelar. */
export const createBillingPortal = action({
  args: {},
  handler: async (ctx): Promise<string> => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new ConvexError("Faça login.");
    const customer = await ctx.runQuery(internal.subscriptions.customerFor, { clerkId: identity.subject });
    if (!customer) throw new ConvexError("Nenhuma assinatura encontrada.");
    const portal = await stripe().billingPortal.sessions.create({ customer, return_url: `${siteUrl()}/premium` });
    return portal.url;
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

    const fetchedAt = Date.now();
    let subscription: Stripe.Subscription | null = null;
    if (event.type === "checkout.session.completed") {
      const session = event.data.object as Stripe.Checkout.Session;
      if (session.mode === "subscription" && typeof session.subscription === "string") {
        subscription = await stripe().subscriptions.retrieve(session.subscription);
      }
    } else if (event.type === "customer.subscription.updated" || event.type === "customer.subscription.deleted") {
      // O Stripe não garante a ordem dos eventos: vale o estado atual, não o que veio no evento.
      subscription = await stripe().subscriptions.retrieve((event.data.object as Stripe.Subscription).id);
    }

    const clerkId = subscription?.metadata?.clerkId;
    if (subscription && clerkId) {
      await ctx.runMutation(internal.subscriptions.upsertFromStripe, {
        clerkId,
        stripeCustomerId: typeof subscription.customer === "string" ? subscription.customer : subscription.customer.id,
        stripeSubscriptionId: subscription.id,
        status: subscription.status,
        fetchedAt,
      });
    }
    return { ok: true };
  },
});
