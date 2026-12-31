// A made-up town that fills every screen. No home, person, address or number in here is real.
import { DAY, HOUR } from "../engine/check.ts";
import { local, moment, wall } from "../engine/clock.ts";
import { type Extra, homeReads } from "../engine/home.ts";
import type { Rates, Policy } from "../engine/money.ts";
import type { Scoped } from "../server/scoped.ts";
import { addClaim, board, changeSetup, clockOf, decide, type Desk, nowMinute, putPolicy, putRates, setupOf, takeAccounts, takeReadings, warn } from "./desk.ts";
import type { LayoutIn } from "./types.ts";
import { addDays } from "./words.ts";
import { db } from "../server/db.ts";

const STREETS = ["Alder Way", "Birch Lane", "Clay Street", "Depot Road", "Elm Court", "Ferry Street"], FIRST = ["Ada", "Ben", "Cora", "Dell", "Edie", "Finn", "Gwen", "Hank", "Iris", "Joel", "Kaye", "Lars", "Mona", "Ned", "Opal", "Pete", "Quin", "Rosa", "Sam", "Tess"], LAST = ["Sample", "Example", "Madeup", "Testman", "Placeholder"];
export const RATES: Rates = { base: 18, tiers: [{ upTo: 3000, price: 4.5 }, { upTo: 8000, price: 6.25 }, { upTo: null, price: 9 }], sewer: 7.5, sewerFixed: false };
export const POLICY: Policy = { basis: "average", trigger: 2, water: 50, sewer: 100, bills: 2, every: 24, days: 60, proof: true, cap: 500 };
export const HOURLY: LayoutIn = { columns: { meter: 0, when: 1, value: 2 }, unit: "gal", kind: "register", every: 60, stamp: "end", step: 1, digits: null, dst: "change" };
const DAYS = 74, H = DAYS * 24;
type Made = { number: string; step?: number; people?: number; extras?: Extra[]; off?: [number, number][]; lost?: [number, number][]; swap?: number };
/** What goes on in this town. Every number is an hour before the last reading. */
const back = (n: number) => H - n;
const STORY: Made[] = [
  { number: "4107", extras: [{ from: back(208), to: H, flow: 26 }] }, { number: "4113", extras: [{ from: back(9 * 24 + 5), to: H, flow: 1.4 }] }, { number: "4120", extras: [{ from: back(62), to: H, flow: 7.5 }] }, { number: "4126", step: 10, extras: [{ from: back(130), to: H, flow: 12 }] },
  { number: "4131", extras: [{ from: back(40 * 24), to: H, flow: 3.2 }] }, { number: "4138", extras: [{ from: 0, to: H, flow: 2.1 }], people: 5 }, { number: "4144", extras: [{ from: back(16 * 24), to: back(9 * 24), flow: 11 }] }, { number: "4149", extras: [{ from: back(21 * 24), to: back(12 * 24), flow: 4.4 }] },
  { number: "4155", extras: [{ from: back(80), to: H, flow: 1.1 }] }, { number: "4162", extras: [{ from: back(8 * 24), to: H, flow: 34, only: [1, 5] }] }, { number: "4168", extras: [{ from: back(18 * 24), to: H, flow: 5 }] }, { number: "4173", off: [[back(61 * 24), H]] },
  { number: "4180", swap: back(30) }, { number: "4186", lost: [[back(44), H - 1]] }, { number: "4192", step: 100 }, { number: "4199", lost: [[back(11 * 24), H]] },
  ...Array.from({ length: 22 }, (_, i): Made => ({ number: String(4205 + i * 6), people: 1 + (i % 5), step: i % 7 === 3 ? 10 : 1 })),
];
const MONTHLY = ["5001", "5002", "5003", "5004"];
const stamp = (t: number, set: ReturnType<typeof setupOf>) => { const x = local(t, clockOf(set)), h = +x.time.slice(0, 2); return `${+x.day.slice(5, 7)}/${+x.day.slice(8, 10)}/${x.day.slice(0, 4)} ${h % 12 || 12}:${x.time.slice(3)} ${h < 12 ? "AM" : "PM"}`; };

export function hourlyRows(set: ReturnType<typeof setupOf>, end: number, story = STORY): string[][] {
  const start = end - H * HOUR, starts = local(start, clockOf(set)).hour, out: string[][] = [["Meter", "Read Time", "Reading"]];
  story.forEach((m, i) => {
    const reads = homeReads({ seed: 900 + i * 17, hours: H, starts, people: m.people ?? 1 + (i % 4), step: m.step, begin: 80_000 + i * 13_370, extras: m.extras, off: m.off }, start); const at = m.swap;
    reads.forEach((r, h) => { if (m.lost?.some(([a, b]) => h > a && h <= b)) return; const v = at !== undefined && h >= at ? r.v - reads[at]!.v : r.v; out.push([m.number, stamp(r.t, set), String(v)]); });
  });
  return out;
}
const person = (i: number) => { const name = `${FIRST[i % FIRST.length]} ${LAST[i % LAST.length]}`, home = `${101 + i * 7} ${STREETS[i % STREETS.length]}`; return [name, home, `A-${2200 + i}`, i % 9 === 4 ? `PO Box ${300 + i}, Sampleton, KS 00000` : `${home}, Sampleton, KS 00000`, i % 5 === 3 ? "" : `${name.toLowerCase().replace(" ", ".")}${i}@example.com`, i % 4 === 2 ? "" : `555-01${String(i % 100).padStart(2, "0")}`, i === 6 ? "yes" : ""]; };
export const accountRows = (): string[][] => [["Meter", "Account holder", "Service address", "Account", "Mailing address", "Email", "Phone", "Letters only"], ...[...STORY.map((m) => m.number), ...MONTHLY].map((n, i) => { const p = person(i); return [n, p[0]!, p[1]!, p[2]!, p[3]!, p[4]!, p[5] ? `620-${p[5]}` : "", p[6]!]; })];
const ACCOUNTS = { meter: 0, name: 1, service: 2, account: 3, mail: 4, email: 5, phone: 6, letters: 7 };
const csvText = (rows: string[][]) => `${rows.map((r) => r.map((c) => (/[",]/.test(c) ? `"${c}"` : c)).join(",")).join("\r\n")}\r\n`;

/** Two made-up files to try the forms with. Their dates count back from today, so they never go stale. */
export function sampleFile(name: string): string | null {
  const set = { zone: "America/Chicago" } as ReturnType<typeof setupOf>, end = Math.floor(nowMinute() / 60) * 60 - 120;
  if (name === "sample-accounts.csv") return csvText(accountRows());
  if (name !== "sample-readings.csv") return null; const from = end - 21 * DAY, all = hourlyRows(set, end, STORY.slice(0, 12)); return csvText([["Meter", "Read Time", "Reading (gal)"], ...all.slice(1).filter((r) => moment(wall(r[1]!)!, clockOf(set))! >= from)]);
}
export async function seedSample({ id, data }: { id: string; data: Scoped }) {
  const ws: Desk = { id, name: "Town of Sampleton (sample)", data, userName: "Sample clerk", record: () => {} }; db().prepare("update organization set name = ? where id = ?").run(ws.name, id);
  await changeSetup(ws, { zone: "America/Chicago", phone: "620-555-0100", address: "Town Hall, 1 Sample Square, Sampleton, KS 00000", wait: 30, strong: 0, keep: 90, idle: 45 }); putRates(ws, RATES); putPolicy(ws, POLICY);
  const set = setupOf(ws), end = Math.floor(nowMinute() / 60) * 60 - 120, rows = hourlyRows(set, end), day = (n: number) => addDays(local(end, clockOf(set)).day, -n);
  // The first file stops two weeks ago, so there are warnings from then and water that has stopped since.
  const cut = end - 14 * DAY, early = rows.slice(1).filter((r) => moment(wall(r[1]!)!, clockOf(set))! <= cut);
  await takeReadings(ws, "Readings up to two weeks ago (made up).csv", [rows[0]!, ...early], 0, HOURLY, true);
  takeAccounts(ws, "Accounts (made up).csv", accountRows(), 0, ACCOUNTS); const by = new Map(board(ws).meters.map((x) => [x.m.number, x]));
  // Two rounds of letters, set back to the day after that file.
  const then = new Date((cut + DAY) * 60000).toISOString(); for (const n of ["4131", "4149", "4138", "4168", "4144"]) { const x = by.get(n); if (x?.kind === "run") data.insert("notice", { meter_id: x.m.id, batch: "sample-letters-1", kind: "run", how: "letter", sent_to: x.m.mail, words: `Dear ${x.m.name},\n\nWater has not stopped running through the meter at ${x.m.service}. At least ${Math.floor(x.s!.check.flow * 10) / 10} gallons an hour went through it all that time.\n\nThis is a made-up letter from the sample town.`, since_t: x.s!.check.since, data_t: x.s!.last, flow: x.s!.check.flow, gallons: x.s!.check.gallons, cost: x.cost, by_name: "Sample clerk", created_at: then }); }
  await takeReadings(ws, "Readings up to today (made up).csv", rows, 0, HOURLY, true);
  // One warning that is older than the waiting time, for a meter that still runs.
  const old = by.get("4131"); if (old) db().prepare("update notice set created_at = ? where workspace_id = ? and meter_id = ?").run(new Date((end - 33 * DAY) * 60000).toISOString(), id, old.m.id);
  const monthly: string[][] = [["Meter", "Read Date", "Reading"]]; MONTHLY.forEach((n, i) => { let v = 52_000 + i * 9000; for (let k = 13; k >= 0; k--) { monthly.push([n, day(2 + k * 30), String(Math.round(v))]); v += k === 1 && i === 1 ? 11_800 : 3600 + ((i * 7 + k * 3) % 5) * 260; } });
  await takeReadings(ws, "Monthly readings (made up).csv", monthly, 0, { ...HOURLY, columns: { meter: 0, when: 1, value: 2 } }, true);
  const now = new Map(board(ws).meters.map((x) => [x.m.number, x]));
  data.update("meter", now.get("4162")!.m.id, { quiet_until: day(-60), quiet_why: "Waters the garden at night. Told us by phone." });
  await warn(ws, [now.get("4120")!.m.id], "letter"); data.update("setup", setupOf(ws).id, { layout: JSON.stringify({ ...HOURLY, head: rows[0]! }) });
  const bill = (n: string, from: number, to: number, gallons: number, usual: number, extra = {}) => addClaim(ws, { meter: now.get(n)!.m.id, bills: [{ from: day(from), to: day(to), gallons, usual }], repaired: day(9), asked: day(3), proof: true, note: "", ...extra });
  bill("4144", 34, 4, 9200, 3400, { note: "Toilet valve replaced. Receipt in the folder." }); const second = bill("4149", 34, 4, 7300, 4100, { proof: false }); decide(ws, second.id, false, "Use was less than twice normal, and there was no proof of repair.");
  const third = bill("4205", 64, 34, 12_400, 4800); decide({ ...ws, userName: "Sample owner" }, third.id, true, "");
}
