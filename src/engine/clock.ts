// Clock times in a town, and the moments they stand for. A moment is a whole number of minutes since 1970 in UTC.
export const ZONES = { "America/New_York": "Eastern", "America/Chicago": "Central", "America/Denver": "Mountain", "America/Phoenix": "Arizona", "America/Los_Angeles": "Pacific", "America/Anchorage": "Alaska", "Pacific/Honolulu": "Hawaii" } as const;
export type Zone = keyof typeof ZONES;
/** change: the files follow summer and winter time. winter: they stay on winter time all year. */
export type Clock = { zone: Zone; dst: "change" | "winter" };

const makers = new Map<string, Intl.DateTimeFormat>();
function offsetAt(minute: number, zone: string): number {
  let f = makers.get(zone);
  if (!f) { f = new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" }); makers.set(zone, f); }
  const p = Object.fromEntries(f.formatToParts(minute * 60000).map((x) => [x.type, +x.value]));
  return Date.UTC(p.year!, p.month! - 1, p.day!, p.hour!, p.minute!) / 60000 - minute;
}
type Year = { winter: number; /** Moments when summer time starts and ends, if it does. */ from: number; to: number; summer: number };
const years = new Map<string, Year>();
function yearOf(y: number, zone: string): Year {
  const k = `${zone}${y}`, had = years.get(k); if (had) return had;
  const jan = Date.UTC(y, 0, 1) / 60000, dec = Date.UTC(y, 11, 31) / 60000, winter = offsetAt(jan, zone), summer = offsetAt(Date.UTC(y, 6, 1) / 60000, zone);
  const turn = (a: number, b: number, to: number) => { while (b - a > 1) { const m = Math.floor((a + b) / 2); if (offsetAt(m, zone) === to) b = m; else a = m; } return b; };
  const mid = Date.UTC(y, 6, 1) / 60000, out = summer === winter ? { winter, summer, from: Infinity, to: Infinity } : { winter, summer, from: turn(jan, mid, summer), to: turn(mid, dec, winter) };
  years.set(k, out); return out;
}
/** Minutes to add to UTC to get the town's clock. */
export function offset(minute: number, c: Clock): number {
  const y = yearOf(new Date(minute * 60000).getUTCFullYear(), c.zone);
  return c.dst === "change" && minute >= y.from && minute < y.to ? y.summer : y.winter;
}
/** Reads a clock time as minutes, with no zone yet. Takes 2026-11-01 01:00, 11/1/2026 1:00 AM, 20261101 0100 and dates alone. */
export function wall(text: string): number | null {
  const s = text.trim(), t = /(?:^|[T\s])(\d{1,2}):?(\d{2})(?::?(\d{2})(?:\.\d+)?)?\s*([AaPp])?\.?[Mm]?\.?\s*(Z|[+-]\d{2}:?\d{2})?$/;
  let m = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?=$|[T\s])/.exec(s), y = 0, mo = 0, d = 0, rest = "";
  if (m) [y, mo, d] = [+m[1]!, +m[2]!, +m[3]!];
  else if ((m = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4}|\d{2})(?=$|\s)/.exec(s))) [mo, d, y] = [+m[1]!, +m[2]!, +m[3]! < 100 ? 2000 + +m[3]! : +m[3]!];
  else if ((m = /^(\d{4})(\d{2})(\d{2})(?=$|[T\s])/.exec(s))) [y, mo, d] = [+m[1]!, +m[2]!, +m[3]!];
  else if (/^\d{5}(\.\d+)?$/.test(s) && +s > 36500 && +s < 73000) return Math.round((+s - 25569) * 1440); // a date as Excel keeps it
  else return null;
  if (y < 2000 || y > 2099 || mo < 1 || mo > 12 || d < 1 || d > new Date(Date.UTC(y, mo, 0)).getUTCDate()) return null;
  let h = 0, min = 0; rest = s.slice(m[0].length);
  if (rest.trim()) {
    const at = t.exec(rest); if (!at || at.index !== 0 || at[5]) return null; // a time with its own zone would need other rules
    h = +at[1]!; min = +at[2]!; if (min > 59) return null;
    if (at[4]) { if (h < 1 || h > 12) return null; h = (h % 12) + (/p/i.test(at[4]) ? 12 : 0); } else if (h === 24 && min === 0) h = 24; else if (h > 23) return null;
  }
  return Date.UTC(y, mo - 1, d) / 60000 + h * 60 + min;
}
/** The moment for a clock time. When an hour comes twice in autumn, `again` picks the second. Null when the clock skipped that time. */
export function moment(w: number, c: Clock, again = false): number | null {
  const y = yearOf(new Date(w * 60000).getUTCFullYear(), c.zone);
  if (c.dst === "winter" || y.from === Infinity) return w - y.winter;
  const summer = w - y.summer, winter = w - y.winter, okS = summer >= y.from && summer < y.to, okW = winter < y.from || winter >= y.to;
  return okS && okW ? (again ? winter : summer) : okS ? summer : okW ? winter : null;
}
/** Whether this clock time comes twice. */
export const twice = (w: number, c: Clock) => { const a = moment(w, c), b = moment(w, c, true); return a !== null && a !== b; };
/** The town's date and time for a moment: 2026-11-01 and 13:00. */
export function local(minute: number, c: Clock): { day: string; time: string; hour: number } {
  const s = new Date((minute + offset(minute, c)) * 60000).toISOString(); return { day: s.slice(0, 10), time: s.slice(11, 16), hour: +s.slice(11, 13) };
}
