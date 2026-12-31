import { decide, removeClaim } from "@/product/desk";
import { Decide } from "@/product/types";
import { api } from "@/server/api";
import { Oops } from "@/server/errors";
/** Money is taken off a bill here, so only an owner decides. */
export const PUT = api(async ({ ws, params, body }) => { ws.data.get("claim", params.id!, "That request"); if (ws.role !== "owner") throw new Oops(403, "Only an owner can approve or decline a credit.", "owner_only"); const g = await body(Decide); decide(ws, params.id!, g.yes, g.reason); });
export const DELETE = api(({ ws, params }) => removeClaim(ws, params.id!));
