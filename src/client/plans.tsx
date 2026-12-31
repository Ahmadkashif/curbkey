"use client";
import { useState } from "react";
import Link from "next/link";
const STEPS = [100, 200, 300, 400, 500, 750, 1000, 1500, 2000, 2500, 3500, 5000, 7500, 10000]; type P = { id: string; name: string; monthly: number; meters: number; people: number };
/** Lids in the grass, one for each 100 meters. */
export function Plans({ plans }: { plans: P[] }) {
  const [i, setI] = useState(6), n = STEPS[i]!, fit = plans.find((p) => p.meters >= n)!, year = (fit.monthly * 12) / n;
  return <><div className="lids"><p><label htmlFor="n">Water meters in your town</label><output htmlFor="n">{n.toLocaleString("en-US")}</output><input id="n" type="range" min={0} max={STEPS.length - 1} value={i} onChange={(e) => setI(+e.target.value)} aria-valuetext={`${n.toLocaleString("en-US")} meters`} /></p>
    <div aria-hidden="true">{Array.from({ length: Math.ceil(n / 100) }, (_, k) => <i key={k} />)}</div><p className="fit" role="status"><b>{fit.name}: ${fit.monthly} a month.</b> That is ${year.toFixed(2)} a meter each year. Each lid stands for 100 meters.</p></div>
    <div className="wide" tabIndex={0} role="region" aria-label="Plans"><table className="plans"><thead><tr><th scope="col">Plan</th><th scope="col">Meters</th><th scope="col">People</th><th scope="col">A month</th><th scope="col"><span className="vh">Start</span></th></tr></thead><tbody>{plans.map((p) => <tr key={p.id} data-on={p.id === fit.id || undefined}><th scope="row">{p.name}</th><td>up to {p.meters.toLocaleString("en-US")}</td><td>{p.people}</td><td><b>${p.monthly}</b></td><td><Link href="/sign-up" aria-label={`Start free with ${p.name}`}>Start free</Link></td></tr>)}</tbody></table></div></>;
}
