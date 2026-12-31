import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { local } from "@/engine/clock";
import { board, oddMeters } from "@/product/desk";
import type { Meter } from "@/product/types";
import { longDay } from "@/product/words";
import { pageWorkspace } from "@/server/page";
export const metadata: Metadata = { title: "Meter check" };
/** For the people who look after the meters. Owners only, and each visit goes in the history. */
export default async function Page() {
  const ws = await pageWorkspace(); if (ws.role !== "owner") redirect("/app"); const b = board(ws), { idle, back, none } = oddMeters(b); ws.record("check.opened"); const at = (t: number) => longDay(local(t, b.clock).day);
  const list = (rows: Meter[], say: (x: Meter) => string) => <ul className="plainrows">{rows.slice(0, 200).map((x) => <li key={x.m.id}><a href={`/app/meters/${x.m.id}`}>Meter {x.m.number}</a> {x.m.service} <small>{say(x)}</small></li>)}{rows.length > 200 && <li>And {rows.length - 200} more. Change a day count in Settings to shorten the list.</li>}</ul>;
  return <><h1>Meter check</h1><p>Meters that may need a person to look at them. Only owners see this page, and each visit is in the history. Don&apos;t print it or pass it on.</p>
    <section aria-labelledby="a"><h2 id="a">The register has not moved for {b.set.idle} days</h2><p>A stuck register, a closed valve and a home that uses no water look the same. We can&apos;t tell which it is.</p>{idle.length ? list(idle, (x) => `same number since ${at(x.s!.idle!)}`) : <p>None.</p>}</section>
    <section aria-labelledby="b"><h2 id="b">The register went back in the last 30 days</h2><p>A new meter, a reset or a wrong reading. We don&apos;t count the jump as water, and we start again from the next reading.</p>{back.length ? list(back, (x) => `on ${at(x.s!.back!)}`) : <p>None.</p>}</section>
    <section aria-labelledby="c"><h2 id="c">No new readings</h2><p>A dead battery, a blocked signal, or a meter that isn&apos;t in your file any more. We don&apos;t know what happens at these homes.</p>{none.length ? list(none, (x) => (x.s ? `last reading ${at(x.s.last)}` : "no reading yet")) : <p>None.</p>}</section></>;
}
