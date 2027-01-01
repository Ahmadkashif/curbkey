// Letters and credit worksheets as PDF, and the lists as files.
import { PDFDocument, type PDFFont, type PDFPage, rgb, StandardFonts } from "pdf-lib";
import { type Clock, local } from "../engine/clock.ts";
import { type Cell, writeXlsx } from "../engine/table.ts";
import type { Board, Sent } from "./desk.ts";
import { BOXES, type ClaimRow, type Decided, type Meter, type MeterRow, type SetupRow } from "./types.ts";
import { csv, gallons, longDay, many, money } from "./words.ts";

const W = 612, H = 792, M = 72, INK = rgb(0.08, 0.13, 0.17), SOFT = rgb(0.35, 0.4, 0.44), RULE = rgb(0.7, 0.75, 0.78);
/** The built-in letters of a PDF know Western European signs only. A letter loses its accent before it turns into a question mark. */
const ODD: Record<string, string> = { Ł: "L", ł: "l", Đ: "D", đ: "d", ı: "i", Ħ: "H", ħ: "h", Ŧ: "T", ŧ: "t", "\u2010": "-", "\u2011": "-", "\u2212": "-" };
export function plain(font: PDFFont, text: string): string {
  return [...text.normalize("NFC").replace(/[^\S\n]+/g, " ")].map((c) => { for (const t of [c, c.normalize("NFD").replace(/\p{M}/gu, ""), ODD[c] ?? ""]) { try { font.encodeText(t); if (t) return t; } catch { /* next */ } } return "?"; }).join("");
}
function wrap(font: PDFFont, size: number, wide: number, text: string): string[] {
  const out: string[] = []; let line = "";
  for (let w of plain(font, text).trim().split(" ")) {
    while (font.widthOfTextAtSize(w, size) > wide) { let n = w.length; while (n > 1 && font.widthOfTextAtSize(w.slice(0, n), size) > wide) n--; if (line) out.push(line); out.push(w.slice(0, n)); w = w.slice(n); line = ""; }
    const next = line ? `${line} ${w}` : w; if (font.widthOfTextAtSize(next, size) > wide) { out.push(line); line = w; } else line = next;
  }
  if (line) out.push(line); return out;
}
async function start(title: string) {
  const pdf = await PDFDocument.create(), font = await pdf.embedFont(StandardFonts.Helvetica), bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  pdf.setTitle(title); pdf.setCreator("Curbkey"); pdf.setProducer("Curbkey"); pdf.setLanguage("en-US"); return { pdf, font, bold };
}
const save = async (pdf: PDFDocument) => new Uint8Array(await pdf.save()) as Uint8Array<ArrayBuffer>;
/** One letter for each account holder, each on its own page. The address sits where a number 10 window envelope shows it. */
export async function lettersPdf(all: Sent[], town: string, set: SetupRow): Promise<Uint8Array<ArrayBuffer>> {
  const { pdf, font, bold } = await start(`Letters from ${town}`), size = 11, clock = { zone: set.zone, dst: "change" as const };
  for (const n of all) {
    let page: PDFPage = pdf.addPage([W, H]), y = H - 52; const put = (l: string, f = font, s = size, color = INK) => { if (y < 60) { page = pdf.addPage([W, H]); y = H - M; } page.drawText(l, { x: M, y, size: s, font: f, color }); y -= s * 1.36; };
    put(wrap(bold, 15, W - 2 * M, town)[0] ?? "", bold, 15); for (const l of [set.address, set.phone].filter(Boolean)) for (const x of wrap(font, 9.5, W - 2 * M, l)) put(x, font, 9.5, SOFT);
    y = Math.min(y, H - 148); for (const l of [n.name, ...n.sent_to.split("\n")].filter((l) => l.trim()).slice(0, 6)) for (const x of wrap(font, size, 260, l).slice(0, 2)) put(x);
    y = Math.min(y - 14, H - 236); put(longDay(local(Date.parse(n.created_at) / 60000, clock).day)); y -= 10;
    for (const part of n.words.replace(/\r/g, "").split(/\n\s*\n/)) { for (const row of part.split("\n")) for (const l of wrap(font, size, W - 2 * M, row)) put(l); y -= 7; }
    put(town, bold); y -= 6; put(`Meter ${plain(font, n.number)}`, font, 9, SOFT);
  }
  return save(pdf);
}
export const textsCsv = (all: Sent[]) => csv([["Phone", "Message", "Account holder", "Meter"], ...all.map((n) => [n.sent_to.replace(/[^\d+]/g, ""), n.words, n.name, n.number])]);
/** The work list. It has no column that could tell a reader when nobody uses water. */
export function listXlsx(b: Board, rows: Meter[]) {
  const day = (t: number | null | undefined) => (t === null || t === undefined ? "" : local(t, b.clock).day);
  const head: Cell[] = ["Meter", "Account", "Account holder", "Address", "Where it stands", "In words", "Water has not stopped since", "At least, gallons an hour", "Gallons so far", "Extra cost so far", "Last warning", "How", "Set aside until", "Why", "Last reading", "Note"];
  return writeXlsx([{ name: "Meters", widths: [14, 12, 24, 30, 20, 70, 16, 12, 12, 12, 13, 9, 13, 26, 13, 30], rows: [head, ...rows.map((x): Cell[] => [x.m.number, x.m.account, x.m.name, x.m.service, BOXES[x.box], x.says, x.kind === "run" ? day(x.s!.check.since) : "", x.kind === "run" ? Number(gallons(x.s!.check.flow).replace(/,/g, "")) : null, x.kind === "run" ? x.s!.check.gallons : null, x.cost, x.last ? day(Date.parse(x.last.created_at) / 60000) : "", x.last?.how ?? "", x.m.quiet_until ?? "", x.m.quiet_why, day(x.s?.last), x.m.note])] }]);
}
export async function claimPdf(town: string, m: MeterRow, c: ClaimRow, d: Decided, clock: Clock): Promise<Uint8Array<ArrayBuffer>> {
  const { pdf, font, bold } = await start(`Leak credit for meter ${m.number}`); let page = pdf.addPage([W, H]), y = H - M;
  const line = (h: number) => { if (y - h < 56) { page = pdf.addPage([W, H]); y = H - M; } }, say = (t: string, f = font, s = 10.5, color = INK) => { for (const l of wrap(f, s, W - 2 * M, t)) { line(s * 1.4); page.drawText(l, { x: M, y, size: s, font: f, color }); y -= s * 1.4; } };
  const row = (a: string, b: string, f = font) => { const ls = wrap(f, 10.5, 330, a); line(ls.length * 15); const right = plain(f, b); page.drawText(right, { x: W - M - f.widthOfTextAtSize(right, 10.5), y, size: 10.5, font: f, color: INK }); for (const l of ls) { page.drawText(l, { x: M, y, size: 10.5, font: f, color: INK }); y -= 15; } }, rule = () => { page.drawLine({ start: { x: M, y: y + 6 }, end: { x: W - M, y: y + 6 }, thickness: 0.6, color: RULE }); y -= 9; };
  say(town, bold, 15); y -= 4; say("Leak credit worksheet", bold, 12); y -= 6;
  say(`${m.name || "Account holder not known"}, ${m.service || "address not known"}. Meter ${m.number}${m.account ? `, account ${m.account}` : ""}.`); say(`Asked on ${longDay(c.asked)}. ${c.repaired ? `Repaired on ${longDay(c.repaired)}.` : "No repair date."} ${c.proof ? "Proof of repair seen." : "No proof of repair noted."}`); y -= 8;
  const p = d.policy;
  for (const l of d.credit.lines) {
    say(`Bill from ${longDay(l.bill.from)} to ${longDay(l.bill.to)}`, bold); rule(); row("Gallons on the bill", l.bill.gallons.toLocaleString("en-US")); row(`Normal use for a bill of this length (${p.basis === "year" ? "same time last year" : "average of up to 12 bills before"})`, l.bill.usual.toLocaleString("en-US")); row("Extra gallons", l.extra.toLocaleString("en-US"));
    row("Extra water at the town's rates", money(l.waterOver)); row(d.rates.sewerFixed ? "Extra sewer (charged on winter use, so none)" : "Extra sewer at the town's rates", money(l.sewerOver)); row(`Credit on water, ${p.water}%`, money(l.water)); row(`Credit on sewer, ${p.sewer}%`, money(l.sewer)); y -= 8;
  }
  if (d.credit.capped) row(`The policy allows at most ${money(p.cap)} (worked out: ${money(d.credit.full)})`, money(d.credit.total)); rule(); row(c.status === "declined" ? "Credit worked out, not given" : "Credit", money(d.credit.total), bold); y -= 6;
  say(d.credit.misses.length ? "Where the request doesn't meet the policy:" : "The request meets every rule of the policy.", bold); for (const x of d.credit.misses) say(x); y -= 6;
  say(c.status === "open" ? "Not decided yet. An owner has to approve this." : `${c.status === "approved" ? "Approved" : "Declined"} by ${c.decided_by} on ${longDay(local(Date.parse(c.decided_at!) / 60000, clock).day)}.${c.reason ? ` ${c.reason}` : ""}`, bold); y -= 6;
  say(`Policy as the town typed it: use of at least ${p.trigger} times normal, ${p.water}% of extra water and ${p.sewer}% of extra sewer, ${many(p.bills, "bill")} at most${p.every ? `, one credit in ${p.every} months` : ""}${p.days ? `, asked within ${p.days} days of the repair` : ""}${p.proof ? ", with proof of repair" : ""}${p.cap ? `, ${money(p.cap)} at most` : ""}.`, font, 9, SOFT);
  return save(pdf);
}
