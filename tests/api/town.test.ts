import { readFileSync } from "node:fs";
import { createServer } from "node:net";
import { strFromU8 } from "fflate";
import { expect, test } from "vitest";
import { local } from "@/engine/clock";
import { readXlsx } from "@/engine/table";
import { purge } from "@/product/desk";
import { DEFAULTS, oddWords } from "@/product/letters";
import { db } from "@/server/db";
import { Browser, join, type Person, pdf, signUp, upload } from "./helpers";
import { accountsFile, clockText, lastHour, readingsFile, rowsFor, sheet } from "./town";

const meters = async (p: Person) => new Map(((await p.ok("GET", "/api/meters")).meters as { id: string; number: string; box: string; says: string; cost: number | null }[]).map((m) => [m.number, m]));
const one = async (p: Person, number: string) => (await meters(p)).get(number)!;
const who = (n: string, email = `h${n}@example.com`, phone = "620-555-0142", only = "") => `${n},Ada Sample,${n} Alder Way,"${n} Alder Way, Sampleton",${email},${phone},${only}`;
const RATES = { base: 10, tiers: [{ upTo: 2000, price: 5 }, { upTo: null, price: 10 }], sewer: 5, sewerFixed: false }, POLICY = { basis: "average", trigger: 2, water: 50, sewer: 100, bills: 2, every: 24, days: 60, proof: true, cap: 500 };
const texts = async (b: Uint8Array) => { const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs"), doc = await getDocument({ data: new Uint8Array(b), useSystemFonts: false }).promise, out: string[] = []; for (let n = 1; n <= doc.numPages; n++) out.push((await (await doc.getPage(n)).getTextContent()).items.map((i) => ("str" in i ? i.str : "")).join(" ").replace(/\s+/g, " ")); return out; };
const bytes = async (r: Response) => new Uint8Array(await r.arrayBuffer());

test("a file of readings shows which meters have not stopped, and what the water costs", async () => {
  const p = await signUp(); await p.ok("PUT", "/api/rates", RATES);
  await p.ok("POST", "/api/readings", readingsFile(["1", "2"], { leak: 9 })); await p.ok("POST", "/api/readings", readingsFile(["3"], {}));
  const m = await meters(p); expect([...m.values()].map((x) => x.box)).toEqual(["warn", "warn", "clear"]); expect(m.get("1")!.says).toMatch(/^Water has not stopped since \w+day, \w+ \d+\. At least 9 gallons an hour\.$/); expect(m.get("1")!.cost).toBeGreaterThan(5); expect(m.get("3")!.says).toContain("we can see the water stop"); expect(m.get("3")!.cost).toBeNull();
});
test("the same file twice changes nothing, and overlapping files join up", async () => {
  const p = await signUp(), rows = rowsFor(["1"], { leak: 9 }), sum = () => db().prepare("select day, points from reading where workspace_id = ? order by day").all(p.ws);
  await p.ok("POST", "/api/readings", sheet(rows.slice(0, 500))); await p.ok("POST", "/api/readings", sheet(rows.slice(400))); const whole = sum(), said = (await one(p, "1")).says; await p.ok("POST", "/api/readings", sheet(rows)); expect(sum()).toEqual(whole); expect((await one(p, "1")).says).toBe(said); expect((await one(p, "1")).box).toBe("warn");
});
test("looking at a file saves nothing, and an odd unit is asked about", async () => {
  const p = await signUp(), files = (o = {}) => readingsFile(["1", "2", "3", "4"], { more: { unit: "kgal" }, ...o });
  const look = await p.ok("POST", "/api/readings", files({ look: true })); expect(look).toMatchObject({ meters: 4, fresh: 4, badCount: 0 }); expect(look.perDay).toBeGreaterThan(10_000); expect(look.better[0].unit).toBe("gal"); expect((await meters(p)).size).toBe(0);
  const no = await p.post("/api/readings", files()); expect([no.status, (await no.json()).code]).toEqual([409, "unit"]); await p.ok("POST", "/api/readings", files({ sure: true })); expect((await meters(p)).size).toBe(4);
  // From now on another unit for the same meters is refused: it would look like four new meters.
  const mix = await p.post("/api/readings", readingsFile(["1"])); expect([mix.status, (await mix.json()).error]).toEqual([409, expect.stringContaining("thousands of gallons")]);
  await p.ok("DELETE", "/api/readings"); await p.ok("POST", "/api/readings", readingsFile(["1"], { leak: 9 })); expect((await one(p, "1")).box).toBe("warn");
});
test("rows we can't read are counted and named, never dropped quietly", async () => {
  const p = await signUp(), out = await p.ok("POST", "/api/readings", sheet([...rowsFor(["1"]), "1,soon,5", ",2026-01-01 01:00,7", `1,${clockText(lastHour())},broken`])); expect(out.badCount).toBe(3); expect(out.bad.map((b: { why: string }) => b.why)).toEqual(['We can\'t read the date "soon".', "There is no meter number.", '"broken" is not a number.']);
  const none = await p.post("/api/readings", sheet(["1,x,y"])); expect([none.status, (await none.json()).error]).toEqual([400, expect.stringContaining("can't read any row")]); expect((await p.post("/api/readings", upload("a.csv", "x"))).status).toBe(400);
});
test("missing, daily and late readings never read as fine", async () => {
  const p = await signUp(), rows = rowsFor(["1", "2", "3", "4"]), late = rowsFor(["4"], { leak: 9 }), of = (n: string) => (n === "4" ? late : rows).filter((r) => r.startsWith(`${n},`)), n = of("1").length;
  await p.ok("POST", "/api/readings", sheet([...of("1").filter((_, i) => i < n - 44 || i === n - 1), ...of("2").filter((_, i) => i % 24 === (n - 1) % 24), ...of("3").slice(0, n - 24 * 9), ...of("4").slice(-12)]));
  const m = await meters(p); expect(["1", "2", "3", "4"].map((k) => m.get(k)!.box)).toEqual(["cant", "cant", "stale", "cant"]); expect(m.get("1")!.says).toContain("missing"); expect(m.get("3")!.says).toContain("can't tell"); expect(m.get("4")!.says).toContain("less than two days");
});
test("a letter for each account holder, with their own words in the PDF", async () => {
  const p = await signUp("Town of Tests"); await p.ok("PUT", "/api/rates", RATES); await p.ok("POST", "/api/readings", readingsFile(["11", "12", "13"], { leak: 9 })); await p.ok("POST", "/api/accounts", accountsFile([who("11"), who("12").replace("Ada Sample", "Zoë Łuk 王")]));
  const m = await meters(p), out = await p.ok("POST", "/api/notices", { meters: ["11", "12", "13"].map((n) => m.get(n)!.id), how: "letter" }); expect(out).toMatchObject({ count: 2, skipped: [{ number: "13", why: "There is no mailing address." }] });
  const res = await p.get(`/api/notices/${out.batch}`); expect(res.headers.get("content-type")).toBe("application/pdf"); const pages = await texts(await bytes(res)); expect(pages).toHaveLength(2);
  expect(pages[0]).toContain("Town of Tests"); expect(pages[0]).toContain("Water has not stopped running through the meter at 11 Alder Way since"); expect(pages[0]).toContain("At least 9 gallons an hour"); expect(pages[0]).toMatch(/costs about \$\d/); expect(pages[0]).toContain("If you rent this home to someone"); expect(pages[1]).toContain("Zoë Luk ?"); for (const x of pages) expect(x).not.toMatch(/\bleak\b|empty|vacant|\{|undefined|null|NaN/i);
  expect((await one(p, "11")).box).toBe("told"); const again = await p.ok("POST", "/api/notices", { meters: [m.get("11")!.id], how: "letter" }); expect(again).toMatchObject({ batch: null, count: 0 }); expect(again.skipped[0].why).toContain("less than 30 days");
  await p.ok("DELETE", `/api/notices/${out.batch}`); expect((await one(p, "11")).box).toBe("warn");
});
test("water that stops and starts again does not send a second letter inside the waiting time", async () => {
  const p = await signUp(), on = (from: number, to: number) => (h: number) => [{ from: h - from, to: h - to, flow: 9 }], day = 24;
  await p.ok("POST", "/api/readings", readingsFile(["21"], { days: 40, ago: 5 * day, extras: on(5 * day, 0) })); await p.ok("POST", "/api/accounts", accountsFile([who("21")])); const id = (await one(p, "21")).id, first = await p.ok("POST", "/api/notices", { meters: [id], how: "letter" }); expect(first.count).toBe(1);
  // The same home with five more days: the water stopped for two of them and then ran again for almost three.
  await p.ok("POST", "/api/readings", sheet(rowsFor(["21"], { days: 45, extras: (h) => [{ from: h - 10 * day, to: h - 5 * day, flow: 9 }, { from: h - 70, to: h, flow: 9 }] })));
  const n = (await p.ok("GET", "/api/notices")).notices[0]; expect(n.stopped_t).toBeGreaterThan(0); expect(Math.abs(n.stopped_t - (lastHour() - 5 * day * 60))).toBeLessThan(26 * 60); expect(await one(p, "21")).toMatchObject({ box: "told" }); expect((await p.ok("POST", "/api/notices", { meters: [id], how: "letter" })).count).toBe(0);
  db().prepare("update notice set created_at = ? where workspace_id = ?").run(new Date(Date.now() - 31 * 86400_000).toISOString(), p.ws); expect((await one(p, "21")).box).toBe("warn");
});
test("email goes out only through the town's own mail server", async () => {
  const p = await signUp("Town of Tests"); await p.ok("POST", "/api/readings", readingsFile(["31", "32", "33"], { leak: 9 })); await p.ok("POST", "/api/accounts", accountsFile([who("31"), who("32", "h32@example.com", "620-555-0142", "yes"), who("33", "")]));
  const m = await meters(p), ids = ["31", "32", "33"].map((n) => m.get(n)!.id), off = await p.post("/api/notices", { meters: ids, how: "email" }); expect([off.status, (await off.json()).error]).toEqual([409, expect.stringContaining("not switched on")]); expect((await one(p, "31")).box).toBe("warn");
  let got = "", refuse = false; const server = createServer((s) => { let data = false; s.write("220 test\r\n"); s.on("data", (d) => { const t = d.toString(); if (data) { got += t; if (/\r\n\.\r\n$/.test(got)) { data = false; s.write("250 ok\r\n"); } return; } for (const l of t.split("\r\n").filter(Boolean)) { if (/^EHLO/i.test(l)) s.write("250 test\r\n"); else if (/^RCPT/i.test(l)) s.write(refuse ? "550 no such person\r\n" : "250 ok\r\n"); else if (/^DATA/i.test(l)) { data = true; s.write("354 go\r\n"); } else if (/^QUIT/i.test(l)) { s.write("221 bye\r\n"); s.end(); } else s.write("250 ok\r\n"); } }); });
  await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok)); process.env.SMTP_URL = `smtp://127.0.0.1:${(server.address() as { port: number }).port}`;
  try {
    refuse = true; expect(await p.ok("POST", "/api/notices", { meters: [ids[0]], how: "email" })).toMatchObject({ count: 0, skipped: [{ why: "The mail server did not take the message." }] }); expect((await one(p, "31")).box).toBe("warn");
    refuse = false; got = ""; const out = await p.ok("POST", "/api/notices", { meters: ids, how: "email" }); expect(out.count).toBe(1); expect(out.skipped.map((x: { why: string }) => x.why)).toEqual(["This account gets letters only.", "There is no email address."]); expect(got).toContain("To: h31@example.com"); expect(got.replace(/=\r\n/g, "")).toContain("Water has not stopped running"); expect((await p.call("DELETE", `/api/notices/${out.batch}`)).status).toBe(409);
  } finally { delete process.env.SMTP_URL; server.close(); }
});
test("texts come as a file for the town's own service, with a way to stop them", async () => {
  const p = await signUp("Town of Tests"); await p.ok("POST", "/api/readings", readingsFile(["41"], { leak: 9 })); await p.ok("POST", "/api/accounts", accountsFile([who("41")])); const out = await p.ok("POST", "/api/notices", { meters: [(await one(p, "41")).id], how: "text" }), file = strFromU8(await bytes(await p.get(`/api/notices/${out.batch}`)));
  expect(file.split("\r\n")[1]).toMatch(/^6205550142,"?Town of Tests: Water has not stopped running through the meter at 41 Alder Way since .*Reply STOP to get no more texts\."?,Ada Sample,41$/);
});
test("a town's own letter can't say that a home is empty or that there is a leak", async () => {
  const p = await signUp(), put = async (over: object) => { const r = await p.call("PUT", "/api/letters", { ...DEFAULTS, ...over }); return r.ok ? "ok" : ((await r.json()).error as string); }; for (const [k, v] of Object.entries(DEFAULTS)) expect([k, oddWords(k as "run", v)]).toEqual([k, null]);
  for (const x of ["Your home seems empty.", "Nobody is home.", "You may be away.", "The house is vacant.", "It looks like you are out of town."]) expect([x, await put({ run: `{address} {since} ${x}` })]).toEqual([x, expect.stringContaining("Don't write that a home seems empty")]);
  for (const x of ["You have a leak.", "You may have a leak.", "Your toilet is leaking.", "There is a leak.", "You probably have a water leak."]) expect([x, await put({ high: `{address} ${x}` })]).toEqual([x, expect.stringContaining("Don't write that there is a leak")]);
  expect(await put({ run: "{address} {since} {salary}" })).toContain("We don't know {salary}"); expect(await put({ runText: "{address} water runs" })).toContain("STOP"); expect(await put({ run: "Hello" })).toContain("{address}"); expect(await put({ run: "Dear {name}, the water at {address} runs {since}. You can ask for our leak credit." })).toBe("ok");
});
test("the hours are deleted after the town's days, and the months stay", async () => {
  const p = await signUp(); await p.ok("POST", "/api/readings", readingsFile(["51"], { days: 160 })); const days = () => (db().prepare("select min(day) a, count(*) n from reading where workspace_id = ?").get(p.ws) as { a: number; n: number }), now = Math.floor(Date.now() / 86400_000), months = () => db().prepare("select month, gallons, known from month where workspace_id = ? order by month").all(p.ws) as { month: string; gallons: number; known: number }[];
  expect(now - days().a).toBeLessThanOrEqual(90); const before = months(); expect(before.length).toBeGreaterThanOrEqual(5); expect(before.filter((m) => m.known > 0.99).length).toBeGreaterThanOrEqual(4);
  const s = { zone: "America/Chicago", phone: "", address: "", wait: 30, strong: 0, keep: 70, idle: 45 }; await p.ok("PUT", "/api/setup", s); expect(now - days().a).toBeLessThanOrEqual(70); expect(months()).toEqual(before);
  // Old rows go even when nobody signs in or adds a file.
  db().prepare("insert into reading (id, workspace_id, meter_id, day, points) select 'old', workspace_id, id, ?, '[]' from meter where workspace_id = ?").run(now - 200, p.ws); expect(purge()).toBe(1); expect((await p.call("PUT", "/api/setup", { ...s, keep: 30 })).status).toBe(400); expect((await p.call("PUT", "/api/setup", { ...s, zone: "America/Denver" })).status).toBe(409);
});
test("meters read by the month say only that use is well above normal", async () => {
  const p = await signUp(), rows: string[] = [], end = lastHour(); let v = 1000; for (let k = 13; k >= 0; k--) { rows.push(`61,${local(end - k * 30 * 1440, { zone: "America/Chicago", dst: "change" }).day},${v}`); v += k === 1 ? 12_000 : 3000; }
  await p.ok("POST", "/api/readings", sheet(rows)); const m = await one(p, "61"); expect(m).toMatchObject({ box: "warn", kind: "high" }); expect(m.says).toMatch(/^Use is 4\.0 times this home's normal/); await p.ok("POST", "/api/accounts", accountsFile([who("61")])); const out = await p.ok("POST", "/api/notices", { meters: [m.id], how: "letter" }), page = (await texts(await bytes(await p.get(`/api/notices/${out.batch}`))))[0]!; expect(page).toContain("well above this home's normal"); expect(page).not.toMatch(/not stopped|\bleak/i);
  db().prepare("select count(*) n from reading where workspace_id = ?").get(p.ws); expect((db().prepare("select count(*) n from reading where workspace_id = ?").get(p.ws) as { n: number }).n).toBe(14);
});
test("a file sent by a program uses the saved columns, and a changed file is refused out loud", async () => {
  const p = await signUp(); expect((await p.post("/api/inbox/key")).status).toBe(409); await p.ok("POST", "/api/readings", readingsFile(["71"], { days: 20, ago: 48 })); const { key } = await p.ok("POST", "/api/inbox/key"), { POST } = await import("@/app/api/inbox/route");
  const send = (body: string, k = key) => POST(new Request(`${process.env.APP_URL}/api/inbox`, { method: "POST", headers: { authorization: `Bearer ${k}`, "x-file-name": "nightly.csv", "x-forwarded-for": "10.9.0.1" }, body })), rows = rowsFor(["71"], { leak: 9 });
  expect(JSON.stringify(db().prepare("select * from setup").all())).not.toContain(key); const ok = await send(["Meter,Read Time,Reading", ...rows].join("\n")); expect([ok.status, await ok.json()]).toEqual([200, { rows: rows.length, meters: 1, newMeters: 0, leftOut: 0 }]); expect((await one(p, "71")).box).toBe("warn");
  // The columns moved: found again by their names. A column that is gone is refused, and the town can see it.
  expect((await send(["Reading,Meter,Read Time", ...rows.map((r) => { const [a, b, c] = r.split(","); return [c, a, b].join(","); })].join("\n"))).status).toBe(200); const bad = await send(["Meter,When,Reading", ...rows].join("\n")); expect([bad.status, (await bad.json()).error]).toEqual([409, expect.stringContaining('"Read Time" is missing')]); expect(db().prepare("select refused from arrival where workspace_id = ? and refused <> ''").all(p.ws)).toHaveLength(1);
  expect((await send("x", `ck_${"a".repeat(32)}`)).status).toBe(401); await p.ok("DELETE", "/api/inbox/key"); expect((await send("x")).status).toBe(401);
});
test("a leak credit follows the town's own policy, and only an owner can approve it", async () => {
  const o = await signUp("Town of Tests"), m = await join(o); await o.ok("PUT", "/api/rates", RATES); await o.ok("PUT", "/api/policy", POLICY); await o.ok("POST", "/api/accounts", accountsFile([who("81")])); const meter = (await one(o, "81")).id, { file } = await m.ok("POST", "/api/files", upload("receipt.pdf", pdf));
  const ask = (over = {}) => m.ok("POST", "/api/credits", { meter, bills: [{ from: "2026-03-01", to: "2026-04-01", gallons: 9000, usual: 3000 }], repaired: "2026-04-02", asked: "2026-04-10", proof: false, note: "", file: file.id, ...over }), { id } = await ask();
  // By hand: 9,000 costs 10 + 70 = 80, 3,000 costs 10 + 10 = 20. Extra water 60, half is 30. Extra sewer 6 x 5 = 30, all of it. 60 dollars.
  expect((await m.call("PUT", `/api/credits/${id}`, { yes: true, reason: "" })).status).toBe(403); const page = (await texts(await bytes(await m.get(`/api/credits/${id}/pdf`)))).join(" "); expect(page).toContain("$60.00"); expect(page).toContain("meets every rule"); expect(page).toContain("Not decided yet"); await o.ok("PUT", `/api/credits/${id}`, { yes: true, reason: "" });
  expect((await o.call("PUT", `/api/credits/${id}`, { yes: false, reason: "x" })).status).toBe(409); expect((await o.call("DELETE", `/api/credits/${id}`)).status).toBe(409); const list = (await o.ok("GET", "/api/credits")).credits; expect([list[0].total, list[0].status]).toEqual([60, "approved"]);
  // The rates change later. A decided credit keeps its own working.
  await o.ok("PUT", "/api/rates", { ...RATES, sewer: 50 }); expect((await texts(await bytes(await o.get(`/api/credits/${id}/pdf`)))).join(" ")).toContain("$60.00");
  const again = await ask({ file: null, bills: [{ from: "2026-05-01", to: "2026-06-01", gallons: 4000, usual: 3000 }] }), no = await o.call("PUT", `/api/credits/${again.id}`, { yes: true, reason: "" }); expect([no.status, (await no.json()).error]).toEqual([400, expect.stringContaining("doesn't meet the policy")]); expect((await o.call("PUT", `/api/credits/${again.id}`, { yes: false, reason: "" })).status).toBe(400); await o.ok("PUT", `/api/credits/${again.id}`, { yes: false, reason: "Too small." });
});
test("members can't change rules, delete readings or see which registers have not moved", async () => {
  const o = await signUp(), m = await join(o); await o.ok("POST", "/api/readings", readingsFile(["91"], { off: true })); const id = (await one(m, "91")).id;
  for (const [method, url, body] of [["PUT", "/api/setup", {}], ["PUT", "/api/rates", RATES], ["PUT", "/api/policy", POLICY], ["PUT", "/api/letters", DEFAULTS], ["DELETE", "/api/readings"], ["POST", "/api/inbox/key", {}], ["DELETE", "/api/inbox/key"], ["DELETE", `/api/meters/${id}`]] as const) expect([url, (await m.call(method, url, body)).status]).toEqual([url, 403]);
  expect((await o.ok("GET", `/api/meters/${id}`)).meter.s.idle).toBeGreaterThan(0); const seen = await m.ok("GET", `/api/meters/${id}`); expect(seen.meter.s.idle).toBeUndefined(); expect(JSON.stringify(seen)).not.toContain('"state"');
  const book = readXlsx(await bytes(await m.get("/api/list")))[0]!.rows, says = JSON.stringify(book); expect(says).not.toMatch(/empty|vacant|not moved|no use|nobody/i); expect(book[1]![5]).toContain("we can see the water stop");
});
test("bills are worked out from our own readings", async () => {
  const p = await signUp(); await p.ok("PUT", "/api/policy", POLICY); await p.ok("POST", "/api/readings", readingsFile(["95"], { days: 200 })); const m = await one(p, "95"), rows = db().prepare("select month, gallons, known from month where workspace_id = ? order by month").all(p.ws) as { month: string; gallons: number; known: number }[], whole = rows.filter((r) => r.known > 0.99), last = whole.at(-1)!, next = new Date(Date.UTC(+last.month.slice(0, 4), +last.month.slice(5), 1)).toISOString().slice(0, 10);
  const b = await p.ok("GET", `/api/meters/${m.id}/bill?from=${last.month}-01&to=${next}`); expect(Math.abs(b.gallons - last.gallons)).toBeLessThanOrEqual(1); const mean = whole.slice(0, -1).reduce((n, r) => n + r.gallons, 0) / whole.slice(0, -1).length; expect(Math.abs(b.usual - mean) / mean).toBeLessThan(0.05); expect((await p.get(`/api/meters/${m.id}/bill?from=2026-01-01&to=2025-01-01`)).status).toBe(400);
});
test("the sample town fills every box, and says that it is made up", async () => {
  const s = new Browser(); await s.ok("POST", "/api/sample"); const all = (await s.ok("GET", "/api/meters")).meters as { box: string; number: string }[], boxes = new Set(all.map((x) => x.box)); expect([...boxes].sort()).toEqual(["again", "cant", "clear", "quiet", "stale", "told", "warn", "watch"]); const { notices } = await s.ok("GET", "/api/notices"); expect(notices.some((n: { stopped_t: number | null }) => n.stopped_t)).toBe(true); for (const n of notices) expect(n.sent_to).toMatch(/KS 00000$/);
  for (const f of ["sample-readings.csv", "sample-accounts.csv"]) expect((await s.get(`/api/samples/${f}`)).status).toBe(200); expect((await s.get("/api/samples/..%2Fpackage.json")).status).toBe(404);
});
test("no screen, letter or file has words that say a home is empty", () => {
  const files = import.meta.glob("../../src/{app,client,product}/**/*.{ts,tsx}", { query: "?raw", import: "default", eager: true }) as Record<string, string>; expect(Object.keys(files).length).toBeGreaterThan(20);
  for (const [f, text] of Object.entries(files)) if (!f.endsWith("letters.ts") && !f.includes("(site)")) expect([f, /\b(vacant|unoccupied|nobody (is|was|lives)|seems? empty|away from home)\b/i.exec(text)?.[0] ?? null]).toEqual([f, null]); expect(readFileSync("src/product/letters.ts", "utf8")).toContain("NEVER");
});
