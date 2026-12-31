import { addClaim, claims } from "@/product/desk";
import { ClaimIn } from "@/product/types";
import { api } from "@/server/api";
export const GET = api(({ ws }) => ({ credits: claims(ws).map((c) => ({ ...c, workspace_id: undefined })) }));
export const POST = api(async ({ ws, body }) => ({ id: addClaim(ws, await body(ClaimIn)).id }));
