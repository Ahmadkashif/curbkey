import type { Metadata } from "next";
import { AccountsForm, InboxKey, ReadForm } from "@/client/reads";
import { Remove } from "@/client/desk";
import { local } from "@/engine/clock";
import { clockOf, layoutOf, setupOf } from "@/product/desk";
import type { ArrivalRow } from "@/product/types";
import { longDay, many } from "@/product/words";
import { env } from "@/server/env";
import { pageWorkspace } from "@/server/page";
export const metadata: Metadata = { title: "Readings" };
export default async function Page() {
  const ws = await pageWorkspace(), set = setupOf(ws), saved = layoutOf(set), clock = clockOf(set), all = ws.data.list<ArrivalRow>("arrival", { desc: true, limit: 60 }), owner = ws.role === "owner", at = (t: number) => longDay(local(t, clock).day), late = all[0]?.refused ? all[0] : null;
  return <>
    <h1>Readings</h1>{late && <p className="note"><b>The last automatic file was refused.</b> {late.refused}</p>}
    <div className="pair"><section aria-labelledby="reads-head"><h2 id="reads-head">Add readings</h2><p>Any file with a meter number, a date and a number in each row. Files may overlap. The newest number counts.</p><ReadForm saved={saved} zone={set.zone} tryIt={ws.sample || !all.length} /></section>
      <section aria-labelledby="accounts-head"><h2 id="accounts-head">Add or update accounts</h2><p>Who holds the account, and where the letter goes. A new list updates the meters in it and leaves the others alone.</p><AccountsForm tryIt={ws.sample || !all.some((a) => a.what === "accounts")} /></section></div>
    <section aria-labelledby="files"><h2 id="files">Files so far</h2>{all.length ? <div className="wide" tabIndex={0} role="region" aria-label="Files so far"><table className="fold"><thead><tr><th scope="col">Added</th><th scope="col">File</th><th scope="col">What we read</th><th scope="col">Left out</th></tr></thead><tbody>{all.map((a) => { const bad = JSON.parse(a.bad) as { row: number; why: string }[]; return <tr key={a.id}><td>{at(Date.parse(a.created_at) / 60000)}<br /><small>{a.by_name}</small></td><td>{a.name}</td><td>{a.refused ? <><b>Refused.</b> {a.refused}</> : <>{many(a.rows, a.what === "readings" ? "reading" : "account")} for {many(a.meters, "meter")}{a.first_t !== null && <><br /><small>{at(a.first_t)} to {at(a.last_t!)}</small></>}</>}</td><td>{a.bad_count ? <details><summary>{many(a.bad_count, "row")}</summary><ul>{bad.map((r, i) => <li key={i}>Row {r.row}: {r.why}</li>)}</ul></details> : a.refused ? "" : "No rows left out"}</td></tr>; })}</tbody></table></div> : <p>None yet.</p>}<p>We read a file and don&apos;t keep it. We keep hourly readings for {set.keep} days and monthly totals until you delete the meter.</p></section>
    {owner && <div className="pair"><section aria-labelledby="auto"><h2 id="auto">Let your office computer send the file</h2><p>If your meter program saves a file each night, a small task can send it here, written the same way as your last file by hand. If the headings change, we refuse the file and say so on this page.</p>{ws.sample ? <p>This works in a workspace of your own.</p> : <InboxKey on={!!set.inbox_hash} ready={!!saved} address={env.appUrl} />}</section>
      <section aria-labelledby="gone"><h2 id="gone">Start the readings again</h2><p>For when a file went in with the wrong unit or time zone. Accounts, warnings and credits stay.</p><Remove path="/api/readings" label="Delete all readings" sure="This deletes every reading and monthly total in this workspace. It can't be undone." to="/app/reads" /></section></div>}</>;
}
