import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DecideForm, Remove } from "@/client/desk";
import { DECIDED, workOut } from "@/product/desk";
import { askOwner, canDelete } from "@/product/finished";
import type { ClaimRow, MeterRow } from "@/product/types";
import { longDay, money } from "@/product/words";
import { pageWorkspace } from "@/server/page";
export const metadata: Metadata = { title: "Leak credit" };
export default async function Page({ params }: PageProps<"/app/credits/[id]">) {
  const ws = await pageWorkspace(), { id } = await params, c = ws.data.find<ClaimRow>("claim", id); if (!c) notFound(); const m = ws.data.get<MeterRow>("meter", c.meter_id), d = workOut(ws, c), n = (g: number) => Math.round(g).toLocaleString("en-US");
  return <><p className="crumb"><a href="/app/credits">Leak credits</a></p><h1>Leak credit for {m.name || `meter ${m.number}`}</h1><p>{[m.service, `meter ${m.number}`].filter(Boolean).join(", ")}. Asked on {longDay(c.asked)}. {c.repaired ? `Repaired on ${longDay(c.repaired)}.` : "No repair date."} {c.file_id ? <a href={`/api/files/${c.file_id}`}>Open the receipt</a> : c.proof ? "Proof of the repair was seen." : "No proof of a repair."}</p>{c.note && <p>{c.note}</p>}
    {!d ? <p className="note">Type in <a href="/app/settings#rates">your rates</a> and <a href="/app/settings#policy">your credit policy</a>, and this page works out the credit.</p> : <>
      <p className="verdict">{c.status === "approved" ? `${money(c.total!)} approved by ${c.decided_by}.` : c.status === "declined" ? `Declined by ${c.decided_by}.` : `The policy gives ${money(d.credit.total)}.`} {c.reason}</p>
      {d.credit.misses.length ? <div className="note"><p><b>Where this doesn&apos;t meet your policy</b></p><ul>{d.credit.misses.map((x) => <li key={x}>{x}</li>)}</ul></div> : <p>It meets every rule in your policy.</p>}
      {d.credit.lines.map((l) => <section key={l.bill.from}><h2>{longDay(l.bill.from)} to {longDay(l.bill.to)}</h2><table style={{ maxWidth: "44rem" }}><tbody>{([["Gallons on the bill", n(l.bill.gallons)], [`Normal for that time (${d.policy.basis === "year" ? "same time last year" : "average of up to 12 bills before"})`, n(l.bill.usual)], ["Extra gallons", n(l.extra)], ["Extra water at your rates", money(l.waterOver)], [d.rates.sewerFixed ? "Extra sewer (charged on winter use, so none)" : "Extra sewer at your rates", money(l.sewerOver)], [`Off the water, ${d.policy.water}%`, money(l.water)], [`Off the sewer, ${d.policy.sewer}%`, money(l.sewer)]] as const).map(([a, v]) => <tr key={a}><th scope="row" style={{ fontWeight: 400 }}>{a}</th><td className="num">{v}</td></tr>)}</tbody></table></section>)}
      {d.credit.capped && <p>That adds up to {money(d.credit.full)}. Your policy allows {money(d.policy.cap)} at most.</p>}<p className="go" style={{ marginTop: "1rem" }}><a className="button second" href={`/api/credits/${id}/pdf`}>Download the worksheet as PDF</a></p></>}
    {c.status === "open" && (ws.role === "owner" ? d && <section><h2>Decide</h2><DecideForm id={id} misses={d.credit.misses.length > 0} /></section> : <p>An owner of this workspace has to approve or decline this.</p>)}
    {c.status !== "approved" && !canDelete(ws, c) && <p>{DECIDED} {askOwner(ws)}</p>}
    {c.status !== "approved" && canDelete(ws, c) && <section><Remove path={`/api/credits/${id}`} label="Delete this request" sure="This deletes the request and its receipt." to="/app/credits" /></section>}</>;
}
