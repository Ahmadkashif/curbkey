import { dropInboxKey, newInboxKey } from "@/product/desk";
import { api } from "@/server/api";
export const POST = api(({ ws }) => ({ key: newInboxKey(ws) }), { owner: true });
export const DELETE = api(({ ws }) => dropInboxKey(ws), { owner: true });
