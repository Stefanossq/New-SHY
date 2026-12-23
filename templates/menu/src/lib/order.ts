import { Doc } from "@/convex/_generated/dataModel";

export type Order = Doc<"orders">;

export const statusLabel = (order: Pick<Order, "status" | "mode">): string =>
  ({
    pending_payment: "Aguardando pagamento",
    received: "Recebido",
    preparing: "Em preparo",
    on_the_way: order.mode === "delivery" ? "Saiu para entrega" : "Pronto para retirar",
    done: order.mode === "delivery" ? "Entregue" : "Retirado",
    cancelled: "Cancelado",
  })[order.status];

/** Código curto para falar ao telefone ou no balcão. */
export const orderCode = (id: string) => id.slice(-4).toUpperCase();
