import type { Metadata } from "next";
import { WarnList } from "@/client/desk";
import { after, board, byNeed, canReach, ratesOf, tooOld, upTo } from "@/product/desk";
import { many } from "@/product/words";
import { env } from "@/server/env";
import { pageWorkspace } from "@/server/page";
export const metadata: Metadata = { title: "To warn" };
export default async function Page() {
  const ws = await pageWorkspace(), b = board(ws), has = b.meters.some((x) => x.s), named = b.meters.some((x) => x.m.name || x.m.service), rates = ratesOf(b.set);
  if (!has || !b.meters.length) return <><h1>Find the water that never stops</h1><p className="lead">Three steps, and the first list of homes to warn is ready.</p><ol className="first">
    <li><div><h2>Add your readings</h2><p>The file your meter program already makes, with at least two days of hourly readings. A month is better.</p><p><a className="button" href="/app/reads">Add readings</a></p></div></li>
    <li data-done={named || undefined}><div><h2>Add your account list</h2><p>So we know whose meter it is and where the letter goes.</p><p><a href="/app/reads#accounts-head">Add accounts</a></p></div></li>
    <li data-done={rates ? true : undefined}><div><h2>Type in your water rates</h2><p>So a letter can say what the water costs. You can do this later.</p><p><a href="/app/settings#rates">Add rates</a></p></div></li></ol></>;
  const jobs = byNeed(b.meters.filter((x) => x.box === "warn" || x.box === "again")), run = jobs.filter((x) => x.kind === "run").length, count = (k: string) => b.meters.filter((x) => x.box === k).length, a = after(ws), old = b.newest !== null && Date.now() / 60000 - b.newest > 3 * 1440, cant = count("cant") + count("stale") + count("new");
  return <>
    <div className="head"><h1>{jobs.length ? `${many(jobs.length, "home")} to warn` : "Nobody to warn today"}</h1><p>Readings up to {upTo(b.newest!, b.clock)}</p></div>
    {old && <p className="note"><b>The newest reading is more than three days old.</b> This page shows how things were then. <a href="/app/reads">Add newer readings</a></p>}
    {jobs.length > 0 && <p>{run ? `Water has not stopped at ${run === jobs.length ? (run === 1 ? "this home" : "these homes") : `${run} of them`}.` : ""} {jobs.length > run ? `Use is well above normal at ${many(jobs.length - run, "home")}.` : ""} The meter shows that water runs, not why.</p>}
    {!named && jobs.length > 0 && <p className="note">There are no names or addresses yet. <a href="/app/reads#accounts-head">Add your account list</a> to make letters.</p>}
    {jobs.length > 0 && <WarnList key={jobs.map((x) => x.m.id).join()} email={!!env.smtpUrl} wait={b.set.wait} jobs={jobs.map((x) => ({ id: x.m.id, number: x.m.number, name: x.m.name, service: x.m.service, says: x.says, days: x.kind === "run" ? x.s!.check.hours / 24 : null, cost: x.cost, reach: canReach(x.m), old: tooOld(b, x.s!), again: x.box === "again" || !!x.last }))} />}
    {jobs.length > 0 && !rates && <p><a href="/app/settings#rates">Add your water rates</a> to show what the running water costs.</p>}
    <div className="pair">
      <section aria-labelledby="after"><h2 id="after">After your warnings</h2>{a.warned ? <><p><b>The water stopped at {a.stopped} of {many(a.warned, "home")} you warned.</b> {a.middle !== null && `At the middle one it took ${a.middle < 1 ? "less than a day" : many(Math.round(a.middle), "day")}.`}</p><p>We see that it stopped. We can&apos;t know if your letter was the reason.</p><p><a href="/app/meters?box=told">See who has been told</a></p></> : <p>Nobody has been warned yet. Once you add newer readings, this shows where the water stopped.</p>}</section>
      <section aria-labelledby="rest"><h2 id="rest">The other meters</h2><ul className="plainrows">
        {([["watch", "small flow, still waiting to be sure"], ["told", "warned already"], ["quiet", "set aside by your office"], ["clear", "water stops"]] as const).filter(([k]) => count(k)).map(([k, l]) => <li key={k}><a href={`/app/meters?box=${k}`}>{many(count(k), "meter")}</a> {l}</li>)}
        {cant > 0 && <li><a href="/app/meters?box=cant">{many(cant, "meter")}</a> we can&apos;t tell about, because readings are missing or too far apart</li>}</ul></section>
    </div></>;
}
