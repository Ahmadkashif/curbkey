// The town's own water rates, and its own rule for leak credits.

/** Prices are for 1,000 gallons. The last tier has no top. */
export type Rates = { base: number; tiers: { upTo: number | null; price: number }[]; sewer: number; /** Sewer is charged on winter use, so extra water now does not add to it. */ sewerFixed: boolean };
const cents = (n: number) => Math.round(n * 100 + 1e-6) / 100;
export function waterFor(gallons: number, r: Rates): number { let left = Math.max(0, gallons), low = 0, sum = 0; for (const t of r.tiers) { const top = t.upTo === null ? Infinity : t.upTo, part = Math.min(left, top - low); sum += (part / 1000) * t.price; left -= part; low = top; if (left <= 0) break; } return sum; }
export const sewerFor = (gallons: number, r: Rates) => (Math.max(0, gallons) / 1000) * r.sewer;
export function ratesOdd(r: Rates): string | null {
  if (!r.tiers.length) return "Give at least one price."; let low = 0;
  for (const [i, t] of r.tiers.entries()) { if (i === r.tiers.length - 1 ? t.upTo !== null : t.upTo === null) return "Only the last price has no upper end."; if (t.upTo !== null) { if (t.upTo <= low) return "Each price must start where the one before it ends."; low = t.upTo; } }
  return null;
}
/** What the extra water costs on top of the home's normal month. `usual` is gallons in 30 days. */
export function costOf(gallons: number, hours: number, usual: number, r: Rates): number {
  const months = Math.max(1, hours / 720), g = gallons / months; return cents(months * (waterFor(usual + g, r) - waterFor(usual, r) + (r.sewerFixed ? 0 : sewerFor(g, r))));
}

/** A town's leak credit policy, as the town typed it in. */
export type Policy = {
  /** What normal use is taken from. */ basis: "year" | "average";
  /** Use must be at least this many times normal. */ trigger: number;
  /** The part of the extra water and extra sewer that the town takes off, in percent. */ water: number; sewer: number;
  /** At most this many bills. */ bills: number; /** One credit in this many months. 0 for no limit. */ every: number;
  /** The customer has to ask within this many days of the repair. 0 for no limit. */ days: number;
  proof: boolean; /** The most for one credit, in dollars. 0 for no limit. */ cap: number;
};
export type Bill = { from: string; to: string; gallons: number; /** Normal use for a bill of this length. */ usual: number };
export type Ask = { bills: Bill[]; repaired: string | null; asked: string; proof: boolean; /** The day of the last credit for this account. */ last: string | null };
export type Line = { bill: Bill; extra: number; waterOver: number; sewerOver: number; water: number; sewer: number };
export type Credit = { lines: Line[]; total: number; capped: boolean; /** What the policy asks for and this request does not meet. */ misses: string[]; full: number };
const DAY = 86400000;
export function credit(a: Ask, p: Policy, r: Rates): Credit {
  const misses: string[] = [], lines: Line[] = [];
  if (!a.bills.length) misses.push("No bill is chosen.");
  if (a.bills.length > p.bills) misses.push(`The policy covers ${p.bills} ${p.bills === 1 ? "bill" : "bills"} and ${a.bills.length} are chosen.`);
  if (p.proof && !a.proof) misses.push("The policy asks for proof of the repair, and none is noted.");
  if (p.proof && !a.repaired) misses.push("There is no repair date.");
  if (p.days && a.repaired && Date.parse(a.asked) - Date.parse(a.repaired) > p.days * DAY) misses.push(`The request came more than ${p.days} days after the repair.`);
  if (a.repaired && a.repaired > a.asked) misses.push("The repair date is later than the request.");
  if (p.every && a.last) { const d = new Date(`${a.last}T00:00:00Z`), day = d.getUTCDate(); d.setUTCMonth(d.getUTCMonth() + p.every); if (d.getUTCDate() !== day) d.setUTCDate(0); if (a.asked < d.toISOString().slice(0, 10)) misses.push(`There was a credit on ${a.last}. The policy allows one in ${p.every} months.`); }
  for (const b of a.bills) {
    if (b.gallons < p.trigger * b.usual) misses.push(`The bill from ${b.from} is ${b.usual ? (b.gallons / b.usual).toFixed(1) : "0"} times normal. The policy starts at ${p.trigger} times.`);
    const extra = Math.max(0, b.gallons - b.usual), waterOver = cents(waterFor(b.gallons, r) - waterFor(Math.min(b.usual, b.gallons), r)), sewerOver = r.sewerFixed ? 0 : cents(sewerFor(extra, r));
    lines.push({ bill: b, extra, waterOver, sewerOver, water: cents((waterOver * p.water) / 100), sewer: cents((sewerOver * p.sewer) / 100) });
  }
  const full = cents(lines.reduce((n, l) => n + l.water + l.sewer, 0)), total = p.cap ? Math.min(full, p.cap) : full;
  return { lines, total, capped: total < full, misses, full };
}
