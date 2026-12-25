import { ConvexError, v } from "convex/values";
import { mutation, query, QueryCtx } from "./_generated/server";
import { requireAdmin } from "./authz";
import { scheduleFields } from "./schema";
import { DEFAULT_SCHEDULE, isDate, Schedule } from "./slots";

export async function readSchedule(ctx: QueryCtx): Promise<Schedule> {
  const row = await ctx.db.query("schedule").first();
  if (!row) return DEFAULT_SCHEDULE;
  const { _id, _creationTime, ...schedule } = row;
  return schedule;
}

export const get = query({ args: {}, handler: async (ctx) => await readSchedule(ctx) });

const minute = (n: number) => Number.isInteger(n) && n >= 0 && n <= 24 * 60;

export const save = mutation({
  args: scheduleFields,
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    if (args.week.length !== 7) throw new ConvexError("Informe os sete dias da semana.");
    for (const d of args.week) if (d.open && (!minute(d.start) || !minute(d.end) || d.end <= d.start)) throw new ConvexError("Em cada dia aberto, o fim precisa ser depois do início.");
    if (!minute(args.breakStart) || !minute(args.breakEnd) || args.breakEnd < args.breakStart) throw new ConvexError("A pausa precisa terminar depois de começar.");
    if (!Number.isInteger(args.step) || args.step < 5 || args.step > 240) throw new ConvexError("O intervalo entre horários precisa ficar entre 5 e 240 minutos.");
    if (!Number.isInteger(args.notice) || args.notice < 0) throw new ConvexError("A antecedência não pode ser negativa.");
    if (args.closedDates.length > 200 || !args.closedDates.every(isDate)) throw new ConvexError("Há uma data inválida nos dias fechados.");
    const row = await ctx.db.query("schedule").first();
    if (row) await ctx.db.patch(row._id, args);
    else await ctx.db.insert("schedule", args);
  },
});
