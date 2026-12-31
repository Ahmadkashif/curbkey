import { ratesOdd } from "@/engine/money";
import { putRates } from "@/product/desk";
import { RatesIn } from "@/product/types";
import { api } from "@/server/api";
import { Oops } from "@/server/errors";
export const PUT = api(async ({ ws, body }) => { const r = await body(RatesIn), odd = ratesOdd(r); if (odd) throw new Oops(400, odd); putRates(ws, r); }, { owner: true });
