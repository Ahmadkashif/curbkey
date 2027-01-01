import { product } from "@config";
import { dayIn, setupOf } from "@/product/desk";
import { api, download } from "@/server/api";
import { exportWorkspace } from "@/server/export";

export const GET = api(({ ws }) => {
  ws.record("workspace.exported");
  return download(exportWorkspace(ws.id), `${product.slug}-export-${dayIn(setupOf(ws), Date.now())}.zip`, "application/zip");
}, { owner: true, always: true });
