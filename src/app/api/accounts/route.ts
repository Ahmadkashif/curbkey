import { takeAccounts } from "@/product/desk";
import { openSheet } from "@/product/sheet";
import { AccountColumnsIn } from "@/product/types";
import { api, form } from "@/server/api";
import { Oops } from "@/server/errors";
export const POST = api(async ({ ws, req }) => {
  const f = await form(req), file = f.get("file"); if (!(file instanceof File) || !file.size) throw new Oops(400, "Choose a file first."); let given: unknown, sheet: ReturnType<typeof openSheet>;
  try { given = JSON.parse(String(f.get("columns"))); } catch { throw new Oops(400, "Say which column is which."); } const columns = AccountColumnsIn.parse(given);
  try { sheet = openSheet(file.name, new Uint8Array(await file.arrayBuffer())); } catch (e) { throw new Oops(415, (e as Error).message); }
  return takeAccounts(ws, file.name.slice(0, 200), sheet.rows, sheet.skipped, columns);
});
