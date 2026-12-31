import { type Extra, homeReads } from "../../src/engine/home";
export const layout = { columns: { meter: 0, when: 1, value: 2 }, unit: "gal", kind: "register", every: 60, stamp: "end", step: 1, digits: null, dst: "change" };
export const lastHour = () => Math.floor(Date.now() / 3600_000) * 60 - 60;
/** The clock in Kansas, as a meter program would write it. */
export const clockText = (t: number) => new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Chicago", dateStyle: "short", timeStyle: "short" }).format(t * 60000);
type Opts = { days?: number; leak?: number; leakHours?: number; /** Hours between the last reading and now. */ ago?: number; extras?: (hours: number) => Extra[]; off?: boolean; times?: number };
export function rowsFor(numbers: string[], { days = 30, leak = 0, leakHours = 100, ago = 0, extras, off, times = 1 }: Opts = {}): string[] {
  const end = lastHour() - ago * 60, h = days * 24, start = end - h * 60;
  return numbers.flatMap((n, i) => homeReads({ seed: 50 + i, hours: h, begin: 5000, starts: new Date((start - 360) * 60000).getUTCHours(), extras: extras?.(h) ?? (leak ? [{ from: h - leakHours, to: h, flow: leak }] : []), off: off ? [[0, h]] : [] }, start).map((r) => `${n},${clockText(r.t)},${r.v * times}`));
}
export function readingsFile(numbers: string[], o: Opts & { more?: object; sure?: boolean; look?: boolean; name?: string } = {}): FormData { return sheet(rowsFor(numbers, o), o); }
export function sheet(rows: string[], { more = {}, sure = false, look = false, name = "readings.csv", head = "Meter,Read Time,Reading" }: { more?: object; sure?: boolean; look?: boolean; name?: string; head?: string } = {}): FormData {
  const f = new FormData(); f.set("file", new File([[head, ...rows].join("\n")], name)); f.set("layout", JSON.stringify({ ...layout, ...more })); if (sure) f.set("sure", "1"); if (look) f.set("look", "1"); return f;
}
export const accountsFile = (rows: string[], head = "Meter,Name,Service,Mail,Email,Phone,Letters only") => { const f = new FormData(); f.set("file", new File([[head, ...rows].join("\n")], "accounts.csv")); f.set("columns", JSON.stringify({ meter: 0, name: 1, service: 2, mail: 3, email: 4, phone: 5, letters: 6 })); return f; };
