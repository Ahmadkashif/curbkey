import { readFileSync, writeFileSync } from "node:fs";
import { check, RULES } from "../src/engine/check.ts";
// How the numbers in the README were made. See bench/README.md for the data, which is not in this repository.
const D = process.argv[2]; if (!D) { console.log("Give the folder that holds h/hh-01.csv and so on."); process.exit(1); }
type R = { t: number; v: number };
const DEV = ["01","02","03","04","05","06"], TEST = ["07","08","09","10","11","12","14","15","16","17"]; const ids = [...DEV, ...TEST];
const day = (s: string) => Date.parse(s) / 60000; const REAL: Record<string, [number, number][]> = { "06": [[day("2021-03-26"), day("2021-04-01")]], "02": [[day("2021-09-01"), day("2021-09-08")]] };
export const load = (i: string): R[] => readFileSync(`${D}/h/hh-${i}.csv`, "utf8").trim().split("\n").map((l) => l.split(",").map(Number)).map(([h, v]) => ({ t: h! * 60, v: v! }));
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
type Rule = (r: R[]) => boolean;
const holes = (r: R[]) => { seed = 7; const a = r[0]!.t; return r.filter((x) => { const h = (x.t - a) / 60 % 168; return !(h >= 90 && h < 102) && rnd() >= 0.05; }); };
const cut = (r: R[], s: number) => r.map((x) => ({ t: x.t, v: Math.floor(x.v / s + 1e-9) * s }));
const leak = (r: R[], t0: number, q: number, pulse = false) => r.map((x) => { const h = Math.max(0, Math.min(x.t - t0, 21 * 1440)) / 60, on = pulse ? Math.floor(h / 16) * 8 + Math.min(8, h % 16) : h; return { t: x.t, v: x.v + q * on }; });
/** Water in every one of the last n hours. */
const every = (n: number): Rule => (r) => { const e = r.length - 1; if (e < n) return false; for (let k = 0; k < n; k++) { const a = r[e - k - 1]!, b = r[e - k]!; if (b.t - a.t !== 60 || b.v - a.v <= 0) return false; } return true; };
/** The bill: on the first of a month, was use a day at least twice that of the month before? Both months need 20 days of readings. */
const bill: Rule = (r) => { const now = new Date(r.at(-1)!.t * 6e4); if (now.getUTCDate() !== 1) return false; const m = (k: number) => Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - k, 1) / 6e4, day = (a: number, b: number) => { const x = r.filter((y) => y.t >= a && y.t <= b); return x.length < 480 ? null : (x.at(-1)!.v - x[0]!.v) / ((x.at(-1)!.t - x[0]!.t) / 1440); }; const a = day(m(1), m(0)), b = day(m(2), m(1)); return a !== null && b !== null && b > 0 && a >= 2 * b; };
const ours = (step: number, set: object): Rule => (r) => check(r, step, { ...RULES, ...set }).verdict === "running";
/** Days (moments) of each warning. */
function warn(r: R[], rule: Rule, from = -Infinity, to = Infinity, stopAtFirst = false) { const out: number[] = []; let days = 0, a = 0, b = 0, last = -Infinity; for (let t = Math.ceil(r[0]!.t / 1440) * 1440 + 480; t <= r.at(-1)!.t + 1440 && t <= to; t += 1440) { while (b < r.length && r[b]!.t <= t) b++; while (r[a]!.t < t - 90 * 1440 && a < b - 1) a++; if (b < 2 || t < from || r[b - 1]!.t < t - 1440) continue; days++; if (t - last < 30 * 1440) continue; if (rule(r.slice(a, b))) { out.push(t); last = t; if (stopAtFirst) break; } } return { out, days }; }

// Leave one home out: pick the settings on 15 homes, score the one left. Repeat for every home.
const homes = ids.map((i) => ({ i, r: load(i) })), FL = [0.5, 1, 2, 5, 10, 30, "pulse"] as const;
type One = { fa: number; days: number; when: string[]; q: Record<string, { n: number; d4: number; d8: number; all: number; lat: number[] }> };
function score(r0: R[], i: string, s: number, gaps: boolean, rule: Rule): One { const src = gaps ? holes(r0) : r0, w = warn(cut(src, s), rule), f = w.out.filter((t) => !(REAL[i] ?? []).some(([a, b]) => t >= a && t <= b)), q: One["q"] = {};
  for (const x of FL) { const c = { n: 0, d4: 0, d8: 0, all: 0, lat: [] as number[] }; for (const p of [0.25, 0.5, 0.75]) { const t0 = Math.floor(r0[Math.floor(r0.length * p)]!.t / 1440) * 1440 + 840; if (r0.filter((y) => y.t > t0 && y.t <= t0 + 7 * 1440).length < 96) continue; c.n++; const y = cut(leak(src, t0, x === "pulse" ? 5 : x, x === "pulse"), s), g = warn(y, rule, t0, t0 + (rule === bill ? 45 : 21) * 1440, true).out[0]; if (g) { const l = (g - t0) / 1440; c.lat.push(l); c.all++; if (l <= 4) c.d4++; if (l <= 8) c.d8++; } } q[x] = c; }
  return { fa: f.length, days: w.days, when: f.map((t) => new Date(t * 6e4).toISOString().slice(0, 10)), q }; }
const grid: { small: number; smallDays: number; days: number }[] = []; for (const small of [1.5, 2, 3]) for (const smallDays of [4, 5, 6, 7]) for (const days of [2, 3]) grid.push({ small, smallDays, days });
grid.sort((a, b) => a.smallDays - b.smallDays || a.days - b.days || a.small - b.small);
const fa = new Map<string, Map<string, { fa: number; days: number }>>(); for (const g of grid) { const m = new Map(); for (const h of homes) { const w = warn(cut(h.r, 1), ours(1, g)); m.set(h.i, { fa: w.out.filter((t) => !(REAL[h.i] ?? []).some(([a, b]) => t >= a && t <= b)).length, days: w.days }); } fa.set(JSON.stringify(g), m); const v = [...m.values()] as { fa: number; days: number }[]; console.log(JSON.stringify(g), "all homes:", v.reduce((n, x) => n + x.fa, 0), "false in", (v.reduce((n, x) => n + x.days, 0) / 365).toFixed(1), "home-years"); }
const pick = (skip: string) => grid.find((g) => { let f = 0, d = 0; for (const [i, x] of fa.get(JSON.stringify(g))!) if (i !== skip) { f += x.fa; d += x.days; } return f / (d / 365) <= 0.1; }) ?? grid.at(-1)!;
const picks = new Map(homes.map((h) => [h.i, pick(h.i)])); console.log("picked", [...picks].map(([i, g]) => `${i}:${g.small}/${g.smallDays}/${g.days}`).join(" "), "on all 16:", JSON.stringify(pick("")));
const out: object[] = []; for (const gaps of [false, true]) for (const s of [1, 10, 100]) for (const name of ["24 hours", "48 hours", "bill", "ours"]) { const all = homes.map((h) => ({ i: h.i, ...score(h.r, h.i, s, gaps, name === "24 hours" ? every(24) : name === "48 hours" ? every(48) : name === "bill" ? bill : ours(s, picks.get(h.i)!)) })), f = all.reduce((n, x) => n + x.fa, 0), y = all.reduce((n, x) => n + x.days, 0) / 365;
  const cells = FL.map((x) => { const c = all.map((a) => a.q[x]!), sum = (k: "n" | "d4" | "d8" | "all") => c.reduce((n, a) => n + a[k], 0), lat = c.flatMap((a) => a.lat).sort((a, b) => a - b); return { q: x, tried: sum("n"), in4: sum("d4"), in8: sum("d8"), ever: sum("all"), mid: lat.length ? lat[Math.floor((lat.length - 1) / 2)] : null }; });
  out.push({ step: s, holes: gaps, rule: name, homes: homes.length, falseAlarms: f, homeYears: +y.toFixed(1), perHomeYear: +(f / y).toFixed(2), homesWithFalse: all.filter((x) => x.fa).length, found: cells }); console.log(`step ${s} holes ${gaps} ${name}: false ${f}/${y.toFixed(1)}y=${(f / y).toFixed(2)} [${all.filter((x) => x.fa).map((x) => x.i + ":" + x.when.join("/")).join(" ")}] ` + cells.map((c) => `${c.q}: ${c.in4}/${c.in8}/${c.ever} of ${c.tried} mid ${c.mid?.toFixed(1)}`).join(" | ")); }
writeFileSync(new URL("./results.json", import.meta.url), JSON.stringify(out, null, 1) + "\n");
