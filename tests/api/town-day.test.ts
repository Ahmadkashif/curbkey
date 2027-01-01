import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, test, vi } from "vitest";
import { db } from "@/server/db";
import { scoped } from "@/server/scoped";
import { type Person, signUp } from "./helpers";
import { accountsFile } from "./town";

const server = vi.hoisted(() => ({ ws: null as unknown }));
vi.mock("@/server/page", () => ({ pageWorkspace: async () => server.ws }));

const RATES = { base: 10, tiers: [{ upTo: null, price: 10 }], sewer: 5, sewerFixed: false }, POLICY = { basis: "average", trigger: 2, water: 50, sewer: 100, bills: 2, every: 1, days: 0, proof: false, cap: 0 };
const bytes = async (r: Response) => new Uint8Array(await r.arrayBuffer());
const text = async (b: Uint8Array) => { const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs"), doc = await getDocument({ data: b, useSystemFonts: false }).promise, out: string[] = []; for (let n = 1; n <= doc.numPages; n++) out.push((await (await doc.getPage(n)).getTextContent()).items.map((i) => ("str" in i ? i.str : "")).join(" ")); return out.join(" ").replace(/\s+/g, " "); };
const name = (r: Response) => r.headers.get("content-disposition") ?? "";
const town = async (zone: string) => {
  const p = await signUp(); await p.ok("PUT", "/api/setup", { zone, phone: "", address: "", wait: 30, strong: 0, keep: 70, idle: 45 }); await p.ok("PUT", "/api/rates", RATES); await p.ok("PUT", "/api/policy", POLICY); await p.ok("POST", "/api/accounts", accountsFile(["71,Pat Doe,1 Elm St,1 Elm St,,,"]));
  return { p, meter: (await p.ok("GET", "/api/meters")).meters[0].id as string };
};
const ask = async (p: Person, meter: string, asked: string) => `/api/credits/${(await p.ok("POST", "/api/credits", { meter, bills: [{ from: "2026-11-01", to: "2026-12-01", gallons: 9000, usual: 3000 }], repaired: null, asked, proof: false, note: "", file: null })).id}`;
afterEach(() => { vi.useRealTimers(); });

// 8 in the evening in Kansas and 3 in the afternoon in Hawaii. In UTC the next day has begun.
test.each(["America/New_York", "America/Chicago", "America/Los_Angeles", "Pacific/Honolulu"])("%s: a decision counts from the day in the town", async (zone) => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-01-15T02:00:00Z") });
  const { p, meter } = await town(zone), first = await ask(p, meter, "2027-01-14"); await p.ok("PUT", first, { yes: true, reason: "" });
  const paper = async (url: string) => text(await bytes(await p.get(`${url}/pdf`)));
  expect(await paper(first)).toContain("on January 14, 2027.");
  // One credit a month: February 13 is too early and February 14 is the first day.
  const early = await paper(await ask(p, meter, "2027-02-13")); expect(early).toContain("There was a credit on 2027-01-14"); expect(await paper(await ask(p, meter, "2027-02-14"))).toContain("meets every rule");
});
test("files are named after the day in the town", async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-01-15T02:00:00Z") });
  const { p } = await town("America/Chicago"); expect(name(await p.get("/api/workspace/export"))).toContain("2027-01-14");
});
test.each([["America/Chicago", "2027-01-14 20:00"], ["Pacific/Honolulu", "2027-01-14 16:00"]])("%s: the history shows the time in the town", async (zone, shown) => {
  const { p } = await town(zone); db().prepare("update audit set at = '2027-01-15T02:00:00.000Z' where workspace_id = ?").run(p.ws);
  server.ws = { id: p.ws, role: "owner", data: scoped(p.ws) };
  const { default: Page } = await import("@/app/app/history/page"), html = renderToStaticMarkup(createElement("div", null, await Page()));
  expect(html).toContain(`>${shown}</time>`); expect(html).not.toContain("UTC");
});
