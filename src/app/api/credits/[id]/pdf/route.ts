import { clockOf, setupOf, workOut } from "@/product/desk";
import { claimPdf } from "@/product/papers";
import type { ClaimRow, MeterRow } from "@/product/types";
import { api, download } from "@/server/api";
import { Oops } from "@/server/errors";
export const GET = api(async ({ ws, params }) => { const c = ws.data.get<ClaimRow>("claim", params.id!, "That request"), d = workOut(ws, c); if (!d) throw new Oops(409, "Type in the town's rates and credit policy first."); const m = ws.data.get<MeterRow>("meter", c.meter_id); return download(await claimPdf(ws.name, m, c, d, clockOf(setupOf(ws))), `Leak credit ${m.number}.pdf`, "application/pdf"); });
