import type { Metadata } from "next";
import { history } from "@/server/audit";
import { pageWorkspace } from "@/server/page";
import { clockOf, setupOf } from "@/product/desk";
import { local } from "@/engine/clock";
export const metadata: Metadata = { title: "History" };
const says: Record<string, string> = { "workspace.created": "made the workspace", "workspace.exported": "downloaded the whole workspace", "file.added": "added a receipt", "file.deleted": "deleted a receipt", "setup.changed": "changed the rules", "rates.changed": "changed the rates", "policy.changed": "changed the credit policy", "letters.changed": "changed the words of the letters", "readings.added": "added readings", "readings.deleted": "deleted all readings", "accounts.added": "added accounts", "inbox.on": "made a key for automatic files", "inbox.off": "switched automatic files off", "meter.quiet": "set a meter aside", "meter.unquiet": "watched a meter again", "meter.changed": "changed a meter's account", "meter.deleted": "deleted a meter", "warned.letter": "made letters", "warned.email": "sent emails", "warned.text": "made a file of texts", "warned.undone": "took warnings back that didn't go out", "list.downloaded": "downloaded a list of meters", "hours.opened": "opened the hours of a meter", "check.opened": "opened the meter check", "credit.asked": "started a leak credit", "credit.approved": "approved a leak credit", "credit.declined": "declined a leak credit", "credit.deleted": "deleted a leak credit request" };
export default async function Page() {
  const ws = await pageWorkspace();
  // Times are shown on the town's clock.
  const clock = clockOf(setupOf(ws)), when = (at: string) => { const t = local(Date.parse(at) / 60000, clock); return `${t.day} ${t.time}`; };
  return <><h1>History</h1><p>The last 200 changes. The full record, with every line as it was, is in the export.</p>
    <ul className="log">{history(ws.id, { count: 200 }).map((h) => <li key={h.id}><time dateTime={h.at}>{when(h.at)}</time> <b>{h.user_name}</b> {says[h.action] ?? h.action.replace(".", " ")}{h.subject && `: ${h.subject}`}</li>)}</ul></>;
}
