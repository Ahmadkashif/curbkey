import { changeMeter, oneMeter, removeMeter } from "@/product/desk";
import { Patch } from "@/product/types";
import { api } from "@/server/api";
export const GET = api(({ ws, params }) => { const { x } = oneMeter(ws, params.id!), mine = { ...x.m, state: undefined, workspace_id: undefined }; /* Only owners see since when a register hasn't moved. */ return { meter: { ...x, m: mine, s: x.s && { ...x.s, idle: ws.role === "owner" ? x.s.idle : undefined } } }; });
export const PATCH = api(async ({ ws, params, body }) => { const g = await body(Patch); ws.data.get("meter", params.id!, "That meter"); return { meter: changeMeter(ws, params.id!, g).id }; });
export const DELETE = api(({ ws, params }) => removeMeter(ws, params.id!), { owner: true });
