import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { local } from "@/engine/clock";
import { oneMeter, pointsOf, spansOf } from "@/product/desk";
import { gallons, longDay, shortDay } from "@/product/words";
import { pageWorkspace } from "@/server/page";
export const metadata: Metadata = { title: "Hour by hour" };
const W = 26, H = 22, X = 74, DAYS = 35;
/** A row for each day and a square for each hour. Each time it opens, that goes in the history. */
export default async function Page({ params }: PageProps<"/app/meters/[id]/hours">) {
  const ws = await pageWorkspace(), { id } = await params; if (!ws.data.find("meter", id)) notFound(); const { b, x } = oneMeter(ws, id), { m, s } = x; if (!s || s.far) notFound(); ws.record("hours.opened", m.number);
  const cells = new Map<string, Map<number, number | null>>(); for (const p of spansOf(m, pointsOf(ws, id))) for (let t = p.from; t < p.to; t += 60) { const at = local(t, b.clock), day = cells.get(at.day) ?? new Map<number, number | null>(); if (!day.size) cells.set(at.day, day); const long = p.to - p.from; day.set(at.hour, p.use === null || (p.use > 0 && long > 90) ? null : (day.get(at.hour) ?? 0) + (p.use * Math.min(60, long)) / long); }
  const days = [...cells].sort(([a], [c]) => (a < c ? 1 : -1)).slice(0, DAYS), all = days.flatMap(([, d]) => [...d.values()]).filter((v): v is number => !!v).sort((a, c) => a - c), big = all[Math.floor(all.length * 0.9)] ?? 1, tint = (v: number) => (v >= big * 0.66 ? "#0f58a6" : v >= big * 0.25 ? "#5e9bd6" : "#b4d3ee");
  return <>
    <p className="crumb"><a href={`/app/meters/${id}`}>Back to {m.name || `meter ${m.number}`}</a></p><h1>Hour by hour</h1><p>{x.says}</p>
    <p className="note">Hours can show when people are home. Don&apos;t print this page or share it. Your name and this visit are in the <a href="/app/history">history</a>. These hours are deleted after {b.set.keep} days.</p>
    <ul className="key"><li><i style={{ background: "#fff" }} />The register stood still</li><li><i style={{ background: "#b4d3ee" }} />A little water</li><li><i style={{ background: "#5e9bd6" }} />More</li><li><i style={{ background: "#0f58a6" }} />Most</li><li><i style={{ background: "repeating-linear-gradient(45deg,#cfcdc3 0 3px,#fff 3px 6px)" }} />Not known</li></ul>
    <div className="wide" tabIndex={0} role="region" aria-label="Water in each hour"><svg className="hours" viewBox={`0 0 ${X + 24 * W + 4} ${22 + days.length * H + 4}`} role="img" aria-label="A row for each day, newest first, and a square for each hour. The table below has the same days in numbers."><defs><pattern id="dark" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="3" height="6" fill="#cfcdc3" /></pattern></defs>
      {[0, 3, 6, 9, 12, 15, 18, 21].map((h) => <text key={h} x={X + h * W} y={14}>{h === 0 ? "12 am" : h < 12 ? `${h} am` : h === 12 ? "12 pm" : `${h - 12} pm`}</text>)}
      {days.map(([day, d], i) => <g key={day}><text x={0} y={22 + i * H + 15}>{shortDay(day)}</text>{Array.from({ length: 24 }, (_, h) => { const v = d.get(h), y = 22 + i * H; return <rect key={h} x={X + h * W + 1} y={y + 1} width={W - 2} height={H - 2} fill={v === undefined || v === null ? "url(#dark)" : v === 0 ? "#fff" : tint(v)} stroke="#c3c7c2" strokeWidth=".6" />; })}</g>)}</svg></div>
    <details><summary>The same days in numbers</summary><div className="wide" tabIndex={0} role="region" aria-label="Water in each day"><table><thead><tr><th scope="col">Day</th><th scope="col" className="num">Gallons</th><th scope="col" className="num">Least in one hour</th><th scope="col" className="num">Hours known</th></tr></thead><tbody>{days.map(([day, d]) => { const v = [...d.values()].filter((n): n is number => n !== null); return <tr key={day}><td>{longDay(day)}</td><td className="num">{v.length ? gallons(v.reduce((n, k) => n + k, 0)) : ""}</td><td className="num">{v.length ? gallons(Math.min(...v)) : ""}</td><td className="num">{v.length}</td></tr>; })}</tbody></table></div></details></>;
}
