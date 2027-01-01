import { createHash, randomBytes, randomUUID } from "node:crypto";
import { check, DAY, HOUR, type Read as Point, RULES, runs, type Rules, type Span, spans, usesToSpans } from "../engine/check.ts";
import { type Clock, local, moment } from "../engine/clock.ts";
import { type Bill, costOf, credit, type Credit, type Policy, type Rates } from "../engine/money.ts";
import { type Bad, type Layout, type Many, merge, meterKey, oddUnit, readReads, realStep } from "../engine/reads.ts";
import { UNITS } from "../engine/units.ts";
import { between, highByDay, highByPeriod, isFar, notMovedSince, type Period, periods, stoppedAfter, usualFor } from "../engine/use.ts";
import { db } from "../server/db.ts";
import { sendMail } from "../server/email.ts";
import { env } from "../server/env.ts";
import { Oops } from "../server/errors.ts";
import { deleteFile, fileInUse, getFile } from "../server/files.ts";
import { assertRoom } from "../server/plans.ts";
import type { Scoped } from "../server/scoped.ts";
import type { Workspace } from "../server/workspace.ts";
import { assertCanDelete } from "./finished.ts";
import { type Letters, lettersOf, oddWords, wordsFor } from "./letters.ts";
import { type AccountColumns, type ArrivalRow, type BackRow, type Box, type ChangeSetup, type ClaimIn, type ClaimRow, type Decided, type How, type Kind, type LayoutIn, layoutFor, type Meter, type MeterRow, type NoticeRow, type Patch, type SetupRow, type State } from "./types.ts";
import { addDays, daysFrom, gallons, longDay, many, shortDay, weekDay } from "./words.ts";

export type Read = { id: string; name: string; data: Scoped };
export type Desk = Read & { userName: string; record: (action: string, subject?: string | null, before?: unknown, after?: unknown) => void };
const ALL = 200_000;
export const nowMinute = () => Math.floor(Date.now() / 60000);

// How this town works
export const setupOf = (ws: Read): SetupRow => ws.data.list<SetupRow>("setup")[0] ?? ws.data.insert<SetupRow>("setup", {});
export type SavedLayout = LayoutIn & { head: string[] };
export const layoutOf = (s: SetupRow): SavedLayout | null => (s.layout ? (JSON.parse(s.layout) as SavedLayout) : null);
export const clockOf = (s: SetupRow): Clock => ({ zone: s.zone, dst: "change" });
export const ratesOf = (s: SetupRow): Rates | null => (s.rates ? (JSON.parse(s.rates) as Rates) : null);
export const policyOf = (s: SetupRow): Policy | null => (s.policy ? (JSON.parse(s.policy) as Policy) : null);
export const rulesOf = (s: SetupRow): Rules => ({ ...RULES, strong: s.strong });
export const today = (s: SetupRow) => local(nowMinute(), clockOf(s)).day;

export async function changeSetup(ws: Desk, g: ChangeSetup) {
  const old = setupOf(ws);
  if (old.zone !== g.zone && ws.data.count("reading")) throw new Oops(409, "Readings are saved with the old time zone. Delete all readings first, then change it and add them again.");
  const now = ws.data.update<SetupRow>("setup", old.id, g), say = (s: SetupRow) => `${s.wait} days between warnings, ${s.strong || "no"} gallons for a one-day warning, ${s.keep} days of hourly readings, not moved for ${s.idle} days`;
  ws.record("setup.changed", null, say(old), say(now)); if (old.strong !== now.strong || now.keep < old.keep) await recheck(ws); return now;
}
export function putRates(ws: Desk, r: Rates) { const s = setupOf(ws); ws.data.update("setup", s.id, { rates: JSON.stringify(r) }); ws.record("rates.changed", null, s.rates ? JSON.parse(s.rates) : undefined, r); }
export function putPolicy(ws: Desk, p: Policy) { const s = setupOf(ws); ws.data.update("setup", s.id, { policy: JSON.stringify(p) }); ws.record("policy.changed", null, s.policy ? JSON.parse(s.policy) : undefined, p); }
export function putLetters(ws: Desk, l: Letters) {
  for (const k of Object.keys(l) as (keyof Letters)[]) { const no = oddWords(k, l[k]); if (no) throw new Oops(400, no); }
  const s = setupOf(ws); ws.data.update("setup", s.id, { letters: JSON.stringify(l) }); ws.record("letters.changed", null, lettersOf(s), l);
}
const hash = (key: string) => createHash("sha256").update(key).digest("hex");
/** Made once and shown once. We keep only a fingerprint of it. */
export function newInboxKey(ws: Desk): string { const key = `ck_${randomBytes(24).toString("base64url")}`, s = setupOf(ws); if (!s.layout) throw new Oops(409, "Add one file by hand first, so we know its columns and unit."); ws.data.update("setup", s.id, { inbox_hash: hash(key) }); ws.record("inbox.on"); return key; }
export function dropInboxKey(ws: Desk) { ws.data.update("setup", setupOf(ws).id, { inbox_hash: null }); ws.record("inbox.off"); }
export const inboxOwner = (key: string) => (db().prepare("select s.workspace_id id, o.name from setup s join organization o on o.id = s.workspace_id where s.inbox_hash = ?").get(hash(key)) as { id: string; name: string } | undefined) ?? null;

// Readings of one meter
type DayRow = { id: string; day: number; points: string };
// The plus sign keeps SQLite on the index by meter. Without it, it read the whole town for each meter.
export const pointsOf = (ws: Read, meter: string): Point[] => (db().prepare("select day, points from reading where +workspace_id = ? and meter_id = ? order by day").all(ws.id, meter) as DayRow[]).flatMap((d) => (JSON.parse(d.points) as [number, number][]).map(([m, v]) => ({ t: d.day * DAY + m, v })));
const stepOf = (m: MeterRow, ps: Point[]) => realStep(ps.map((p) => p.v / m.gal), m.step) * m.gal;
export const spansOf = (m: MeterRow, ps: Point[]): Span[] => (m.kind === "use" ? usesToSpans(ps, m.every) : spans(ps, { digits: m.digits, unit: m.gal }));
export const periodsOf = (ws: Read, m: MeterRow, far: boolean, clock: Clock, ss: Span[]): Period[] => (far ? periods(ss) : monthsOf(ws, m.id).filter((x) => x.known >= 0.9).map((x) => ({ ...monthSpan(x.month, clock), use: x.gallons / x.known })));
export const monthsOf = (ws: Read, meter: string) => db().prepare("select month, gallons, known from month where +workspace_id = ? and meter_id = ? order by month").all(ws.id, meter) as { month: string; gallons: number; known: number }[];
export function monthSpan(month: string, c: Clock) { const [y, m] = month.split("-").map(Number) as [number, number], at = (n: number) => moment(Date.UTC(y, n, 1) / 60000, c)!; return { from: at(m - 1), to: at(m) }; }

function stateOf(m: MeterRow, ps: Point[], rules: Rules, months: Period[]): State | null {
  if (!ps.length) return null;
  const ss = spansOf(m, ps), far = m.kind === "register" ? isFar(ps) : m.every > 2 * DAY, step = stepOf(m, ps), found = check(ss.length ? ss : ps, step, rules), end = ps.at(-1)!.t;
  const before = found.verdict === "running" || found.verdict === "watch" ? found.since! : end - 7 * DAY, days: number[] = [];
  for (let k = 1; k <= 56; k++) { const d = between(ss, before - k * DAY, before - (k - 1) * DAY); if (d !== null) days.push(d); }
  const mean = days.length >= 7 ? (days.reduce((n, d) => n + d, 0) / days.length) * 30 : null, usual = far ? (() => { const all = periods(ss), last = all.at(-1); const u = last && usualFor(all, last); return u ? u.perDay * 30 : null; })() : (mean ?? (months.length ? (months.reduce((n, p) => n + p.use, 0) / (months.reduce((n, p) => n + p.to - p.from, 0) / DAY)) * 30 : null));
  return { check: { ...found, end }, far, high: far ? highByPeriod(ss) : highByDay(ss), idle: notMovedSince(ss), back: ss.findLast((x) => x.why === "back")?.to ?? null, first: ps[0]!.t, last: end, count: ps.length, step, usual };
}
/** Adds up each month. A month that is partly deleted by now keeps the fuller number it had. */
function putMonths(ws: Read, m: MeterRow, ss: Span[], clock: Clock) {
  if (!ss.length) return; const put = db().prepare("insert into month (id, workspace_id, meter_id, month, gallons, known) values (?, ?, ?, ?, ?, ?) on conflict (meter_id, month) do update set gallons = excluded.gallons, known = excluded.known where excluded.known >= month.known");
  let at = 0;
  for (let month = local(ss[0]!.from, clock).day.slice(0, 7), last = local(ss.at(-1)!.to, clock).day.slice(0, 7); month <= last; month = addDays(`${month}-28`, 7).slice(0, 7)) {
    const { from, to } = monthSpan(month, clock); let use = 0, known = 0; while (at < ss.length && ss[at]!.to <= from) at++;
    for (let i = at; i < ss.length && ss[i]!.from < to; i++) { const s = ss[i]!; if (s.use === null) continue; const part = Math.min(s.to, to) - Math.max(s.from, from); known += part; use += s.use * (part / (s.to - s.from)); }
    if (known > 0) put.run(randomUUID(), ws.id, m.id, month, Math.round(use * 10) / 10, known / (to - from));
  }
}
const KEEP_FAR = 800;
/** Works everything out again for one meter, notes water that stopped, and deletes what is older than the town keeps. */
function settle(ws: Read, m: MeterRow, set: SetupRow, ps: Point[]) {
  const clock = clockOf(set), ss = spansOf(m, ps); putMonths(ws, m, ss, clock);
  const s = stateOf(m, ps, rulesOf(set), monthsOf(ws, m.id).filter((x) => x.known >= 0.9).map((x) => ({ ...monthSpan(x.month, clock), use: x.gallons / x.known })));
  ws.data.update("meter", m.id, { state: s ? JSON.stringify(s) : "", end_t: s?.last ?? null });
  if (s) for (const n of db().prepare("select * from notice where workspace_id = ? and meter_id = ? and stopped_t is null").all(ws.id, m.id) as NoticeRow[]) {
    const at = n.data_t === null ? null : n.kind === "run" ? stoppedAfter(ss, n.data_t, s.check.limit) : !s.high && s.last >= n.data_t + (s.far ? 20 : 7) * DAY ? s.last : null;
    if (at !== null) ws.data.update("notice", n.id, { stopped_t: at });
  }
  db().prepare("delete from reading where +workspace_id = ? and meter_id = ? and day < ?").run(ws.id, m.id, Math.floor(nowMinute() / DAY) - (s?.far ? Math.max(KEEP_FAR, set.keep) : set.keep));
}
const pause = () => new Promise<void>((ok) => setImmediate(ok));
/** In parts, so other people's pages still open while a big town is worked out. */
export async function recheck(ws: Read, ids?: string[]) {
  const set = setupOf(ws), all = ids ?? (db().prepare("select id from meter where workspace_id = ?").all(ws.id) as { id: string }[]).map((r) => r.id);
  for (let i = 0; i < all.length; i += 50) { db().transaction(() => { for (const id of all.slice(i, i + 50)) { const m = ws.data.find<MeterRow>("meter", id); if (m) settle(ws, m, set, pointsOf(ws, id)); } })(); await pause(); }
}
/** Deletes readings past their day in every town, also in towns that no longer add files. Monthly totals were saved when the readings came in. */
export function purge(): number {
  let gone = 0; const now = Math.floor(nowMinute() / DAY);
  for (const s of db().prepare("select workspace_id, keep from setup").all() as { workspace_id: string; keep: number }[])
    gone += db().prepare("delete from reading where workspace_id = ? and day < ? and meter_id not in (select id from meter where workspace_id = ? and state <> '' and json_extract(state, '$.far') = 1)").run(s.workspace_id, now - s.keep, s.workspace_id).changes
      + db().prepare("delete from reading where workspace_id = ? and day < ?").run(s.workspace_id, now - Math.max(KEEP_FAR, s.keep)).changes;
  return gone;
}

// Files of readings
export type Look = { rows: number; meters: number; fresh: number; badCount: number; bad: Bad[]; first: string | null; last: string | null; perDay: number | null; better: { unit: string; name: string }[] };
const clash = (ws: Read, meters: Map<string, Point[]>, l: Layout) => (db().prepare("select id, number, kind, gal from meter where workspace_id = ? and state <> ''").all(ws.id) as MeterRow[]).filter((m) => meters.has(m.number) && (m.kind !== l.kind || Math.abs(m.gal - UNITS[l.unit].gal) > 1e-9));
function open(ws: Read, rows: string[][], skipped: number, l: LayoutIn): { many: Many; layout: Layout; look: Look } {
  const set = setupOf(ws), layout = layoutFor(l, set.zone), found = readReads(rows, layout, nowMinute()), had = new Set((db().prepare("select number from meter where workspace_id = ?").all(ws.id) as { number: string }[]).map((r) => r.number)), bad = found.bad.map((b) => ({ ...b, row: b.row + skipped }));
  if (!found.meters.size) throw new Oops(400, `We can't read any row with these columns.${bad[0] ? ` Row ${bad[0].row}: ${bad[0].why}` : ""}`);
  const other = clash(ws, found.meters, layout); if (other.length) throw new Oops(409, `${many(other.length, "meter")} in this file, such as ${other[0]!.number}, came before ${other[0]!.kind !== layout.kind ? `as ${other[0]!.kind === "register" ? "meter readings" : "water used"}` : `in ${Object.values(UNITS).find((u) => Math.abs(u.gal - other[0]!.gal) < 1e-9)?.name.toLowerCase() ?? "another unit"}`}. Mixing the two would look like a new meter. Choose the same as before, or have an owner delete the readings first.`);
  const odd = oddUnit(found, layout), day = (t: number | null) => (t === null ? null : local(t, clockOf(set)).day);
  return { many: found, layout, look: { rows: found.rows, meters: found.meters.size, fresh: [...found.meters.keys()].filter((k) => !had.has(k)).length, badCount: found.badCount, bad: bad.slice(0, 50), first: day(found.first), last: day(found.last), perDay: odd ? Math.round(odd.perDay * 10) / 10 : null, better: odd ? odd.better.map((u) => ({ unit: u, name: UNITS[u].name })) : [] } };
}
export const lookAtReadings = (ws: Read, rows: string[][], skipped: number, l: LayoutIn): Look => open(ws, rows, skipped, l).look;
export async function takeReadings(ws: Desk, name: string, rows: string[][], skipped: number, l: LayoutIn, sure: boolean): Promise<Look & { arrival: string }> {
  const { many: found, layout, look } = open(ws, rows, skipped, l), gal = UNITS[layout.unit].gal;
  if (look.perDay !== null && !sure) throw new Oops(409, `With this unit the middle home would use ${look.perDay.toLocaleString("en-US")} gallons a day. That is unusual. Check the unit, or say that it is right.`, "unit");
  if (look.fresh) assertRoom(ws.id, "meters", { adding: look.fresh });
  const set = setupOf(ws), ids: string[] = [], put = db().prepare("insert into reading (id, workspace_id, meter_id, day, points) values (?, ?, ?, ?, ?) on conflict (meter_id, day) do update set points = excluded.points"), all = [...found.meters];
  for (let i = 0; i < all.length; i += 50) {
    db().transaction(() => {
      for (const [number, fresh] of all.slice(i, i + 50)) {
        const old = db().prepare("select * from meter where workspace_id = ? and number = ?").get(ws.id, number) as MeterRow | undefined, how = { kind: layout.kind, every: layout.every, gal, step: layout.step, digits: layout.digits };
        const m = old ? ws.data.update<MeterRow>("meter", old.id, how) : ws.data.insert<MeterRow>("meter", { number, ...how }), points = merge(old ? pointsOf(ws, m.id) : [], fresh), days = new Map<number, [number, number][]>(), touched = new Set(fresh.map((p) => Math.floor(p.t / DAY)));
        for (const p of points) { const d = Math.floor(p.t / DAY); if (!touched.has(d)) continue; const xs = days.get(d) ?? []; if (!xs.length) days.set(d, xs); xs.push([p.t - d * DAY, p.v]); }
        for (const [d, xs] of days) put.run(randomUUID(), ws.id, m.id, d, JSON.stringify(xs));
        settle(ws, m, set, points); ids.push(m.id);
      }
    })(); await pause();
  }
  const arrival = ws.data.insert<ArrivalRow>("arrival", { what: "readings", name, by_name: ws.userName, rows: look.rows, meters: look.meters, bad_count: look.badCount, bad: JSON.stringify(look.bad), first_t: found.first, last_t: found.last });
  ws.data.update("setup", set.id, { layout: JSON.stringify({ ...l, head: rows[0]!.map((h) => h.trim()) } satisfies SavedLayout) }); ws.record("readings.added", name, undefined, `${many(look.rows, "row")}, ${many(look.meters, "meter")}`);
  return { ...look, arrival: arrival.id };
}
/** A file that came in by itself uses the saved columns. If its headings changed we refuse it, because a wrong guess looks like a calm town. */
export async function takeByItself(ws: Desk, name: string, rows: string[][], skipped: number) {
  try {
    const l = layoutOf(setupOf(ws)); if (!l) throw new Oops(409, "Add one file by hand first, so we know its columns and unit.");
    const head = rows[0]!.map((h) => h.trim()), columns = Object.fromEntries(Object.entries(l.columns).map(([f, i]) => { const want = l.head[i as number] ?? "", at = head[i as number] === want ? (i as number) : head.indexOf(want); if (at < 0) throw new Oops(409, `The column "${want}" is missing. Add this file by hand once, to say which column is which.`); return [f, at]; })) as LayoutIn["columns"];
    return await takeReadings(ws, name, rows, skipped, { ...l, columns }, false);
  } catch (e) { if (e instanceof Oops) ws.data.insert("arrival", { what: "readings", name, by_name: ws.userName, refused: e.message }); throw e; }
}
export function dropReadings(ws: Desk) { const n = db().transaction(() => { const c = ws.data.count("reading"); for (const t of ["reading", "month"]) db().prepare(`delete from ${t} where workspace_id = ?`).run(ws.id); db().prepare("update meter set state = '', end_t = null where workspace_id = ?").run(ws.id); return c; })(); ws.record("readings.deleted", many(n, "meter day")); }

// Whose meter it is
export function takeAccounts(ws: Desk, name: string, rows: string[][], skipped: number, c: AccountColumns) {
  const bad: Bad[] = [], good = new Map<string, Record<string, unknown>>(), at = (r: string[], f: keyof AccountColumns) => (c[f] === undefined ? undefined : (r[c[f]!] ?? "").trim());
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i]!, row = i + 1 + skipped; if (!r.some((x) => x.trim())) continue; const number = meterKey(at(r, "meter") ?? ""); if (!number) { bad.push({ row, why: "There is no meter number." }); continue; }
    if (good.has(number)) { bad.push({ row, why: `Meter ${number} is in this file twice. We kept the first.` }); continue; }
    const email = at(r, "email"), okMail = !email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email); if (!okMail) bad.push({ row, why: `"${email!.slice(0, 60)}" is not a complete email address. We left it out.` });
    const street = at(r, "mail"), town = [at(r, "city"), [at(r, "state"), at(r, "zip")].filter(Boolean).join(" ")].filter(Boolean).join(", "), letters = at(r, "letters");
    good.set(number, Object.fromEntries(Object.entries({ account: at(r, "account"), name: at(r, "name"), service: at(r, "service"), mail: street === undefined ? undefined : [street, town].filter(Boolean).join("\n"), email: okMail ? email : "", phone: at(r, "phone"), letters_only: letters === undefined ? undefined : /^(y|yes|true|1|x)$/i.test(letters) ? 1 : 0 }).filter(([, v]) => v !== undefined).map(([k, v]) => [k, typeof v === "string" ? v.slice(0, 300) : v])));
  }
  if (!good.size) throw new Oops(400, `We can't read any row with these columns.${bad[0] ? ` Row ${bad[0].row}: ${bad[0].why}` : ""}`);
  const had = new Map((db().prepare("select id, number from meter where workspace_id = ?").all(ws.id) as MeterRow[]).map((m) => [m.number, m.id])), fresh = [...good.keys()].filter((k) => !had.has(k)).length; if (fresh) assertRoom(ws.id, "meters", { adding: fresh });
  return db().transaction(() => {
    for (const [number, g] of good) { const id = had.get(number); if (id) ws.data.update("meter", id, g); else ws.data.insert("meter", { number, ...g }); }
    ws.data.insert("arrival", { what: "accounts", name, by_name: ws.userName, rows: good.size, meters: good.size, bad_count: bad.length, bad: JSON.stringify(bad.slice(0, 50)) }); ws.record("accounts.added", name, undefined, many(good.size, "meter"));
    return { meters: good.size, fresh, badCount: bad.length, bad: bad.slice(0, 50), without: [...had.keys()].filter((k) => !good.has(k)).length };
  })();
}

// What needs a person
export const costNow = (s: State, r: Rates | null): number | null => { if (!r) return null; if (s.check.verdict === "running") return costOf(s.check.gallons, s.check.hours, s.usual ?? 0, r); const h = s.high; return h ? costOf(h.extra, (h.end - h.start) / HOUR, s.usual ?? h.usual * 30, r) : null; };
const ago = (t: number, c: Clock) => { const d = local(t, c); return `${weekDay(d.day)}`; };
const WHY = { none: "There is only one reading.", short: "The readings go back less than two days.", gaps: "Too many readings are missing in the last two days.", far: "This meter is read too seldom to show whether water stops.", back: "The register went back. The meter may have been replaced. We need two days of new readings." } as const;
/** Quiet for a while and then on again must not send a new letter: the waiting time counts from the last warning, whatever happened since. */
function place(m: MeterRow, s: State | null, last: NoticeRow | null, set: SetupRow, newest: number, clock: Clock, now: string): { box: Box; kind: Kind | null; says: string } {
  if (!s) return { box: "new", kind: null, says: "No readings have come in for this meter." };
  const kind: Kind | null = s.check.verdict === "running" ? "run" : s.high ? "high" : null, late = newest - s.last;
  if (late > (s.far ? 45 : 3) * DAY) return { box: "stale", kind: null, says: `The last reading is from ${longDay(local(s.last, clock).day)}. We can't tell what happened since.` };
  if (kind) {
    const c = s.check, h = s.high, says = kind === "run" ? (c.always ? `Water has not stopped in all of our readings, which start on ${ago(c.since!, clock)}. At least ${gallons(c.flow)} gallons an hour.` : `Water has not stopped since ${ago(c.since!, clock)}. At least ${gallons(c.flow)} gallons an hour.`) : `Use is ${h!.times.toFixed(1)} times this home's normal, about ${Math.round(h!.now).toLocaleString("en-US")} gallons a day.`;
    if (m.quiet_until && m.quiet_until >= now) return { box: "quiet", kind, says };
    if (last && daysFrom(local(Date.parse(last.created_at) / 60000, clock).day, now) < set.wait) return { box: "told", kind, says };
    return { box: last && last.stopped_t === null ? "again" : "warn", kind, says };
  }
  const c = s.check;
  if (c.verdict === "watch") return { box: "watch", kind: null, says: `No long stop since ${ago(c.since!, clock)}. A small flow, about ${gallons(c.flow)} gallons an hour, may be running. We wait five days with a flow this small, because a busy home can look the same.` };
  if (c.verdict === "blind") return { box: "cant", kind: null, says: c.why === "far" && s.high === null && s.usual !== null ? `${WHY.far} Use is not well above this home's normal.` : WHY[c.why ?? "none"] };
  return { box: "clear", kind: null, says: `Up to ${longDay(local(s.last, clock).day)} we can see the water stop. A flow below about ${gallons(Math.ceil(c.smallest * 10) / 10)} gallons an hour would not show on this meter.` };
}
const lastNotices = (ws: Read) => new Map((db().prepare("select * from notice where workspace_id = ? order by created_at, rowid").all(ws.id) as NoticeRow[]).map((n) => [n.meter_id, n]));
export type Board = { set: SetupRow; clock: Clock; now: string; newest: number | null; meters: Meter[] };
export function board(ws: Read): Board {
  const set = setupOf(ws), clock = clockOf(set), now = today(set), rows = ws.data.list<MeterRow>("meter", { order: "number", limit: ALL }), newest = rows.reduce<number | null>((n, m) => (m.end_t !== null && (n === null || m.end_t > n) ? m.end_t : n), null), last = lastNotices(ws), rates = ratesOf(set);
  return { set, clock, now, newest, meters: rows.map((m) => { const s = m.state ? (JSON.parse(m.state) as State) : null, l = last.get(m.id) ?? null, p = place(m, s, l, set, newest ?? 0, clock, now); return { m, s, last: l, cost: s && p.kind ? costNow(s, rates) : null, ...p }; }) };
}
export const oneMeter = (ws: Read, id: string): { b: Board; x: Meter } => { ws.data.get("meter", id, "That meter"); const b = board(ws); return { b, x: b.meters.find((x) => x.m.id === id)! }; };
const size = (x: Meter) => (x.kind === "run" ? 1e6 + (x.s?.check.flow ?? 0) : (x.s?.high?.extra ?? 0));
export const byNeed = (xs: Meter[]) => [...xs].sort((a, b) => size(b) - size(a));
export function changeMeter(ws: Desk, id: string, g: Patch): MeterRow {
  const old = ws.data.get<MeterRow>("meter", id, "That meter"), { quiet, lettersOnly, ...rest } = g, row: Record<string, unknown> = { ...rest };
  if (quiet !== undefined) { row.quiet_until = quiet?.until ?? null; row.quiet_why = quiet?.why ?? ""; } if (lettersOnly !== undefined) row.letters_only = lettersOnly;
  const before = Object.fromEntries(Object.keys(row).map((k) => [k, old[k as keyof MeterRow]]));
  const now = ws.data.update<MeterRow>("meter", id, row, "That meter"); ws.record(quiet ? "meter.quiet" : quiet === null ? "meter.unquiet" : "meter.changed", old.number, before, Object.fromEntries(Object.keys(row).map((k) => [k, now[k as keyof MeterRow]]))); return now;
}
export function removeMeter(ws: Desk, id: string) { const m = ws.data.remove<MeterRow>("meter", id, "That meter"); ws.record("meter.deleted", m.number); }

// Warnings
export const OLD_DAYS = 7;
const reach = (m: MeterRow, how: How): string | null => (how === "letter" ? (m.mail ? null : "There is no mailing address.") : m.letters_only ? "This account gets letters only." : how === "email" ? (m.email ? null : "There is no email address.") : m.phone.replace(/\D/g, "").length >= 10 ? null : "There is no phone number for texts.");
export const canReach = (m: MeterRow): How[] => (["letter", "email", "text"] as How[]).filter((h) => !reach(m, h));
export const tooOld = (b: Board, s: State) => !s.far && (nowMinute() - s.last) / DAY > OLD_DAYS;
export async function warn(ws: Desk, ids: string[], how: How) {
  if (how === "email" && !env.smtpUrl) throw new Oops(409, "Email is not switched on. Whoever runs this server can add the town's mail server. Until then, send letters.");
  const b = board(ws), by = new Map(b.meters.map((x) => [x.m.id, x])), batch = randomUUID(), skipped: { number: string; why: string }[] = []; let count = 0;
  for (const id of new Set(ids)) {
    const x = by.get(id); if (!x) throw new Oops(404, "That meter was not found."); const { m, s } = x, no = (why: string) => skipped.push({ number: m.number, why });
    if (!s || !x.kind || (x.box !== "warn" && x.box !== "again")) { no(x.box === "told" ? `A warning went out less than ${b.set.wait} days ago.` : x.box === "quiet" ? "This meter is set aside." : "There is nothing to warn about now."); continue; }
    if (tooOld(b, s)) { no(`The last reading is more than ${OLD_DAYS} days old. Add newer readings first.`); continue; }
    const cannot = reach(m, how); if (cannot) { no(cannot); continue; }
    const words = wordsFor(x.kind, how === "text", m, s, b.set, ws.name, b.clock, x.cost), to = how === "letter" ? m.mail : how === "email" ? m.email : m.phone;
    if (how === "email" && (await sendMail({ to, subject: x.kind === "run" ? "Water has not stopped running through your meter" : "Your water use is well above normal", text: `${words}\n\n${ws.name}` })) !== "sent") { no("The mail server did not take the message."); continue; }
    ws.data.insert("notice", { meter_id: m.id, batch, kind: x.kind, how, sent_to: to, words, since_t: x.kind === "run" ? s.check.since : s.high!.start, data_t: s.last, flow: x.kind === "run" ? s.check.flow : null, gallons: x.kind === "run" ? s.check.gallons : s.high!.extra, cost: x.cost, by_name: ws.userName }); count++;
  }
  if (count) ws.record(`warned.${how}`, many(count, "meter")); return { batch: count ? batch : null, count, skipped };
}
export type Sent = NoticeRow & { number: string; name: string; service: string };
export const noticesOf = (ws: Read, where: { batch?: string; meter?: string } = {}): Sent[] => db().prepare(`select n.*, m.number, m.name, m.service from notice n join meter m on m.id = n.meter_id where n.workspace_id = ?${where.batch ? " and n.batch = ?" : ""}${where.meter ? " and n.meter_id = ?" : ""} order by ${where.batch ? "m.number" : "n.created_at desc, m.number"} limit 5000`).all(ws.id, ...[where.batch, where.meter].filter((x): x is string => !!x)) as Sent[];
export function batchOf(ws: Read, id: string): Sent[] { const all = noticesOf(ws, { batch: id }); if (!all.length) throw new Oops(404, "Those warnings were not found."); return all; }
/** Warnings for this meter that somebody said didn't go out. */
export const takenBack = (ws: Read, meter: string) => ws.data.list<BackRow>("notice_back", { where: { meter_id: meter }, desc: true });
/** They no longer count as sent. What they said stays on the meter's page. */
export function dropBatch(ws: Desk, id: string) { const all = batchOf(ws, id); if (all[0]!.how === "email") throw new Oops(409, "These emails were sent. They can't be taken back."); db().transaction(() => { for (const n of all) ws.data.insert("notice_back", { meter_id: n.meter_id, batch: n.batch, how: n.how, sent_to: n.sent_to, words: n.words, by_name: n.by_name, made_at: n.created_at, back_by: ws.userName }); db().prepare("delete from notice where workspace_id = ? and batch = ?").run(ws.id, id); ws.record("warned.undone", many(all.length, "meter")); })(); }
/** What happened after the warnings. We count water that stopped. We don't say that the warning was the reason. */
export function after(ws: Read) {
  const all = noticesOf(ws), run = all.filter((n) => n.kind === "run"), first = new Map<string, Sent>(); for (const n of [...run].reverse()) { const k = `${n.meter_id}|${n.stopped_t ?? "on"}`; if (!first.has(k)) first.set(k, n); }
  const each = [...first.values()], done = each.filter((n) => n.stopped_t !== null), days = done.map((n) => Math.max(0, n.stopped_t! - Date.parse(n.created_at) / 60000) / DAY).sort((a, b) => a - b); return { warned: each.length, stopped: done.length, middle: days.length ? days[Math.floor((days.length - 1) / 2)]! : null, all };
}
/** For owners only: meters that have not moved, and meters whose register went back. */
export function oddMeters(b: Board) {
  const idle = b.meters.filter((x) => x.s && x.s.idle !== null && x.s.last - x.s.idle >= b.set.idle * DAY).sort((a, c) => a.s!.idle! - c.s!.idle!), back = b.meters.filter((x) => x.s && x.s.back !== null && x.s.last - x.s.back <= 30 * DAY), none = b.meters.filter((x) => x.box === "stale" || x.box === "new"); return { idle, back, none };
}
export const runsOf = (ws: Read, m: MeterRow, set: SetupRow) => { const ps = pointsOf(ws, m.id); return ps.length < 2 ? [] : runs(spansOf(m, ps), stepOf(m, ps), rulesOf(set)); };

// Leak credits
/** The day in the town at a saved time. */
export const dayIn = (set: SetupRow, at: string | number) => local((typeof at === "number" ? at : Date.parse(at)) / 60000, clockOf(set)).day;
export const claims = (ws: Read) => ws.data.list<ClaimRow>("claim", { desc: true, limit: ALL });
/** What our own readings say about one bill: its gallons, and what is normal for a bill of that length. */
export function billFor(ws: Read, meter: string, from: string, to: string): { gallons: number | null; usual: number | null; basis: Policy["basis"] | null } {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || Number.isNaN(Date.parse(from)) || Number.isNaN(Date.parse(to)) || to <= from) throw new Oops(400, "A bill must end after it starts.");
  const m = ws.data.get<MeterRow>("meter", meter, "That meter"), set = setupOf(ws), clock = clockOf(set), s = m.state ? (JSON.parse(m.state) as State) : null, ss = spansOf(m, pointsOf(ws, m.id)), far = !!s?.far, at = (d: string) => moment(Date.parse(d) / 60000, clock)!, p = { from: at(from), to: at(to), use: 0 }, all = periodsOf(ws, m, far, clock, ss), basis = policyOf(set)?.basis ?? "average";
  const whole = far ? null : between(ss, p.from, p.to) ?? (() => { const parts = all.filter((x) => x.from >= p.from && x.to <= p.to); return parts.length && parts[0]!.from === p.from && parts.at(-1)!.to === p.to && parts.every((x, i) => !i || parts[i - 1]!.to === x.from) ? parts.reduce((n, x) => n + x.use, 0) : null; })();
  const near = far ? all.find((x) => Math.abs(x.from - p.from) <= 2 * DAY && Math.abs(x.to - p.to) <= 2 * DAY)?.use ?? null : whole, usual = usualFor(all, p, basis);
  return { gallons: near === null ? null : Math.round(near), usual: usual ? Math.round(usual.perDay * daysFrom(from, to)) : null, basis: usual ? basis : null };
}
export function workOut(ws: Read, c: ClaimRow): Decided | null {
  if (c.status !== "open" && c.result) return JSON.parse(c.result) as Decided;
  const set = setupOf(ws), rates = ratesOf(set), policy = policyOf(set); if (!rates || !policy) return null;
  const last = db().prepare("select max(decided_at) at from claim where workspace_id = ? and meter_id = ? and status = 'approved' and id <> ?").get(ws.id, c.meter_id, c.id) as { at: string | null };
  return { rates, policy, credit: credit({ bills: JSON.parse(c.bills) as Bill[], repaired: c.repaired, asked: c.asked, proof: !!c.proof, last: last.at ? dayIn(set, last.at) : null }, policy, rates) };
}
export function addClaim(ws: Desk, g: ClaimIn): ClaimRow { const m = ws.data.get<MeterRow>("meter", g.meter, "That meter"), c = ws.data.insert<ClaimRow>("claim", { meter_id: m.id, bills: JSON.stringify([...g.bills].sort((a, b) => (a.from < b.from ? -1 : 1))), repaired: g.repaired, asked: g.asked, proof: g.proof || !!g.file, file_id: g.file ? getFile(ws.id, g.file).id : null, note: g.note, by_name: ws.userName }); ws.record("credit.asked", m.number); return c; }
export function decide(ws: Desk, id: string, yes: boolean, reason: string): ClaimRow {
  const c = ws.data.get<ClaimRow>("claim", id, "That request"); if (c.status !== "open") throw new Oops(409, "This request was decided already.");
  const d = workOut(ws, c); if (yes && !d) throw new Oops(409, "Type in the town's rates and credit policy first."); if (yes && d!.credit.misses.length && !reason) throw new Oops(400, "This request doesn't meet the policy. Write why you approve it anyway."); if (!yes && !reason) throw new Oops(400, "Write why, so you can tell the customer.");
  const m = ws.data.get<MeterRow>("meter", c.meter_id), now = ws.data.update<ClaimRow>("claim", id, { status: yes ? "approved" : "declined", result: d ? JSON.stringify(d) : "", total: yes ? d!.credit.total : 0, reason, decided_by: ws.userName, decided_at: new Date().toISOString() }); ws.record(yes ? "credit.approved" : "credit.declined", m.number, undefined, yes ? now.total : reason); return now;
}
export const DECIDED = "An owner has decided about this request.";
export function removeClaim(ws: Desk & Pick<Workspace, "role">, id: string) { const c = ws.data.get<ClaimRow>("claim", id, "That request"); if (c.status === "approved") throw new Oops(409, "An approved credit stays in the record."); assertCanDelete(ws, c, DECIDED); ws.data.remove("claim", id); /* Another request may hold the same bill. */ if (c.file_id && !fileInUse(ws.id, c.file_id)) try { deleteFile(ws.id, c.file_id); } catch { /* gone already */ } ws.record("credit.deleted", ws.data.get<MeterRow>("meter", c.meter_id).number, { status: c.status, asked: c.asked, bills: JSON.parse(c.bills), reason: c.reason, decided_by: c.decided_by, decided_at: c.decided_at, by_name: c.by_name }); }
export type { Credit };
export const upTo = (t: number, c: Clock) => { const x = local(t, c), h = +x.time.slice(0, 2); return `${shortDay(x.day)}, ${h % 12 || 12}:${x.time.slice(3)} ${h < 12 ? "am" : "pm"}`; };
