"use client";
import { useMemo, useState } from "react";
import { check, spans } from "@/engine/check";
import { homeReads, homeUse, type Home } from "@/engine/home";
import { highByDay } from "@/engine/use";
import { gallons } from "@/product/words";

// Four weeks at a made-up home. The page shows the last one. The verdict comes from the same code that reads a town's file.
const START = Date.UTC(2026, 5, 1) / 60000, WEEK = 21 * 24, ALL = 28 * 24, base: Home = { seed: 11, hours: ALL, people: 2, begin: 418_260 };
const CASES = { toilet: "A running toilet", plain: "An ordinary week", garden: "Garden watered at night", still: "No water used", swap: "A new meter put in" } as const; type Case = keyof typeof CASES;
const SWAP = WEEK + 3 * 24 + 10, HOMES: Record<Case, Home> = { plain: base, toilet: { ...base, extras: [{ from: WEEK + 26, to: ALL, flow: 9 }] }, garden: { ...base, extras: [{ from: 0, to: ALL, flow: 45, only: [1, 5] }] }, still: { ...base, off: [[WEEK + 20, ALL]] }, swap: base };
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"], LONG = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const when = (t: number) => { const h = Math.round((t - START) / 60), at = h % 24; return `${LONG[Math.floor(h / 24) % 7]} at ${at === 0 ? "midnight" : at === 12 ? "noon" : at < 12 ? `${at}\u00a0am` : `${at - 12}\u00a0pm`}`; };
function readsOf(c: Case) { const r = homeReads(HOMES[c], START); return c === "swap" ? r.map((x, i) => (i > SWAP ? { t: x.t, v: x.v - r[SWAP]!.v } : x)) : r; }

export function Scene() {
  const [c, setC] = useState<Case>("toilet"), [n, setN] = useState(7 * 24), reads = useMemo(() => readsOf(c), [c]), use = useMemo(() => homeUse(HOMES[c]), [c]);
  const at = WEEK + n, seen = reads.slice(0, at + 1), k = useMemo(() => check(seen, 1), [seen]), ss = spans(seen), high = highByDay(ss), back = ss.findLast((x) => x.why === "back"), now = use[at - 1] ?? 0, warn = k.verdict === "running";
  const [head, more] = warn ? [`Water has not stopped since ${when(k.since!)}.`, `At least ${gallons(k.flow)} gallons an hour, all that time. This home goes on the list.`]
    : k.verdict === "watch" ? [`No long stop since ${when(k.since!)}.`, "Too soon to say. A busy home can look the same, so we wait a few more days."]
    : k.verdict === "blind" ? ["We can't tell yet.", "The register went back, as it does with a new meter. We don't count that jump as water, and we start again from there."]
    : back ? [`The register went back on ${when(back.to)}.`, k.verdict === "stops" ? "That is what a new meter does. We don't count the jump as water. Water stops here, so nobody to warn." : "We start again from there."]
    : k.hours >= 30 ? [`No long stop for ${Math.floor(k.hours)} hours.`, "Too soon to say. We wait two days."]
    : high ? ["Water stops, but use is well above normal.", "This home gets a different letter, one that doesn't speak of running water."] : ["Water stops. Nobody to warn.", k.hours ? `The last long stop ended on ${when(k.since!)}.` : "The register stands still."];
  const digits = String(Math.floor(seen.at(-1)!.v)).padStart(7, "0"), sweep = (use.slice(0, at).reduce((a, b) => a + b, 0) % 10) * 36;
  return <div className="scene">
    <div className="pit"><svg viewBox="0 0 560 420" role="img" aria-label={`A water meter in its box in the lawn. The register shows ${digits.replace(/^0+/, "") || 0} gallons. The small wheel ${now > 0 ? "turns" : "stands still"}.`}>
      <g stroke="#8fae5f" strokeWidth="3" strokeLinecap="round" fill="none">{[[40, 60], [96, 380], [505, 40], [530, 330], [18, 240], [470, 396], [250, 18]].map(([x, y]) => <path key={x} d={`M${x} ${y}l-6-13m6 13l1-17m-1 17l8-12`} />)}</g>
      <rect x="78" y="38" width="404" height="344" rx="26" fill="#cfcdc3" /><rect x="78" y="38" width="404" height="334" rx="26" fill="#e4e3dc" /><rect x="106" y="66" width="348" height="278" rx="14" fill="#2b2a24" /><path d="M106 205h48m252 0h48" stroke="#8a5d1c" strokeWidth="54" /><path d="M106 190h48m252 0h48" stroke="#c98f3f" strokeWidth="10" />
      <circle cx="280" cy="205" r="141" fill="#8a5d1c" /><circle cx="280" cy="203" r="137" fill="#c98f3f" /><circle cx="280" cy="203" r="121" fill="#fff" /><circle cx="280" cy="203" r="121" fill="none" stroke="#15252c" strokeWidth="3" />
      {Array.from({ length: 50 }, (_, i) => <path key={i} d={`M280 ${i % 5 ? 88 : 86}v${i % 5 ? 7 : 14}`} stroke="#15252c" strokeWidth={i % 5 ? 1.5 : 3} transform={`rotate(${i * 7.2} 280 203)`} />)}
      {Array.from({ length: 10 }, (_, i) => { const a = (i * Math.PI) / 5; return <text key={i} x={(280 + Math.sin(a) * 90).toFixed(1)} y={(208 - Math.cos(a) * 90).toFixed(1)} textAnchor="middle" fontSize="16" fontWeight="700" fill="#15252c">{i}</text>; })}
      <g aria-hidden="true">{[...digits].map((d, i) => <g key={i}><rect x={207 + i * 21} y="216" width="19" height="30" fill={i === 6 ? "#fff" : "#15252c"} stroke="#15252c" /><text x={216.5 + i * 21} y="238" textAnchor="middle" fontSize="20" fontWeight="700" fill={i === 6 ? "#15252c" : "#fff"}>{d}</text></g>)}<text x="280" y="262" textAnchor="middle" fontSize="11" fontWeight="600" fill="#4d6068">US gallons</text></g>
      <g transform="translate(280 157)"><circle r="17" fill="#f2f3ee" stroke="#15252c" /><g className={now > 0 ? "spin" : undefined} style={{ animationDuration: `${Math.max(0.6, 9 / Math.max(now, 1))}s` }}><path d="M0-14L4-4 14 0 4 4 0 14-4 4-14 0-4-4z" fill="#b9301d" /></g></g>
      <g transform={`rotate(${sweep.toFixed(1)} 280 203)`}><path d="M278 226h4l1.500-118h-7z" fill="#b9301d" /></g><circle cx="280" cy="203" r="7" fill="#15252c" />
    </svg><p className="tell" data-warn={warn || undefined} role="status"><b>{head}</b> {more}</p></div>
    <div className="walkway"><fieldset><legend>Choose a week at this made-up home</legend><div>{(Object.keys(CASES) as Case[]).map((x) => <label key={x}><input type="radio" name="case" checked={c === x} onChange={() => setC(x)} />{CASES[x]}</label>)}</div></fieldset>
      <ol className="slabs" aria-label="Seven days, a paint mark for each hour with water">{DAYS.map((d, i) => { const hours = use.slice(WEEK + i * 24, WEEK + i * 24 + 24); return <li key={d}><span>{d}</span><svg viewBox="0 0 96 40" preserveAspectRatio="none" role="img" aria-label={`${LONG[i]}: water in ${hours.filter((u) => u > 0).length} of 24 hours`}>{hours.map((u, h) => { const past = i * 24 + h < n, tall = Math.min(38, 12 + 7 * Math.log2(1 + u)); return u > 0 && <path key={h} d={`M${h * 4 + 0.3} ${40 - tall}l3.300 ${(h * 7) % 3}v${tall - ((h * 7) % 3)}h-3.200z`} fill={past ? "#0f58a6" : "#b9bdb8"} />; })}</svg></li>; })}</ol>
      <p className="drag"><label htmlFor="hour">Move through the week. Each mark is an hour with water, and a gap is a stop.</label><input id="hour" type="range" min={1} max={168} value={n} onChange={(e) => setN(+e.target.value)} aria-valuetext={when(START + at * 60)} /></p></div>
  </div>;
}
