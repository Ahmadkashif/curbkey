import type { Metadata } from "next";
import { ClaimForm } from "@/client/desk";
import { board } from "@/product/desk";
import { pageWorkspace } from "@/server/page";
export const metadata: Metadata = { title: "New leak credit" };
export default async function Page({ searchParams }: PageProps<"/app/credits/new">) {
  const ws = await pageWorkspace(), { meter } = await searchParams, b = board(ws), at = b.meters.find((x) => x.m.id === meter)?.m.id ?? "";
  return <><p className="crumb"><a href="/app/credits">Leak credits</a></p><h1>New leak credit</h1>{b.meters.length ? <ClaimForm meter={at} today={b.now} meters={b.meters.map((x) => ({ id: x.m.id, say: [x.m.name, x.m.service, `meter ${x.m.number}`].filter(Boolean).join(", ") }))} /> : <p>Add your <a href="/app/reads">readings or accounts</a> first.</p>}</>;
}
