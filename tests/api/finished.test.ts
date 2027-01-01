import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { db } from "@/server/db";
import { join, type Person, signUp, upload } from "./helpers";
import { accountsFile, readingsFile } from "./town";

const team = async () => { const o = await signUp(); return { o, m: await join(o) }; };
const meter = async (o: Person) => { await o.ok("POST", "/api/readings", readingsFile(["71"], { leak: 9 })); await o.ok("POST", "/api/accounts", accountsFile(["71,Pat Doe,1 Elm St,1 Elm St,,,"])); return (await o.ok("GET", "/api/meters")).meters[0].id as string; };
const ask = async (p: Person, id: string, file: string | null = null) => `/api/credits/${(await p.ok("POST", "/api/credits", { meter: id, bills: [{ from: "2026-03-01", to: "2026-04-01", gallons: 9000, usual: 3000 }], repaired: "2026-04-02", asked: "2026-04-10", proof: false, note: "", file })).id}`;
async function refused(m: Person, url: string) { const r = await m.call("DELETE", url); expect([r.status, (await r.json()).error]).toEqual([403, expect.stringMatching(/^An owner has decided about this request\. Only an owner can delete it\. Ask person\d+\.$/)]); }

test("a member can delete a request nobody has decided about", async () => {
  const { o, m } = await team(); await m.ok("DELETE", await ask(m, await meter(o)));
});
test("a declined request and its receipt can only be deleted by an owner, and the history keeps the decision", async () => {
  const { o, m } = await team(), id = await meter(o), file = (await m.ok("POST", "/api/files", upload("bill.txt", "Plumber, 88 dollars"))).file.id, url = await ask(m, id, file); await o.ok("PUT", url, { yes: false, reason: "Too late" }); await refused(m, url);
  expect((await m.get(`/api/files/${file}`)).status).toBe(200); await o.ok("DELETE", url); const h = db().prepare("select subject, before from audit where workspace_id = ? and action = 'credit.deleted'").get(o.ws) as { subject: string; before: string }; expect(h.subject).toBe("71"); expect(JSON.parse(h.before)).toMatchObject({ status: "declined", reason: "Too late", decided_by: o.email.split("@")[0], asked: "2026-04-10" });
});
test("letters that didn't go out stop counting, and their words stay with who and when", async () => {
  const { o, m } = await team(), id = await meter(o), { batch } = await o.ok("POST", "/api/notices", { meters: [id], how: "letter" }), sent = (await m.ok("GET", "/api/notices")).notices[0]; await m.ok("DELETE", `/api/notices/${batch}`); expect((await m.ok("GET", "/api/notices")).notices).toEqual([]);
  expect(db().prepare("select meter_id, batch, how, sent_to, words, by_name, made_at, back_by from notice_back where workspace_id = ?").all(o.ws)).toEqual([{ meter_id: id, batch, how: "letter", sent_to: "1 Elm St", words: sent.words, by_name: o.email.split("@")[0], made_at: sent.created_at, back_by: m.email.split("@")[0] }]); expect((await m.ok("GET", "/api/meters")).meters[0].box).toBe("warn");
});
test("requests decided before this change get the mark too", async () => {
  const { o, m } = await team(), id = await meter(o), done = await ask(m, id), free = await ask(m, id); await o.ok("PUT", done, { yes: false, reason: "Too late" });
  const d = db(); for (const t of ["claim_decided", "claim_added"]) d.exec(`drop trigger ${t}`); d.exec("drop table notice_back; alter table claim drop column finished_at"); d.exec(readFileSync("migrations/0101_finished.sql", "utf8")); await refused(m, done); await m.ok("DELETE", free);
});
