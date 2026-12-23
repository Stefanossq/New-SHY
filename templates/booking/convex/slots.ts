/** Regras da agenda. Funções puras: o backend e os testes usam exatamente estas. */

export interface Schedule {
  week: { open: boolean; start: number; end: number }[];
  breakStart: number;
  breakEnd: number;
  step: number;
  notice: number;
  closedDates: string[];
  utcOffset: number;
}

export interface Busy {
  start: number;
  end: number;
  status: string;
  holdUntil?: number;
}

const day = (open: boolean, start = 9 * 60, end = 18 * 60) => ({ open, start, end });

/** Terça a sábado, das 9h às 18h, com pausa de almoço. Editável no painel. */
export const DEFAULT_SCHEDULE: Schedule = {
  week: [day(false), day(false), day(true), day(true), day(true), day(true), day(true)],
  breakStart: 12 * 60,
  breakEnd: 13 * 60,
  step: 30,
  notice: 60,
  closedDates: [],
  utcOffset: -180,
};

/** Quantos dias à frente aceitam agendamento. */
export const HORIZON_DAYS = 30;

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Data e minuto locais do negócio para um instante. */
export const localNow = (now: number, utcOffset: number) => {
  const d = new Date(now + utcOffset * 60_000);
  return { date: d.toISOString().slice(0, 10), minute: d.getUTCHours() * 60 + d.getUTCMinutes() };
};

export const addDays = (date: string, days: number) => new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

export const isDate = (date: string) => DATE.test(date) && !Number.isNaN(Date.parse(`${date}T00:00:00Z`)) && addDays(date, 0) === date;

export const isOpenDay = (s: Schedule, date: string) => s.week[new Date(`${date}T00:00:00Z`).getUTCDay()].open && !s.closedDates.includes(date);

/** Horário ainda ocupado? Reserva sem pagamento só vale até o fim do prazo. */
export const isActive = (b: Busy, now: number) =>
  b.status === "pending_payment" ? (b.holdUntil ?? 0) > now : b.status !== "cancelled";

const overlaps = (aStart: number, aEnd: number, bStart: number, bEnd: number) => aStart < bEnd && bStart < aEnd;

/** Inícios livres, em minutos, para um serviço com esta duração. */
export const freeSlots = (s: Schedule, date: string, durationMinutes: number, bookings: Busy[], now: number): number[] => {
  if (!isDate(date) || !isOpenDay(s, date)) return [];
  const today = localNow(now, s.utcOffset);
  if (date < today.date || date > addDays(today.date, HORIZON_DAYS)) return [];
  // A antecedência pode atravessar a meia-noite.
  const earliest = localNow(now + s.notice * 60_000, s.utcOffset);
  if (date < earliest.date) return [];
  const { start, end } = s.week[new Date(`${date}T00:00:00Z`).getUTCDay()];
  const busy = bookings.filter((b) => isActive(b, now));
  const slots: number[] = [];
  for (let t = start; t + durationMinutes <= end; t += s.step) {
    if (date === earliest.date && t < earliest.minute) continue;
    if (s.breakEnd > s.breakStart && overlaps(t, t + durationMinutes, s.breakStart, s.breakEnd)) continue;
    if (busy.some((b) => overlaps(t, t + durationMinutes, b.start, b.end))) continue;
    slots.push(t);
  }
  return slots;
};
