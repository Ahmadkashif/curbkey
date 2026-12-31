// Turns a town's reading file into readings for each meter.
import type { Read } from "./check.ts";
import { type Clock, moment, twice, wall, ZONES } from "./clock.ts";
import { likelier, type Unit, UNITS } from "./units.ts";

export const FIELDS = { meter: "Meter number", when: "Date and time", time: "Time, if it has its own column", value: "Reading or use" } as const;
export type Field = keyof typeof FIELDS;
export type Columns = Partial<Record<Field, number>>;
/** How the files of this town are written. The town says all of it. We never guess the unit or the clock. */
export type Layout = {
  columns: Columns; unit: Unit;
  /** register: the number on the meter. use: the water used since the reading before. */ kind: "register" | "use";
  /** For use: how many minutes each row covers. */ every: number;
  /** For use: whether the time on a row is the start or the end of what it covers. */ stamp: "end" | "start";
  /** What the meter counts in, in steps of the unit. */ step: number;
  /** How many digits the register shows, if the town knows. */ digits: number | null;
  clock: Clock;
};
export type Bad = { row: number; why: string };
export type Many = { meters: Map<string, Read[]>; rows: number; bad: Bad[]; badCount: number; first: number | null; last: number | null; twice: number };

const WORDS: Record<Field, RegExp[]> = {
  meter: [/^meter\s*(no\.?|number|num|id|#|serial)?$/i, /\b(endpoint|miu|ert|register|serial)\b/i, /meter.*(id|no|num|serial)/i],
  when: [/^(read(ing)?\s*)?(date\s*(and|&|\/)?\s*time|timestamp|datetime)$/i, /read.*(date|time)/i, /^date$/i, /date|timestamp/i],
  time: [/^(read(ing)?\s*)?(time|hour)$/i],
  value: [/^(read(ing)?|register|value|consumption|usage|use|index)$/i, /(reading|consumption|usage|register|volume|gallons|index)/i],
};
export function guessColumns(head: string[]): Columns {
  const out: Columns = {}, taken = new Set<number>();
  for (const f of ["when", "meter", "value", "time"] as Field[]) for (const w of WORDS[f]) { const i = head.findIndex((h, n) => !taken.has(n) && w.test(h.trim().replace(/_/g, " "))); if (i >= 0) { out[f] = i; taken.add(i); break; } }
  return out;
}
const number = (s: string): number | null => { const t = s.trim().replace(/,(?=\d{3}(?:\D|$))/g, ""); return /^-?\d+(\.\d+)?$|^-?\.\d+$/.test(t) ? Number(t) : null; };
export const meterKey = (s: string) => s.trim().replace(/\.0$/, "").toUpperCase();

export function readReads(rows: string[][], l: Layout, now: number, headRow = 0): Many {
  const { meter, when, time, value } = l.columns, out: Many = { meters: new Map(), rows: 0, bad: [], badCount: 0, first: null, last: null, twice: 0 };
  if (meter === undefined || when === undefined || value === undefined) return out;
  const gal = UNITS[l.unit].gal, had = new Map<string, Set<number>>(), no = (row: number, why: string) => { out.badCount++; if (out.bad.length < 200) out.bad.push({ row, why }); };
  for (let i = headRow + 1; i < rows.length; i++) {
    const r = rows[i]!, row = i + 1; if (!r.some((c) => c.trim())) continue; out.rows++;
    const id = meterKey(r[meter] ?? ""); if (!id) { no(row, "There is no meter number."); continue; }
    const text = `${r[when] ?? ""}${time === undefined ? "" : ` ${r[time] ?? ""}`}`.trim(), w = wall(text); if (w === null) { no(row, `We can't read the date "${text.slice(0, 40)}".`); continue; }
    const v = number(r[value] ?? ""); if (v === null) { no(row, (r[value] ?? "").trim() ? `"${(r[value] ?? "").slice(0, 30)}" is not a number.` : "There is no reading."); continue; }
    if (v < 0) { no(row, "The number is below zero."); continue; }
    let t: number | null;
    if (twice(w, l.clock)) { const seen = had.get(id) ?? new Set<number>(); t = moment(w, l.clock, seen.has(w)); if (seen.has(w)) out.twice++; seen.add(w); had.set(id, seen); } else t = moment(w, l.clock);
    if (t === null) { no(row, "This time does not exist, because the clocks went forward. If your files stay on winter time all year, say so above."); continue; }
    if (l.kind === "use" && l.stamp === "start") t += l.every;
    if (t > now + 1440) { no(row, "This date is still to come."); continue; }
    const xs = out.meters.get(id) ?? []; if (!xs.length) out.meters.set(id, xs); xs.push({ t, v: Math.round(v * gal * 1000) / 1000 });
    if (out.first === null || t < out.first) out.first = t; if (out.last === null || t > out.last) out.last = t;
  }
  for (const xs of out.meters.values()) xs.sort((a, b) => a.t - b.t);
  return out;
}
/** Two lists as one, in order. The newer list wins where both have a reading for the same moment. */
export function merge(old: Read[], fresh: Read[]): Read[] {
  const by = new Map(old.map((r) => [r.t, r.v])); for (const r of fresh) by.set(r.t, r.v);
  return [...by].map(([t, v]) => ({ t, v })).sort((a, b) => a.t - b.t);
}
/** What to ask before saving. Null when there is nothing to ask. */
export function oddUnit(many: Many, l: Layout): { perDay: number; better: Unit[] } | null {
  const days: number[] = [];
  for (const xs of many.meters.values()) {
    if (xs.length < 2) continue; const long = (xs.at(-1)!.t - xs[0]!.t + (l.kind === "use" ? l.every : 0)) / 1440; if (long < 0.9) continue;
    const use = l.kind === "use" ? xs.reduce((n, r) => n + r.v, 0) : xs.at(-1)!.v - xs[0]!.v; if (use >= 0) days.push(use / long);
  }
  days.sort((a, b) => a - b); if (days.length < 3) return null; const perDay = days[Math.floor(days.length / 2)]!;
  return perDay >= 40 && perDay <= 500 ? null : { perDay, better: likelier(perDay, l.unit) };
}
/** The step this meter really counts in, in the file's unit. A coarse meter in a file of fine ones ends in zeros every time. */
export function realStep(raw: number[], step: number): number {
  const seen = new Set(raw.map((v) => Math.round((v / step) * 1000) / 1000)); if (seen.size < 5) return step; let k = 1;
  while (k < 1000 && [...seen].every((v) => Math.abs(v / (k * 10) - Math.round(v / (k * 10))) < 1e-6)) k *= 10;
  return step * k;
}
export const isZone = (s: string) => s in ZONES;
