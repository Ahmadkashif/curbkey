import type { Metadata } from "next";
import { claims, policyOf, ratesOf, setupOf, workOut } from "@/product/desk";
import type { MeterRow } from "@/product/types";
import { longDay, money } from "@/product/words";
import { pageWorkspace } from "@/server/page";
export const metadata: Metadata = { title: "Leak credits" };
export default async function Page() {
  const ws = await pageWorkspace(), set = setupOf(ws), ready = ratesOf(set) && policyOf(set), all = claims(ws), open = all.filter((c) => c.status === "open");
  const table = (rows: typeof all, name: string) => <div className="wide" tabIndex={0} role="region" aria-label={name}><table className="claims fold"><thead><tr><th scope="col">Asked</th><th scope="col">Account</th><th scope="col">Where it stands</th><th scope="col" className="num">Credit</th></tr></thead><tbody>{rows.map((c) => { const m = ws.data.get<MeterRow>("meter", c.meter_id), d = workOut(ws, c); return <tr key={c.id}><td><a href={`/app/credits/${c.id}`}>{longDay(c.asked)}</a></td><td>{m.name || `Meter ${m.number}`}<br /><small>{m.service}</small></td><td>{c.status === "open" ? (d ? (d.credit.misses.length ? "Doesn't meet the policy yet" : "Meets the policy, waits for an owner") : "Waits for your rates and policy") : `${c.status === "approved" ? "Approved" : "Declined"} by ${c.decided_by}`}</td><td className="num">{c.status === "declined" ? "" : d ? money(c.total ?? d.credit.total) : ""}</td></tr>; })}</tbody></table></div>;
  return <><div className="head"><h1>Leak credits</h1><p><a className="button" href="/app/credits/new">New request</a></p></div><p>For a customer who repaired something and asks for money off. We work the credit out with the rates and the policy that your town typed in. An owner decides.</p>
    {!ready && <p className="note">Type in <a href="/app/settings#rates">your rates</a> and <a href="/app/settings#policy">your credit policy</a> first. We don&apos;t guess either of them.</p>}
    <section aria-labelledby="open"><h2 id="open">Open</h2>{open.length ? table(open, "Open requests") : <p>No open request.</p>}</section>{all.length > open.length && <section aria-labelledby="done"><h2 id="done">Decided</h2>{table(all.filter((c) => c.status !== "open"), "Decided requests")}</section>}</>;
}
