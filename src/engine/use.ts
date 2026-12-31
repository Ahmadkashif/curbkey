// Is a home using far more than it normally does? This says nothing about why.
import { DAY, type Read, type Span } from "./check.ts";

export type High = {
  /** Gallons a day now, and what is normal for this home. */ now: number; usual: number; times: number;
  /** What normal was worked out from. */ from: "days" | "year" | "average"; start: number; end: number; extra: number;
};
export type HighRule = { times: number; /** At least this many gallons a day more. */ day: number; /** For monthly readings: at least this many gallons more in the period. */ period: number };
export const HIGH: HighRule = { times: 2, day: 100, period: 2000 };
const middle = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor((xs.length - 1) / 2)] ?? 0;

/** Gallons in [from, to), sharing out a span that crosses an edge. Null when more than a tenth of it is not known. */
export function between(ss: Span[], from: number, to: number): number | null {
  let use = 0, known = 0;
  for (const s of ss) { if (s.to <= from || s.from >= to || s.use === null) continue; const part = Math.min(s.to, to) - Math.max(s.from, from); known += part; use += s.use * (part / (s.to - s.from)); }
  return known >= (to - from) * 0.9 ? use : null;
}
/** The last 7 days against the middle day of the 8 weeks before. Needs 14 known days to compare with. */
export function highByDay(ss: Span[], rule: HighRule = HIGH): High | null {
  const end = ss.at(-1)?.to; if (end === undefined) return null; const start = end - 7 * DAY, sum = between(ss, start, end); if (sum === null) return null;
  const days: number[] = []; for (let k = 1; k <= 56; k++) { const d = between(ss, start - k * DAY, start - (k - 1) * DAY); if (d !== null) days.push(d); }
  if (days.length < 14) return null; const usual = days.reduce((n, d) => n + d, 0) / days.length, now = sum / 7;
  // A home that hardly used any water has no "normal" to hold against it.
  if (middle(days) < 10) return null;
  return now >= rule.times * usual && now - usual >= rule.day ? { now, usual, times: now / usual, from: "days", start, end, extra: sum - usual * 7 } : null;
}
export type Period = { from: number; to: number; use: number };
/** For meters read once a month: what ran between one reading and the next. */
export const periods = (ss: Span[]): Period[] => ss.filter((s): s is Span & { use: number } => s.use !== null && s.to - s.from >= 20 * DAY && s.to - s.from <= 100 * DAY).map(({ from, to, use }) => ({ from, to, use }));
const daily = (p: Period) => p.use / ((p.to - p.from) / DAY);
/** What is normal for the time of a period: the same time last year, or the average of up to 12 periods before. */
export function usualFor(all: Period[], p: Period, how: "year" | "average" | "best" = "best"): { perDay: number; from: "year" | "average" } | null {
  const before = all.filter((x) => x.to <= p.from + 1), year = before.find((x) => Math.abs(p.to - 365 * DAY - x.to) <= 20 * DAY);
  if (year && how !== "average") return { perDay: daily(year), from: "year" }; if (how === "year") return null;
  const last = before.slice(-12), long = last.reduce((n, x) => n + x.to - x.from, 0) / DAY; return last.length >= 3 ? { perDay: last.reduce((n, x) => n + x.use, 0) / long, from: "average" } : null;
}
export function highByPeriod(ss: Span[], rule: HighRule = HIGH): High | null {
  const all = periods(ss), p = all.at(-1); if (!p || p.to !== ss.at(-1)!.to) return null; const u = usualFor(all, p); if (!u || u.perDay * 30 < 300) return null;
  const now = daily(p), extra = (now - u.perDay) * ((p.to - p.from) / DAY); return now >= rule.times * u.perDay && extra >= rule.period ? { now, usual: u.perDay, times: now / u.perDay, from: u.from, start: p.from, end: p.to, extra } : null;
}
/** Read less than once a day, most of the time. */
export function isFar(reads: Read[]): boolean { if (reads.length < 2) return true; const gaps = reads.slice(1).map((r, i) => r.t - reads[i]!.t); return middle(gaps) > 2 * DAY; }
/** Since when the register has not moved, if it has not moved at its last readings. */
export function notMovedSince(ss: Span[]): number | null { let at: number | null = null; for (let i = ss.length - 1; i >= 0 && ss[i]!.use === 0; i--) at = ss[i]!.from; return at; }
/** The first time after `t` that the register stood still for longer than `limit` hours: the water had stopped by then. */
export function stoppedAfter(ss: Span[], t: number, limit: number): number | null {
  let at: number | null = null; for (const s of ss) { if (s.to <= t) continue; if (s.use === 0) { at ??= s.from; if (s.to - at > limit * 60) return at; } else at = null; } return null;
}
