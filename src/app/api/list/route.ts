import { board, byNeed } from "@/product/desk";
import { listXlsx } from "@/product/papers";
import { BOXES } from "@/product/types";
import { api, download } from "@/server/api";
export const GET = api(({ ws, req }) => { const box = new URL(req.url).searchParams.get("box"), b = board(ws), rows = box && box in BOXES ? b.meters.filter((x) => x.box === box) : b.meters; ws.record("list.downloaded", box && box in BOXES ? BOXES[box as keyof typeof BOXES] : "All meters"); return download(listXlsx(b, byNeed(rows)), `Meters ${b.now}.xlsx`, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"); });
