import { dropReadings, lookAtReadings, takeReadings } from "@/product/desk";
import { openSheet } from "@/product/sheet";
import { LayoutIn } from "@/product/types";
import { api, form } from "@/server/api";
import { Oops } from "@/server/errors";
/** With look=1 nothing is saved: it says what we would read, and asks about a unit that looks wrong. */
export const POST = api(async ({ ws, req }) => {
  const f = await form(req), file = f.get("file"), said = f.get("layout"); if (!(file instanceof File) || !file.size) throw new Oops(400, "Choose a file first.");
  let given: unknown, sheet: ReturnType<typeof openSheet>; try { given = JSON.parse(String(said)); } catch { throw new Oops(400, "Say which column is which."); }
  const layout = LayoutIn.parse(given); try { sheet = openSheet(file.name, new Uint8Array(await file.arrayBuffer())); } catch (e) { throw new Oops(415, (e as Error).message); }
  return f.get("look") ? lookAtReadings(ws, sheet.rows, sheet.skipped, layout) : takeReadings(ws, file.name.slice(0, 200), sheet.rows, sheet.skipped, layout, f.get("sure") === "1");
});
export const DELETE = api(({ ws }) => dropReadings(ws), { owner: true });
