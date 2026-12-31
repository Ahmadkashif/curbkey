// A made-up home, hour by hour. Used for the sample town and for the picture on the website. No real home is in here.
import type { Read } from "./check.ts";

/** The same seed always gives the same numbers. */
export function dice(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** Water that runs on top of what people use. Hours count from the first hour. */
export type Extra = { from: number; to: number; flow: number; /** Only between these hours of the day. */ only?: [number, number] };
export type Home = { seed: number; hours: number; /** Hour of the day at the start. */ starts?: number; people?: number; step?: number; begin?: number; extras?: Extra[]; /** Stretches in which nobody uses water. */ off?: [number, number][] };

/** Gallons used in each hour. */
export function homeUse({ seed, hours, starts = 0, people = 2, extras = [], off = [] }: Home): number[] {
  const roll = dice(seed), out: number[] = [];
  for (let h = 0; h < hours; h++) {
    const at = (h + starts) % 24, chance = at < 5 ? 0.05 : at < 6 ? 0.3 : at < 9 ? 0.85 : at < 16 ? 0.45 : at < 22 ? 0.8 : 0.35, much = at < 6 ? 1.6 : at < 9 ? 11 : at < 16 ? 5 : at < 22 ? 10 : 3;
    const a = roll(), b = roll(); let use = a < 1 - (1 - chance) ** (people / 2) ? (0.6 + 1.2 * b) * much * (0.6 + people * 0.2) : 0;
    if (off.some(([x, y]) => h >= x && h < y)) use = 0;
    for (const e of extras) if (h >= e.from && h < e.to && (!e.only || (at >= e.only[0] && at < e.only[1]))) use += e.flow;
    out.push(use);
  }
  return out;
}
/** What the register shows at the end of each hour. `start` is the first moment, in minutes. */
export function homeReads(h: Home, start: number): Read[] {
  const step = h.step ?? 1; let v = h.begin ?? 100_000; const show = () => Math.floor(v / step + 1e-9) * step;
  return [{ t: start, v: show() }, ...homeUse(h).map((u, i) => { v += u; return { t: start + (i + 1) * 60, v: show() }; })];
}
