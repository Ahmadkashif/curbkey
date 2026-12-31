import { inboxOwner, takeByItself } from "@/product/desk";
import { openSheet } from "@/product/sheet";
import { addressOf } from "@/server/api";
import { record } from "@/server/audit";
import { Oops } from "@/server/errors";
import { limit } from "@/server/limit";
import { assertCanWrite } from "@/server/plans";
import { scoped } from "@/server/scoped";
import { product } from "@config";

/** A program in the town's office sends the day's file here. It has a key and no cookies, so the origin of the request proves nothing and isn't asked for. */
export async function POST(req: Request) {
  const say = (status: number, body: object) => Response.json(body, { status, headers: { "cache-control": "no-store" } });
  try {
    const key = /^Bearer (ck_[\w-]{32})$/.exec(req.headers.get("authorization") ?? "")?.[1], town = key ? inboxOwner(key) : null;
    if (!town) { limit(`inbox-guess:${addressOf(req.headers)}`, 30, 3600); throw new Oops(401, "This key is wrong or was switched off."); }
    limit(`inbox:${town.id}`, 60, 3600); assertCanWrite(town.id);
    const max = product.uploads.maxMb * 1e6, parts: Uint8Array[] = []; let size = 0; const from = req.body?.getReader();
    while (from) { const { done, value } = await from.read(); if (done) break; size += value.length; if (size > max) { await from.cancel(); throw new Oops(413, `That file is over ${product.uploads.maxMb} MB.`); } parts.push(value); }
    const name = (req.headers.get("x-file-name") ?? "Automatic file").replace(/[^\w .()-]/g, "_").slice(0, 120), who = "Automatic file"; let sheet: ReturnType<typeof openSheet>;
    try { sheet = openSheet(name, Buffer.concat(parts)); } catch (e) { throw new Oops(415, (e as Error).message); }
    const out = await takeByItself({ id: town.id, name: town.name, data: scoped(town.id), userName: who, record: (...a) => record({ workspaceId: town.id, userId: null, userName: who }, ...a) }, name, sheet.rows, sheet.skipped);
    return say(200, { rows: out.rows, meters: out.meters, newMeters: out.fresh, leftOut: out.badCount });
  } catch (e) {
    if (!(e instanceof Oops)) console.error("Automatic file", e);
    return say(e instanceof Oops ? e.status : 500, { error: e instanceof Oops ? e.message : "Something went wrong on our side. Send the file again." });
  }
}
