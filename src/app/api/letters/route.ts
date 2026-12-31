import { z } from "zod";
import { putLetters } from "@/product/desk";
import { api } from "@/server/api";
const words = z.string().trim().max(5000);
export const PUT = api(async ({ ws, body }) => putLetters(ws, await body(z.object({ run: words, high: words, runText: words, highText: words }))), { owner: true });
