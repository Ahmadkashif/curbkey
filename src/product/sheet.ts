// Opens a file the same way in the browser and on the server.
import { wall } from "../engine/clock.ts";
import { readText, readXlsx } from "../engine/table.ts";
export function textOf(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes);
  try { return new TextDecoder("utf-8", { fatal: true }).decode(bytes); } catch { return new TextDecoder("windows-1252").decode(bytes); }
}
export const isZip = (b: Uint8Array) => b[0] === 0x50 && b[1] === 0x4b;
/** Leaves out title lines above the headings. A file with no headings gets plain ones, so its first row isn't lost. `skipped` turns a row in the list into the row in the file. */
export function fromHead(all: string[][]): { rows: string[][]; skipped: number } {
  const top = all.findIndex((r) => r.filter((c) => c.trim()).length >= 3), rows = top > 0 ? all.slice(top) : all, first = rows[0] ?? [];
  if (first.some((c) => wall(c) !== null)) return { rows: [first.map((_, i) => `Column ${i + 1}`), ...rows], skipped: Math.max(0, top) - 1 };
  return { rows, skipped: Math.max(0, top) };
}
export function openSheet(name: string, bytes: Uint8Array): { rows: string[][]; skipped: number } {
  if (/\.xls$/i.test(name)) throw new Error("That is an old Excel file. Save it as .xlsx or CSV first.");
  let all: string[][];
  if (isZip(bytes)) { try { all = readXlsx(bytes).find((s) => s.rows.length > 1)?.rows ?? []; } catch { throw new Error("We can't open that file. Save it as CSV and try again."); } }
  else { if (bytes.slice(0, 2000).includes(0) && !(bytes[0]! >= 0xfe)) throw new Error("That is not a CSV or Excel file."); all = readText(textOf(bytes)); }
  const got = fromHead(all); if (got.rows.length < 2) throw new Error("We found no rows in that file."); return got;
}
