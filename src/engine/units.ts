/** What one step of the file's number is worth in gallons. The town chooses. We never guess. */
export const UNITS = {
  gal: { name: "Gallons", gal: 1 },
  gal10: { name: "Tens of gallons", gal: 10 },
  gal100: { name: "Hundreds of gallons", gal: 100 },
  kgal: { name: "Thousands of gallons", gal: 1000 },
  cf: { name: "Cubic feet", gal: 7.480519 },
  ccf: { name: "Hundreds of cubic feet (CCF, HCF)", gal: 748.0519 },
  l: { name: "Litres", gal: 0.2641721 },
  m3: { name: "Cubic metres", gal: 264.1721 },
} as const;
export type Unit = keyof typeof UNITS;
/** The middle home's use in a day should land in here. Outside it, the unit is probably wrong. */
export const LIKELY = { low: 40, high: 500 };
/** Another unit that would put the middle home in the likely range, best first. */
export function likelier(perDay: number, unit: Unit): Unit[] {
  if (perDay >= LIKELY.low && perDay <= LIKELY.high) return [];
  const raw = perDay / UNITS[unit].gal, off = (u: Unit) => Math.abs(Math.log((raw * UNITS[u].gal) / 150));
  return (Object.keys(UNITS) as Unit[]).filter((u) => { const x = raw * UNITS[u].gal; return u !== unit && x >= LIKELY.low && x <= LIKELY.high; }).sort((a, b) => off(a) - off(b));
}
