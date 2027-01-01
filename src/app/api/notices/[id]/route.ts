import { batchOf, dayIn, dropBatch, setupOf } from "@/product/desk";
import { lettersPdf, textsCsv } from "@/product/papers";
import { api, download } from "@/server/api";
import { Oops } from "@/server/errors";
/** The file of one round of warnings, the same each time it is opened. */
export const GET = api(async ({ ws, params }) => {
  const all = batchOf(ws, params.id!), day = dayIn(setupOf(ws), all[0]!.created_at);
  if (all[0]!.how === "text") return download(textsCsv(all), `Texts ${day}.csv`, "text/csv; charset=utf-8");
  if (all[0]!.how === "letter") return download(await lettersPdf(all, ws.name, setupOf(ws)), `Letters ${day}.pdf`, "application/pdf");
  throw new Oops(409, "Emails have no file. Each one is on its meter's page.");
});
export const DELETE = api(({ ws, params }) => dropBatch(ws, params.id!));
