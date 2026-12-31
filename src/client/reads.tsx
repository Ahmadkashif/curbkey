"use client";
import { useMemo, useRef, useState } from "react";
import { ZONES } from "@/engine/clock";
import { type Columns, FIELDS, type Field as Name, guessColumns, readReads } from "@/engine/reads";
import { UNITS } from "@/engine/units";
import { fromHead, isZip, openSheet, textOf } from "@/product/sheet";
import { readText } from "@/engine/table";
import { ACCOUNT_FIELDS, type AccountColumns, type LayoutIn } from "@/product/types";
import { gallons, longDay, many } from "@/product/words";
import { local } from "@/engine/clock";
import { Form } from "./form";
import { send } from "./send";

type Bad = { row: number; why: string };
type Look = { rows: number; meters: number; fresh: number; badCount: number; bad: Bad[]; first: string | null; last: string | null; perDay: number | null; better: { unit: string; name: string }[] };
type Saved = LayoutIn & { head: string[] };
/** Enough of a big CSV to show its columns. The whole file is read on the server. */
async function peek(file: File): Promise<string[][]> {
  if (file.size > 30e6) throw new Error("That file is over 30 MB. Split it by date and add each part."); if (!file.size) throw new Error("That file is empty.");
  const start = new Uint8Array(await file.slice(0, 200_000).arrayBuffer()); if (isZip(start) || file.size <= 200_000) return openSheet(file.name, new Uint8Array(await file.arrayBuffer())).rows; if (/\.xls$/i.test(file.name)) throw new Error("That is an old Excel file. Save it as .xlsx or CSV first.");
  // A cut can fall inside a sign, so the last line goes.
  const text = textOf(start), { rows } = fromHead(readText(text.slice(0, text.lastIndexOf("\n")))); if (rows.length < 2) throw new Error("We found no rows in that file."); return rows;
}
const BadList = ({ bad, count }: { bad: Bad[]; count: number }) => (count ? <details><summary>{many(count, "row")} we can&apos;t use</summary><ul>{bad.map((b, i) => <li key={i}>Row {b.row}: {b.why}</li>)}</ul></details> : null);
const Pick = ({ id, label, value, all, onChange }: { id: string; label: string; value: string; all: Record<string, string>; onChange: (v: string) => void }) => <p data-part="field"><label htmlFor={id}>{label}</label><select id={id} value={value} onChange={(e) => onChange(e.target.value)}>{Object.entries(all).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></p>;
const guessUnit = (head: string): LayoutIn["unit"] | null => (/\bccf\b|\bhcf\b|100 ?cf|100 ?cu/i.test(head) ? "ccf" : /cubic ?f|\bcf\b|cu\.? ?ft/i.test(head) ? "cf" : /kgal|1,?000 ?gal/i.test(head) ? "kgal" : /gal/i.test(head) ? "gal" : /\bm3\b|cubic ?m/i.test(head) ? "m3" : null);
const sample = async (name: string) => { const r = await fetch(`/api/samples/${name}`); if (!r.ok) throw new Error("The sample can't be opened just now."); return new File([await r.blob()], name, { type: "text/csv" }); };

export function ReadForm({ saved, zone, tryIt }: { saved: Saved | null; zone: string; tryIt: boolean }) {
  const [file, setFile] = useState<File | null>(null), [rows, setRows] = useState<string[][]>([]), [cols, setCols] = useState<Columns>({}), [unit, setUnit] = useState(""), [kind, setKind] = useState("register"), [every, setEvery] = useState("60"), [stamp, setStamp] = useState("end"), [step, setStep] = useState("1"), [digits, setDigits] = useState(""), [dst, setDst] = useState("change");
  const [say, setSay] = useState(""), [busy, setBusy] = useState(""), [look, setLook] = useState<Look | null>(null), [sure, setSure] = useState(false), [done, setDone] = useState<Look | null>(null), box = useRef<HTMLDivElement>(null), focus = () => setTimeout(() => box.current?.focus(), 0);
  const layout = (): LayoutIn => ({ columns: cols as LayoutIn["columns"], unit: unit as LayoutIn["unit"], kind: kind as LayoutIn["kind"], every: +every, stamp: stamp as LayoutIn["stamp"], step: +step, digits: digits.trim() ? +digits : null, dst: dst as LayoutIn["dst"] });
  const ready = cols.meter !== undefined && cols.when !== undefined && cols.value !== undefined && !!unit && +step > 0;
  const first = useMemo(() => { if (!ready || !rows.length) return []; const l = { ...layout(), clock: { zone: zone as keyof typeof ZONES, dst: dst as "change" } }; const got = readReads(rows.slice(0, 40), l, Math.floor(Date.now() / 60000)); return [...got.meters].flatMap(([m, xs]) => xs.map((x) => ({ m, ...x, at: local(x.t, l.clock) }))).slice(0, 4); }, [rows, cols, unit, kind, every, stamp, step, dst, ready, zone]); // eslint-disable-line react-hooks/exhaustive-deps
  const change = <T,>(set: (v: T) => void) => (v: T) => { set(v); setLook(null); setSure(false); };
  const open = async (f?: File | null) => {
    setSay(""); setDone(null); setLook(null); setSure(false); setRows([]); setFile(null); if (!f) return;
    try {
      const got = await peek(f), head = got[0]!.map((h) => h.trim()), same = saved && saved.head.length === head.length && saved.head.every((h, i) => h === head[i]);
      setFile(f); setRows(got); setCols(same ? saved.columns : guessColumns(head));
      if (saved) { setUnit(saved.unit); setKind(saved.kind); setEvery(String(saved.every)); setStamp(saved.stamp); setStep(String(saved.step)); setDigits(saved.digits === null ? "" : String(saved.digits)); setDst(saved.dst); } else setUnit(guessUnit(head.join(" ")) ?? "");
      focus();
    } catch (e) { setSay((e as Error).message); }
  };
  const post = async (save: boolean) => {
    setBusy(save ? "Saving" : "Checking"); setSay(""); const f = new FormData(); f.set("file", file!); f.set("layout", JSON.stringify(layout())); if (save) { if (sure) f.set("sure", "1"); } else f.set("look", "1");
    try { const out = await send<Look>("/api/readings", f); if (save) { setDone(out); setRows([]); setFile(null); } else setLook(out); focus(); } catch (e) { setSay((e as Error).message); } setBusy("");
  };
  return <div className="sheet">
    <p data-part="field"><label htmlFor="reads">Readings, as CSV or Excel</label><input id="reads" type="file" accept=".csv,.txt,.xlsx,text/csv" onChange={(e) => open(e.target.files?.[0])} /></p>
    {tryIt && <p className="go"><button type="button" className="plain" onClick={async () => { try { await open(await sample("sample-readings.csv")); } catch (e) { setSay((e as Error).message); } }}>Try it with our made-up readings</button> <a href="/api/samples/sample-readings.csv" download>Download the made-up readings</a></p>}
    <p role="alert">{say}</p>
    <div ref={box} tabIndex={-1} className="found">
      {rows.length > 0 && file && <>
        <h3>Check how {file.name} is written</h3>
        <div className="three">{(Object.entries(FIELDS) as [Name, string][]).map(([f, label]) => <p data-part="field" key={f}><label htmlFor={`r-${f}`}>{label}</label><select id={`r-${f}`} value={cols[f] ?? ""} onChange={(e) => change(setCols)({ ...cols, [f]: e.target.value === "" ? undefined : +e.target.value })}><option value="">{f === "time" ? "Not in its own column" : "Choose a column"}</option>{rows[0]!.map((h, i) => <option key={i} value={i}>{h.trim() || `Column ${i + 1}`}</option>)}</select></p>)}
          <Pick id="r-kind" label="What the number is" value={kind} all={{ register: "The number on the meter", use: "Water used since the row before" }} onChange={change(setKind)} />
          <p data-part="field"><label htmlFor="r-unit">Unit</label><select id="r-unit" value={unit} onChange={(e) => change(setUnit)(e.target.value)}><option value="">Choose the unit</option>{Object.entries(UNITS).map(([k, u]) => <option key={k} value={k}>{u.name}</option>)}</select></p></div>
        <details open={kind === "use"}><summary>More about these meters</summary><div className="three">
          <p data-part="field"><label htmlFor="r-step">The meter counts in steps of</label><input id="r-step" inputMode="decimal" value={step} onChange={(e) => change(setStep)(e.target.value)} aria-describedby="h-step" /><small id="h-step">In the unit above. If some meters count in tens, we see that from their readings.</small></p>
          {kind === "register" && <p data-part="field"><label htmlFor="r-digits">Digits on the register, if you know</label><input id="r-digits" inputMode="numeric" value={digits} onChange={(e) => change(setDigits)(e.target.value)} aria-describedby="h-digits" /><small id="h-digits">So 999999 to 000004 counts as going round, and not as a new meter.</small></p>}
          {kind === "use" && <><p data-part="field"><label htmlFor="r-every">Minutes in each row</label><input id="r-every" inputMode="numeric" value={every} onChange={(e) => change(setEvery)(e.target.value)} /></p><Pick id="r-stamp" label="The time on a row is" value={stamp} all={{ end: "the end of that time", start: "the start of that time" }} onChange={change(setStamp)} /></>}
          <Pick id="r-dst" label="In summer, the times in the file" value={dst} all={{ change: "move to summer time", winter: "stay on winter time" }} onChange={change(setDst)} /></div></details>
        {first.length > 0 && <div className="wide" tabIndex={0} role="region" aria-label="The first rows as we read them"><table><thead><tr><th scope="col">Meter</th><th scope="col">Day</th><th scope="col">Time</th><th scope="col">Gallons</th></tr></thead><tbody>{first.map((r, i) => <tr key={i}><td>{r.m}</td><td>{longDay(r.at.day)}</td><td>{r.at.time}</td><td>{gallons(r.v)}</td></tr>)}</tbody></table></div>}
        {ready && !first.length && <p role="status"><b>We can&apos;t read the first rows with these columns.</b></p>}
        {!look && <p className="go"><button type="button" disabled={!ready || !!busy} onClick={() => post(false)}>{busy || "Check the whole file"}</button>{!unit && <span>Choose the unit first. Your meter supplier or the meter&apos;s face says which it is.</span>}</p>}
        {look && <><p role="status"><b>{many(look.rows, "row")} for {many(look.meters, "meter")}, from {longDay(look.first!)} to {longDay(look.last!)}.</b> {look.fresh > 0 && `${many(look.fresh, "meter")} ${look.fresh === 1 ? "is" : "are"} new.`} {look.badCount > 0 && `${many(look.badCount, "row")} can't be used.`}</p><BadList bad={look.bad} count={look.badCount} />
          {look.perDay !== null && <div className="note"><p><b>Is the unit right?</b> With {UNITS[unit as keyof typeof UNITS].name.toLowerCase()}, the middle home here would use {look.perDay.toLocaleString("en-US")} gallons a day. Most homes use between 40 and 500.</p>{look.better.length > 0 && <p className="go">{look.better.slice(0, 3).map((b) => <button key={b.unit} type="button" className="second" onClick={() => change(setUnit)(b.unit)}>Change to {b.name.toLowerCase()}</button>)}</p>}<label className="tick"><input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} />The unit is right</label></div>}
          <p className="go"><button type="button" disabled={!!busy || (look.perDay !== null && !sure)} onClick={() => post(true)}>{busy || "Save these readings"}</button></p></>}</>}
      {done && <div className="note" role="status"><p><b>Saved: {many(done.rows - done.badCount, "reading")} for {many(done.meters, "meter")}, up to {longDay(done.last!)}.</b> {done.badCount ? `${many(done.badCount, "row")} left out.` : ""}</p><p className="go"><a className="button" href="/app">See who to warn</a></p></div>}
    </div>
  </div>;
}

const WORDS: Record<keyof AccountColumns, RegExp> = { meter: /meter|serial|endpoint/i, name: /name|holder|customer(?!.*(no|num|id))/i, service: /service|premise|location|property/i, account: /^(?!.*(holder|name|addr)).*(acc(oun)?t|customer.*(no|num|id))/i, mail: /mail(ing)?.*(addr|street|line)|bill.*addr|^address$/i, city: /city|town/i, state: /^state$|mail.*state/i, zip: /zip|postal/i, email: /e-?mail/i, phone: /phone|mobile|cell/i, letters: /letters? only|opt|no (text|email)/i };
function guess(head: string[]): AccountColumns { const out: AccountColumns = {}, taken = new Set<number>(); for (const f of ["email", "meter", "letters", "phone", "service", "mail", "city", "state", "zip", "account", "name"] as (keyof AccountColumns)[]) { const i = head.findIndex((h, n) => !taken.has(n) && WORDS[f].test(h.trim())); if (i >= 0) { out[f] = i; taken.add(i); } } return out; }
type Took = { meters: number; fresh: number; badCount: number; bad: Bad[]; without: number };
export function AccountsForm({ tryIt }: { tryIt: boolean }) {
  const [file, setFile] = useState<File | null>(null), [rows, setRows] = useState<string[][]>([]), [cols, setCols] = useState<AccountColumns>({}), [say, setSay] = useState(""), [busy, setBusy] = useState(false), [done, setDone] = useState<Took | null>(null), box = useRef<HTMLDivElement>(null), focus = () => setTimeout(() => box.current?.focus(), 0);
  const open = async (f?: File | null) => { setSay(""); setDone(null); setRows([]); setFile(null); if (!f) return; try { const got = await peek(f); setFile(f); setRows(got); setCols(guess(got[0]!)); focus(); } catch (e) { setSay((e as Error).message); } };
  const save = async () => { setBusy(true); setSay(""); const f = new FormData(); f.set("file", file!); f.set("columns", JSON.stringify(cols)); try { setDone(await send<Took>("/api/accounts", f)); setRows([]); setFile(null); focus(); } catch (e) { setSay((e as Error).message); } setBusy(false); };
  return <div className="sheet">
    <p data-part="field"><label htmlFor="accounts">Account list, as CSV or Excel</label><input id="accounts" type="file" accept=".csv,.txt,.xlsx,text/csv" onChange={(e) => open(e.target.files?.[0])} /></p>
    {tryIt && <p className="go"><button type="button" className="plain" onClick={async () => { try { await open(await sample("sample-accounts.csv")); } catch (e) { setSay((e as Error).message); } }}>Try it with our made-up accounts</button> <a href="/api/samples/sample-accounts.csv" download>Download the made-up accounts</a></p>}
    <p role="alert">{say}</p>
    <div ref={box} tabIndex={-1} className="found">
      {rows.length > 0 && file && <><h3>Check the columns of {file.name}</h3><div className="three">{(Object.entries(ACCOUNT_FIELDS) as [keyof AccountColumns, string][]).map(([f, label]) => <p data-part="field" key={f}><label htmlFor={`a-${f}`}>{label}</label><select id={`a-${f}`} value={cols[f] ?? ""} onChange={(e) => setCols({ ...cols, [f]: e.target.value === "" ? undefined : +e.target.value })}><option value="">{f === "meter" ? "Choose a column" : "Not in this list"}</option>{rows[0]!.map((h, i) => <option key={i} value={i}>{h.trim() || `Column ${i + 1}`}</option>)}</select></p>)}</div>
        <div className="wide" tabIndex={0} role="region" aria-label="The first rows of the list"><table><tbody>{rows.slice(1, 4).map((r, i) => <tr key={i}>{(Object.keys(ACCOUNT_FIELDS) as (keyof AccountColumns)[]).filter((f) => cols[f] !== undefined).map((f) => <td key={f}>{r[cols[f]!] ?? ""}</td>)}</tr>)}</tbody></table></div>
        {cols.mail === undefined && <p>Without a mailing address we can&apos;t make letters.</p>}<p className="go"><button type="button" disabled={busy || cols.meter === undefined} onClick={save}>{busy ? "Saving" : "Save these accounts"}</button></p></>}
      {done && <div className="note" role="status"><p><b>{many(done.meters, "meter")} saved{done.fresh ? `, ${done.fresh} of them new` : ""}.</b> {done.without ? `${many(done.without, "meter")} of yours ${done.without === 1 ? "is" : "are"} not in this list and stayed as before.` : ""}</p><BadList bad={done.bad} count={done.badCount} /><p className="go"><a className="button" href="/app">See who to warn</a></p></div>}
    </div>
  </div>;
}
export function InboxKey({ on, ready, address }: { on: boolean; ready: boolean; address: string }) {
  const [key, setKey] = useState("");
  return <>{key ? <div className="note" role="status"><p><b>Copy this key now. We can&apos;t show it again.</b></p><p><code>{key}</code></p><p>On the office computer, run this once a night with your scheduler:</p><p><code>curl --fail -H &quot;Authorization: Bearer {key}&quot; --data-binary @readings.csv {address}/api/inbox</code></p></div> : <p>{on ? "A key is in use." : ready ? "No key yet." : "Add one file by hand first, so we know its columns and unit."}</p>}
    {ready && <div className="go"><Form button={on || key ? "Make a new key" : "Make a key"} action={async () => { setKey((await send<{ key: string }>("/api/inbox/key")).key); }} />{(on || key) && <Form button="Switch the key off" className="off" action={async () => { await send("/api/inbox/key", {}, "DELETE"); window.location.reload(); }} />}</div>}</>;
}
