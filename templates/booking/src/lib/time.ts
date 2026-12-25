import { Doc } from "@/convex/_generated/dataModel";

export type Booking = Doc<"bookings">;

/** 570 → "09:30" */
export const clock = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
/** "09:30" → 570 */
export const parseClock = (value: string) => {
  const [h, m] = value.split(":").map(Number);
  return h * 60 + (m || 0);
};

/** Datas são do negócio (AAAA-MM-DD), por isso a formatação usa UTC. */
export const dateLabel = (date: string, options: Intl.DateTimeFormatOptions) => new Date(`${date}T00:00:00Z`).toLocaleDateString("pt-BR", { ...options, timeZone: "UTC" });
export const longDate = (date: string) => dateLabel(date, { weekday: "long", day: "numeric", month: "long" });

export const STATUS_LABEL: Record<Booking["status"], string> = {
  pending_payment: "Aguardando pagamento",
  confirmed: "Confirmado",
  done: "Atendido",
  no_show: "Não compareceu",
  cancelled: "Cancelado",
};
