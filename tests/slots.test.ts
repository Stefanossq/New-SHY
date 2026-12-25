import { describe, expect, it } from 'vitest';
import { DEFAULT_SCHEDULE, addDays, freeSlots, isDate, localNow, type Schedule } from '../templates/booking/convex/slots';

// Quarta-feira, 6 de janeiro de 2027, 08:00 em Brasília.
const NOW = Date.parse('2027-01-06T11:00:00Z');
const WED = '2027-01-06';
const s: Schedule = { ...DEFAULT_SCHEDULE, notice: 0 };

describe('agenda', () => {
  it('oferece só o que cabe no expediente e não invade a pausa', () => {
    const slots = freeSlots(s, WED, 60, [], NOW);
    expect(slots[0]).toBe(9 * 60);
    expect(slots).toContain(11 * 60);
    expect(slots).not.toContain(11 * 60 + 30); // terminaria 12:30, dentro do almoço
    expect(slots.at(-1)).toBe(17 * 60);
  });
  it('tira horários que se sobrepõem a uma reserva, mesmo parcialmente', () => {
    const slots = freeSlots(s, WED, 60, [{ start: 600, end: 645, status: 'confirmed' }], NOW);
    expect(slots).not.toContain(570);
    expect(slots).not.toContain(600);
    expect(slots).not.toContain(630);
    expect(slots).toContain(540); // termina exatamente quando a outra começa
    expect(slots).toContain(660);
  });
  it('cancelado libera; sem pagamento só segura até o prazo', () => {
    const at = (status: string, holdUntil?: number) => freeSlots(s, WED, 60, [{ start: 540, end: 600, status, holdUntil }], NOW).includes(540);
    expect(at('cancelled')).toBe(true);
    expect(at('pending_payment', NOW + 1)).toBe(false);
    expect(at('pending_payment', NOW - 1)).toBe(true);
  });
  it('respeita dia fechado, feriado, passado e limite de antecedência', () => {
    expect(freeSlots(s, addDays(WED, 4), 30, [], NOW)).toEqual([]); // domingo
    expect(freeSlots({ ...s, closedDates: [WED] }, WED, 30, [], NOW)).toEqual([]);
    expect(freeSlots(s, addDays(WED, -1), 30, [], NOW)).toEqual([]);
    expect(freeSlots(s, addDays(WED, 60), 30, [], NOW)).toEqual([]);
    expect(freeSlots(s, 'xx', 30, [], NOW)).toEqual([]);
    expect(freeSlots({ ...s, notice: 180 }, WED, 30, [], NOW)[0]).toBe(11 * 60);
  });
  it('antecedência que atravessa a meia-noite fecha o dia', () => {
    expect(freeSlots({ ...s, notice: 24 * 60 }, WED, 30, [], NOW)).toEqual([]);
    expect(freeSlots({ ...s, notice: 26 * 60 }, addDays(WED, 1), 30, [], NOW)[0]).toBe(10 * 60);
  });
  it('usa o fuso do negócio, não UTC', () => {
    expect(localNow(Date.parse('2027-01-07T01:30:00Z'), -180)).toEqual({ date: WED, minute: 22 * 60 + 30 });
    expect(isDate('2027-02-30')).toBe(false);
  });
});
