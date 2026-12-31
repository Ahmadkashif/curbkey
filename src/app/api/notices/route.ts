import { noticesOf, warn } from "@/product/desk";
import { SendIn } from "@/product/types";
import { api } from "@/server/api";
export const GET = api(({ ws }) => ({ notices: noticesOf(ws) }));
export const POST = api(async ({ ws, body }) => { const g = await body(SendIn); return warn(ws, g.meters, g.how); });
