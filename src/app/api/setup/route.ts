import { changeSetup, setupOf } from "@/product/desk";
import { ChangeSetup } from "@/product/types";
import { api } from "@/server/api";
const shown = ({ inbox_hash, workspace_id, ...s }: ReturnType<typeof setupOf> & { workspace_id?: string }) => ({ ...s, inbox: !!inbox_hash });
export const GET = api(({ ws }) => ({ setup: shown(setupOf(ws)) }));
export const PUT = api(async ({ ws, body }) => ({ setup: shown(await changeSetup(ws, await body(ChangeSetup))) }), { owner: true });
