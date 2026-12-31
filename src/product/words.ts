export const many = (n: number, one: string, more = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : more}`;
const noon = (d: string) => new Date(`${d.slice(0, 10)}T12:00:00Z`);
export const longDay = (d: string) => noon(d).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
export const shortDay = (d: string) => noon(d).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
export const weekDay = (d: string) => noon(d).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });
export const monthName = (m: string) => noon(`${m}-01`).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
export const money = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const addDays = (d: string, n: number) => new Date(noon(d).getTime() + n * 86_400_000).toISOString().slice(0, 10);
export const daysFrom = (a: string, b: string) => Math.round((noon(b).getTime() - noon(a).getTime()) / 86_400_000);
/** Gallons in words a person can use: whole numbers, and one decimal below 10. */
export const gallons = (n: number) => (n < 9.95 ? String(Math.floor(n * 10 + 1e-6) / 10) : Math.floor(n + 1e-6).toLocaleString("en-US"));
/** A made-up looking precision helps nobody: 1,836 gallons is "about 1,800". */
export const about = (n: number) => { const k = n < 100 ? 1 : 10 ** (Math.floor(Math.log10(n)) - 1); return (Math.round(n / k) * k).toLocaleString("en-US"); };
/** Keeps a spreadsheet from running a cell as a formula. */
const cell = (c: string | number | null) => { const s = c === null ? "" : typeof c === "number" ? String(c) : c.replace(/^(?=[=+\-@\t\r])/, "'"); return /[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s; };
export const csv = (rows: (string | number | null)[][]) => `\ufeff${rows.map((r) => r.map(cell).join(",")).join("\r\n")}\r\n`;
