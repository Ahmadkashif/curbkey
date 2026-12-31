import type { Metadata } from "next";
import Link from "next/link";
import { board, byNeed } from "@/product/desk";
import { type Box, BOXES } from "@/product/types";
import { money } from "@/product/words";
import { pageWorkspace } from "@/server/page";
export const metadata: Metadata = { title: "Meters" };
const PAGE = 50;
export default async function Page({ searchParams }: PageProps<"/app/meters">) {
  const ws = await pageWorkspace(), q = await searchParams, one = (k: string) => (typeof q[k] === "string" ? (q[k] as string) : ""), b = board(ws), box = one("box") in BOXES ? (one("box") as Box) : null, find = one("find").trim().toLowerCase(), hit = b.meters.filter((x) => (!box || x.box === box) && (!find || [x.m.number, x.m.name, x.m.service, x.m.account].some((v) => v.toLowerCase().includes(find)))), rows = box === "clear" || !box ? hit : byNeed(hit), pages = Math.max(1, Math.ceil(rows.length / PAGE)), page = Math.min(pages, Math.max(1, Math.trunc(Number(one("page"))) || 1)), to = (o: Record<string, string>) => `/app/meters?${new URLSearchParams(Object.entries({ box: box ?? "", find, ...o }).filter(([, v]) => v))}`;
  if (!b.meters.length) return <><h1>Meters</h1><p>No meters yet. They come with your first file of readings or accounts.</p><p><a className="button" href="/app/reads">Add readings</a></p></>;
  return <>
    <div className="head"><h1>Meters</h1><p><a href={`/api/list${box ? `?box=${box}` : ""}`}>Download {box ? "these" : "all"} for Excel</a></p></div>
    <form action="/app/meters" className="go" role="search">{box && <input type="hidden" name="box" value={box} />}<label htmlFor="find">Find a meter, name or address</label><input id="find" name="find" type="search" defaultValue={find} style={{ maxWidth: "18rem" }} /><button className="second">Find</button></form>
    <nav aria-label="Where meters stand" className="boxes"><Link href={to({ box: "", page: "" })} aria-current={!box ? "page" : undefined}>All <b>{b.meters.length}</b></Link>{(Object.keys(BOXES) as Box[]).map((k) => [k, b.meters.filter((x) => x.box === k).length] as const).filter(([k, n]) => n || k === box).map(([k, n]) => <Link key={k} href={to({ box: k, page: "" })} aria-current={k === box ? "page" : undefined}>{BOXES[k]} <b>{n}</b></Link>)}</nav>
    {rows.length ? <ul className="jobs nopick">{rows.slice((page - 1) * PAGE, page * PAGE).map((x) => <li key={x.m.id}><p className="who"><a href={`/app/meters/${x.m.id}`}>{x.m.name || `Meter ${x.m.number}`}</a><small>{[x.m.service, `meter ${x.m.number}`].filter(Boolean).join(", ")}</small></p><div><p><b>{BOXES[x.box]}.</b> {x.box === "clear" ? x.says.split(/(?<=\.) (?=A flow)/)[0] : x.says}</p>{x.box === "quiet" && <small>{x.m.quiet_why}</small>}</div><p className="cost">{x.cost !== null && <><b>{money(x.cost).replace(/\.\d+$/, "")}</b> <small>extra</small></>}</p></li>)}</ul> : <p>No meter here matches.</p>}
    {pages > 1 && <p className="go">{page > 1 && <Link href={to({ page: String(page - 1) })}>Page before</Link>}<span>Page {page} of {pages}</span>{page < pages && <Link href={to({ page: String(page + 1) })}>Next page</Link>}</p>}</>;
}
