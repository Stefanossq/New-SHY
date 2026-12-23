import { useAction } from "convex/react";
import { api } from "@/convex/_generated/api";

/** Leva o cliente ao checkout do Stripe para pagar o pedido ou a reserva. */
export const usePayOnline = (): ((id: string) => Promise<void>) | null => {
  const createCheckout = useAction(api.stripe.createCheckout);
  return async (id) => {
    window.location.assign(await createCheckout({ id }));
  };
};
