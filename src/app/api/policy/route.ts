import { putPolicy } from "@/product/desk";
import { PolicyIn } from "@/product/types";
import { api } from "@/server/api";
export const PUT = api(async ({ ws, body }) => putPolicy(ws, await body(PolicyIn)), { owner: true });
