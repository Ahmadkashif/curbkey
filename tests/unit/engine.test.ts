import { expect, test } from "vitest";
import { check, type Read, runs, spans, usesToSpans } from "@/engine/check";
import { type Clock, local, moment, twice, wall } from "@/engine/clock";
import { costOf, credit, type Policy, type Rates, ratesOdd, waterFor } from "@/engine/money";
import { guessColumns, type Layout, merge, oddUnit, readReads, realStep } from "@/engine/reads";
import { highByDay, highByPeriod, notMovedSince, stoppedAfter } from "@/engine/use";

// Hour 0 is midnight on Monday 1 June 2026, in minutes. The numbers in these tests come from docs/PAPER-CASES.md.
const MON = Date.UTC(2026, 5, 1) / 60000, H = 60, D = 24;
/** Readings each hour. `use(h)` is the water in the hour that starts at h. The register is cut down to whole steps. */
const meter = (hours: number, use: (h: number, hod: number) => number, step = 1, start = 1000): Read[] => { let v = start; const out = [{ t: MON, v: Math.floor(v / step) * step }]; for (let h = 0; h < hours; h++) { v += use(h, h % 24); out.push({ t: MON + (h + 1) * H, v: Math.floor(v / step + 1e-9) * step }); } return out; };
const home = (hod: number) => ((hod >= 6 && hod < 9) || (hod >= 17 && hod < 22) ? 12 : 0);
/** Tuesday 2 pm of the third week. */
const TUE = 15 * D + 14, at = (h: number) => MON + h * H, till = (r: Read[], h: number) => r.filter((x) => x.t <= at(h));

test("1. a steady leak: watching after 3 days, a warning after 5, never before", () => {
  const all = meter(40 * D, (h, hod) => home(hod) + (h >= TUE ? 2 : 0));
  expect(check(till(all, TUE + 40), 1).verdict).toBe("stops");
  const fri = check(till(all, TUE + 72), 1); expect(fri).toMatchObject({ verdict: "watch", hours: 72 + 0, since: at(TUE) }); expect(fri.gallons).toBe(144);
  const sun = check(till(all, TUE + 120), 1); expect(sun).toMatchObject({ verdict: "running", since: at(TUE), hours: 120, flow: 2, gallons: 240, always: false });
  expect(check(till(all, TUE + 119), 1).verdict).toBe("watch");
});
test("1b. a large flow is a warning after 2 days", () => { const all = meter(40 * D, (h, hod) => home(hod) + (h >= TUE ? 5 : 0)); expect(check(till(all, TUE + 47), 1).verdict).toBe("stops"); expect(check(till(all, TUE + 48), 1)).toMatchObject({ verdict: "running", hours: 48, flow: 5, gallons: 240 }); });
test("2. nobody uses water: no warning, and the day the register stopped moving", () => { const all = meter(25 * D, (h, hod) => (h < 15 * D ? home(hod) : 0)), c = check(all, 1); expect(c.verdict).toBe("stops"); expect(notMovedSince(spans(all))).toBe(at(14 * D + 22)); });
test("2b. the same quiet home with 1 gallon an hour running is a warning like any other", () => { const c = check(meter(25 * D, (h, hod) => (h < 15 * D ? home(hod) : 1)), 1); expect(c).toMatchObject({ verdict: "running", flow: 1, since: at(15 * D) }); });
test("3. a replaced meter: the use is unknown, and we can't tell until there are enough new hours", () => {
  const ss = spans([8429, 8431, 12, 14].map((v, i) => ({ t: at(i), v }))); expect(ss.map((s) => s.use)).toEqual([2, null, 2]); expect(ss[1]!.why).toBe("back");
  const old = meter(20 * D, (_, hod) => home(hod) + 1, 1, 8000), fresh = (n: number) => [...old, ...Array.from({ length: n }, (_, i) => ({ t: old.at(-1)!.t + (i + 1) * H, v: 12 + i * 3 }))];
  expect(check(fresh(20), 1)).toMatchObject({ verdict: "blind", why: "back" }); expect(check(fresh(50), 1)).toMatchObject({ verdict: "running", hours: 49 });
});
test("3b. a rollover counts only when we know the digits", () => {
  const r = [{ t: at(0), v: 999990 }, { t: at(1), v: 15 }]; expect(spans(r, { digits: 6 })[0]!.use).toBe(25); expect(spans(r)[0]!.use).toBeNull(); expect(spans([{ t: at(0), v: 900000 }, { t: at(1), v: 15 }], { digits: 6 })[0]!.use).toBeNull();
  // A 6 digit register in cubic feet turns at 1,000,000 cubic feet, not gallons.
  expect(spans([{ t: at(0), v: 999999 * 7.480519 }, { t: at(1), v: 2 * 7.480519 }], { digits: 6, unit: 7.480519 })[0]!.use).toBeCloseTo(3 * 7.480519, 3);
});
test("4. missing hours: still for certain when the number is the same, not known otherwise", () => {
  const gap = (v: number) => spans([{ t: at(1), v: 100 }, { t: at(4), v }]); expect(gap(106)[0]).toMatchObject({ use: 6, to: at(4) }); expect(gap(100)[0]!.use).toBe(0);
  const all = meter(20 * D, (_, hod) => home(hod) + 5), holes = all.filter((_, i) => i < 17 * D || i % 4 === 0); expect(check(holes, 1)).toMatchObject({ verdict: "blind", why: "far" });
  const some = all.filter((_, i) => i < 17 * D || ![2, 3, 4, 9, 10, 11].includes(i % 24)); expect(check(some, 1).verdict).not.toBe("stops");
  expect(check([], 1)).toMatchObject({ verdict: "blind", why: "none" }); expect(check(all.slice(0, 30), 1)).toMatchObject({ verdict: "blind", why: "short" });
});
const NY: Clock = { zone: "America/New_York", dst: "change" };
test("5. the clocks change", () => {
  const one = wall("11/1/2026 1:00 AM")!; expect(twice(one, NY)).toBe(true); expect(moment(one, NY, true)! - moment(one, NY)!).toBe(60); expect(local(moment(one, NY)!, NY)).toMatchObject({ day: "2026-11-01", time: "01:00" });
  expect(moment(wall("2027-03-14 02:00")!, NY)).toBeNull(); expect(moment(wall("2027-03-14 03:00")!, NY)! - moment(wall("2027-03-14 01:00")!, NY)!).toBe(60);
  const winter: Clock = { zone: "America/New_York", dst: "winter" }; expect(moment(wall("2027-03-14 02:00")!, winter)! - moment(wall("2027-03-14 01:00")!, winter)!).toBe(60);
  expect(moment(wall("2026-11-01 24:00")!, NY)! - moment(wall("2026-11-01 00:00")!, NY)!).toBe(25 * 60); expect(twice(one, { zone: "America/Phoenix", dst: "change" })).toBe(false);
});
test("dates in many shapes, and none that don't exist", () => {
  for (const s of ["2026-06-01 13:00", "2026-06-01T13:00:00", "6/1/2026 1:00 PM", "06/01/26 13:00", "20260601 1300", "2026/6/1 1:00:00 pm"]) expect([s, wall(s)]).toEqual([s, Date.UTC(2026, 5, 1, 13) / 60000]);
  for (const s of ["", "June", "2026-02-30", "13/1/2026", "2026-06-01 25:00", "6/1/2026 13:00 PM", "2026-06-01T13:00Z"]) expect([s, wall(s)]).toEqual([s, null]);
});
const layout = (o: Partial<Layout> = {}): Layout => ({ columns: { meter: 0, when: 1, value: 2 }, unit: "gal", kind: "register", every: 60, stamp: "end", step: 1, digits: null, clock: NY, ...o }), LATE = Date.UTC(2028, 0, 1) / 60000;
test("reading a file: the hour that comes twice, rows we can't use, and no double meters", () => {
  const got = readReads([["Meter", "Date", "Reading"], ["a1", "2026-11-01 00:00", "498"], ["A1 ", "2026-11-01 01:00", "500"], ["A1", "2026-11-01 01:00", "502"], ["A1", "2026-11-01 02:00", "1,503"], ["A1", "yesterday", "5"], ["", "2026-11-01 01:00", "5"], ["A1", "2026-11-01 03:00", ""], ["A1", "2026-11-01 04:00", "-4"], ["A1", "2029-01-01 04:00", "4"], ["A1", "2027-03-14 02:30", "4"]], layout(), LATE);
  expect([...got.meters.keys()]).toEqual(["A1"]); const xs = got.meters.get("A1")!; expect(xs.map((x) => x.v)).toEqual([498, 500, 502, 1503]); expect(xs.map((x) => (x.t - xs[0]!.t) / 60)).toEqual([0, 1, 2, 3]);
  expect(got).toMatchObject({ rows: 10, badCount: 6, twice: 1 }); expect(got.bad.map((b) => b.row)).toEqual([6, 7, 8, 9, 10, 11]); expect(got.bad.at(-1)!.why).toContain("clocks went forward");
  const two = readReads([["m", "d", "v", "t"], ["7", "6/1/2026", "5", "1:00 PM"]], layout({ columns: { meter: 0, when: 1, value: 2, time: 3 } }), LATE); expect(local(two.first!, NY).time).toBe("13:00");
});
test("6. cubic feet read as gallons are 7.48 times too small, and we ask", () => {
  const rows = [["Meter", "Date", "Reading"]]; for (const m of ["1", "2", "3", "4"]) for (let d = 1; d <= 9; d++) rows.push([m, `2026-06-0${d} 00:00`, String(100 + d * 20)]);
  const wrong = readReads(rows, layout(), LATE); expect(oddUnit(wrong, layout())).toMatchObject({ perDay: 20, better: ["cf", "gal10"] }); const right = readReads(rows, layout({ unit: "cf" }), LATE); expect(oddUnit(right, layout({ unit: "cf" }))).toBeNull(); expect(right.meters.get("1")![1]!.v).toBeCloseTo(140 * 7.480519, 2);
});
test("7. things that look like a leak are not one", () => {
  const like: Record<string, (h: number, hod: number) => number> = {
    softener: (h, hod) => home(hod) + (hod === 2 && Math.floor(h / 24) % 3 === 0 ? 60 : 0), garden: (_, hod) => (hod >= 2 && hod < 5 ? 200 : home(hod)), "ice maker": (_, hod) => home(hod) + 0.067,
    "night worker": (_, hod) => (hod >= 9 && hod < 17 ? 0 : 6), "large family": (_, hod) => ([1, 2, 3, 4].includes(hod) ? 0 : 15), pool: (h, hod) => home(hod) + (h >= 26 * D && h < 26 * D + 14 ? 500 : 0),
  };
  for (const [name, use] of Object.entries(like)) for (const days of [27, 30]) expect([name, check(meter(days * D, use), 1).verdict]).toEqual([name, "stops"]);
});
test("8. water that stops and starts shows both runs, and when it stopped", () => {
  const all = meter(30 * D, (h, hod) => home(hod) + ((h >= 15 * D && h < 19 * D) || h >= 21 * D ? 5 : 0)), got = runs(all, 1); expect(got.map((r) => [(r.from - MON) / 1440, r.going])).toEqual([[15, false], [21, true]]);
  expect(stoppedAfter(spans(all), at(17 * D), 2)).toBe(at(19 * D)); expect(stoppedAfter(spans(all), at(22 * D), 2)).toBeNull();
});
test("9. a meter that counts in tens says what it can't show", () => {
  const few = check(meter(30 * D, (_, hod) => home(hod), 10), 10); expect(few.usual).toBeGreaterThanOrEqual(8); expect(few.smallest).toBeCloseTo(10 / (few.limit + 1), 5); expect(few.smallest).toBeGreaterThan(1);
  const slow = (q: number) => check(meter(30 * D, (h, hod) => home(hod) + (h >= 15 * D ? q : 0), 10), 10).verdict; expect(slow(0.5)).toBe("stops"); expect(slow(5)).toBe("running");
});
test("a meter never seen to stop says so, and doesn't make up a day", () => expect(check(meter(20 * D, (_, hod) => home(hod) + 3), 1)).toMatchObject({ verdict: "running", always: true, since: MON }));
test("10. one reading a month: use is up, and never that water ran", () => {
  const start = Date.UTC(2025, 4, 1) / 60000; let v = 0; const reads: Read[] = [{ t: start, v }]; for (let m = 1; m <= 13; m++) { v += m === 13 ? 14000 : 6000; reads.push({ t: Date.UTC(2025, 4 + m, 1) / 60000, v }); }
  const ss = spans(reads), high = highByPeriod(ss)!; expect(high.from).toBe("year"); expect(high.times).toBeCloseTo(14 / 6, 1); expect(check(ss, 1)).toMatchObject({ verdict: "blind", why: "far" });
  expect(highByPeriod(spans(reads.slice(0, 13)))).toBeNull(); expect(highByPeriod(spans(reads.slice(-3)))).toBeNull();
});
test("use by day: twice normal and 100 gallons a day more, or nothing", () => {
  const up = highByDay(spans(meter(30 * D, (h, hod) => home(hod) * (h >= 23 * D ? 3 : 1))))!; expect(up).toMatchObject({ now: 288, usual: 96, times: 3 }); expect(up.extra).toBe(192 * 7);
  expect(highByDay(spans(meter(30 * D, (h, hod) => home(hod) * (h >= 23 * D ? 1.9 : 1))))).toBeNull(); expect(highByDay(spans(meter(30 * D, (h) => (h >= 23 * D ? 20 : 0))))).toBeNull(); expect(highByDay(spans(meter(15 * D, (_, hod) => home(hod))))).toBeNull();
});
test("files that give the use of each hour, with a missing hour that stays unknown", () => {
  const ss = usesToSpans([{ t: 60, v: 3 }, { t: 120, v: 0 }, { t: 240, v: 5 }], 60); expect(ss).toEqual([{ from: 0, to: 60, use: 3 }, { from: 60, to: 120, use: 0 }, { from: 120, to: 180, use: null }, { from: 180, to: 240, use: 5 }]);
  const uses = Array.from({ length: 20 * D }, (_, h) => ({ t: at(h + 1), v: home(h % 24) + (h >= 17 * D ? 4 : 0) })); expect(check(usesToSpans(uses, 60), 1)).toMatchObject({ verdict: "running", flow: 4, since: at(17 * D) });
});
test("small helpers", () => {
  expect(guessColumns(["MeterID", "Read Date", "Read Time", "Reading"])).toEqual({ meter: 0, when: 1, time: 2, value: 3 }); expect(guessColumns(["Account", "Meter Number", "Timestamp", "Consumption (gal)"])).toEqual({ meter: 1, when: 2, value: 3 });
  expect(realStep([100, 110, 130, 150, 200, 260], 1)).toBe(10); expect(realStep([100, 111, 130, 150, 200, 260], 1)).toBe(1); expect(realStep([100, 100, 200], 1)).toBe(1);
  expect(merge([{ t: 1, v: 1 }, { t: 3, v: 3 }], [{ t: 3, v: 4 }, { t: 2, v: 2 }])).toEqual([{ t: 1, v: 1 }, { t: 2, v: 2 }, { t: 3, v: 4 }]);
});
// Rates: $18 base, $4 a thousand up to 5,000, $7 above. Sewer $5 a thousand.
const R: Rates = { base: 18, tiers: [{ upTo: 5000, price: 4 }, { upTo: null, price: 7 }], sewer: 5, sewerFixed: false };
test("the cost of the extra water, by hand", () => {
  expect(waterFor(8000, R)).toBe(20 + 21); expect(ratesOdd(R)).toBeNull(); expect(ratesOdd({ ...R, tiers: [{ upTo: 5000, price: 4 }] })).toContain("last"); expect(ratesOdd({ ...R, tiers: [{ upTo: 5000, price: 4 }, { upTo: 4000, price: 5 }, { upTo: null, price: 7 }] })).toContain("start");
  // Normal month 4,000. 3,000 extra: 1,000 at $4 and 2,000 at $7 is $18, and sewer 3 x $5 = $15.
  expect(costOf(3000, 240, 4000, R)).toBe(33); expect(costOf(3000, 240, 4000, { ...R, sewerFixed: true })).toBe(18); expect(costOf(6000, 1440, 4000, R)).toBe(66);
});
const P: Policy = { basis: "average", trigger: 2, water: 50, sewer: 100, bills: 2, every: 12, days: 60, proof: true, cap: 0 };
test("a leak credit, by hand, and every rule it misses", () => {
  const ask = { bills: [{ from: "2026-05-01", to: "2026-06-01", gallons: 14000, usual: 4000 }], repaired: "2026-06-05", asked: "2026-06-20", proof: true, last: null };
  // Water at 14,000 is 20 + 63 = 83, at 4,000 is 16: 67 over, half is 33.50. Sewer 10 x 5 = 50, all of it.
  expect(credit(ask, P, R)).toMatchObject({ total: 83.5, full: 83.5, capped: false, misses: [], lines: [{ extra: 10000, waterOver: 67, sewerOver: 50, water: 33.5, sewer: 50 }] });
  expect(credit(ask, { ...P, cap: 60 }, R)).toMatchObject({ total: 60, capped: true });
  const bad = credit({ ...ask, proof: false, asked: "2026-09-01", last: "2025-10-15", bills: [ask.bills[0]!, { ...ask.bills[0]!, gallons: 7000 }, ask.bills[0]!] }, P, R).misses.join(" "); for (const w of ["covers 2 bills and 3", "proof", "more than 60 days", "one in 12 months", "1.8 times normal"]) expect(bad).toContain(w);
  expect(credit({ ...ask, last: "2025-06-20" }, P, R).misses).toEqual([]); expect(credit({ ...ask, last: "2025-06-21" }, P, R).misses.length).toBe(1);
});
