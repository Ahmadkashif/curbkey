import { billFor } from "@/product/desk";
import { api } from "@/server/api";
/** What our readings say about one bill of this meter. */
export const GET = api(({ ws, req, params }) => { ws.data.get("meter", params.id!, "That meter"); const q = new URL(req.url).searchParams; return billFor(ws, params.id!, q.get("from") ?? "", q.get("to") ?? ""); });
