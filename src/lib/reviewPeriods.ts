import { endOfMonth, startOfMonth, startOfWeek, subDays, subMonths, subWeeks } from "date-fns";

export interface ReviewRange {
  from: Date;
  to: Date;
}

/** Previous full week, Monday → Sunday. */
export function lastWeekRange(now: Date = new Date()): ReviewRange {
  const thisMonday = startOfWeek(now, { weekStartsOn: 1 });
  return { from: subWeeks(thisMonday, 1), to: subDays(thisMonday, 1) };
}

/** Previous full calendar month. */
export function lastMonthRange(now: Date = new Date()): ReviewRange {
  const from = startOfMonth(subMonths(now, 1));
  return { from, to: endOfMonth(from) };
}

/** Current month from the 1st up to today. */
export function thisMonthSoFar(now: Date = new Date()): ReviewRange {
  return { from: startOfMonth(now), to: now };
}
