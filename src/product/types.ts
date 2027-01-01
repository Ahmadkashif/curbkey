import { z } from "zod";
import { ZONES } from "../engine/clock.ts";
import type { Check } from "../engine/check.ts";
import type { Credit, Policy, Rates } from "../engine/money.ts";
import type { Layout } from "../engine/reads.ts";
import { UNITS } from "../engine/units.ts";
import type { High } from "../engine/use.ts";

export type SetupRow = { id: string; zone: keyof typeof ZONES; phone: string; address: string; layout: string; wait: number; strong: number; keep: number; idle: number; rates: string; policy: string; letters: string; inbox_hash: string | null; updated_at: string };
export type MeterRow = { id: string; number: string; account: string; name: string; service: string; mail: string; email: string; phone: string; letters_only: number; kind: "register" | "use"; every: number; gal: number; step: number; digits: number | null; state: string; end_t: number | null; quiet_until: string | null; quiet_why: string; note: string; created_at: string };
export type ArrivalRow = { id: string; what: "readings" | "accounts"; name: string; by_name: string; rows: number; meters: number; bad_count: number; bad: string; first_t: number | null; last_t: number | null; refused: string; created_at: string };
export type Kind = "run" | "high";
export type How = "letter" | "email" | "text";
export type NoticeRow = { id: string; meter_id: string; batch: string; kind: Kind; how: How; sent_to: string; words: string; since_t: number | null; data_t: number | null; flow: number | null; gallons: number | null; cost: number | null; stopped_t: number | null; by_name: string; created_at: string };
/** A warning somebody said didn't go out. */
export type BackRow = { id: string; meter_id: string; batch: string; how: How; sent_to: string; words: string; by_name: string; made_at: string; back_by: string; created_at: string };
export type ClaimRow = { id: string; meter_id: string; bills: string; repaired: string | null; asked: string; proof: number; file_id: string | null; note: string; status: "open" | "approved" | "declined"; result: string; total: number | null; reason: string; by_name: string; decided_by: string | null; decided_at: string | null; finished_at: string | null; created_at: string };
/** What the last check found, kept with the meter. */
export type State = { check: Check; far: boolean; high: High | null; /** The register has not moved since then. */ idle: number | null; /** The last time the register went back. */ back: number | null; first: number; last: number; count: number; /** What the meter counts in, in gallons. */ step: number; /** Gallons in 30 normal days. */ usual: number | null };

export type Box = "warn" | "again" | "told" | "watch" | "quiet" | "clear" | "cant" | "stale" | "new";
export const BOXES: Record<Box, string> = { warn: "To warn", again: "Still going, warn again", told: "Told already", watch: "Watching", quiet: "Set aside", clear: "Water stops", cant: "Can't tell", stale: "No new readings", new: "No readings yet" };
export type Meter = { m: MeterRow; s: State | null; box: Box; kind: Kind | null; /** One line in plain words. */ says: string; last: NoticeRow | null; cost: number | null };

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Give a date.").refine((d) => { const t = new Date(`${d}T12:00:00Z`); return !Number.isNaN(t.getTime()) && t.toISOString().slice(0, 10) === d; }, "That date doesn't exist."), num = (name: string, low: number, high: number) => z.preprocess((v) => (typeof v === "string" ? (v.trim() === "" ? undefined : Number(v.replace(/[$,\s]/g, ""))) : v), z.number({ error: `${name} must be a number.` }).min(low, `${name} can't be below ${low.toLocaleString("en-US")}.`).max(high, `${name} can't be above ${high.toLocaleString("en-US")}.`));
const flag = z.preprocess((v) => (v === "on" || v === "true" || v === 1 ? true : v === undefined || v === "" || v === "false" || v === 0 ? false : v), z.boolean()), line = (max: number) => z.string().trim().max(max, `Use at most ${max} characters.`), column = z.number().int().min(0).max(500);

export const Zone = z.enum(Object.keys(ZONES) as [keyof typeof ZONES]);
export const ChangeSetup = z.object({ zone: Zone, phone: line(40), address: line(200), wait: num("Days to wait", 7, 180), strong: num("The flow to warn about after one day", 0, 5000), keep: num("Days to keep hourly readings", 70, 400), idle: num("Days without movement", 14, 400) });
export type ChangeSetup = z.infer<typeof ChangeSetup>;
export const LayoutIn = z.object({
  columns: z.object({ meter: column, when: column, value: column, time: column.optional() }), unit: z.enum(Object.keys(UNITS) as [keyof typeof UNITS]), kind: z.enum(["register", "use"]), every: num("Minutes in each row", 5, 1440), stamp: z.enum(["end", "start"]),
  step: num("The step", 0.0001, 100000).refine((n) => n > 0), digits: z.preprocess((v) => (v === "" || v === undefined ? null : v), z.union([z.null(), num("Digits", 3, 12)])), dst: z.enum(["change", "winter"]),
});
export type LayoutIn = z.infer<typeof LayoutIn>;
export const layoutFor = (l: LayoutIn, zone: SetupRow["zone"]): Layout => ({ ...l, clock: { zone, dst: l.dst } });
export const ACCOUNT_FIELDS = { meter: "Meter number", name: "Account holder", service: "Address of the home", account: "Account number", mail: "Mailing address", city: "City of the mailing address", state: "State of the mailing address", zip: "ZIP of the mailing address", email: "Email", phone: "Phone for texts", letters: "Letters only (no email, no texts)" } as const;
export type AccountColumns = Partial<Record<keyof typeof ACCOUNT_FIELDS, number>>;
export const AccountColumnsIn = z.partialRecord(z.enum(Object.keys(ACCOUNT_FIELDS) as [keyof typeof ACCOUNT_FIELDS]), column).refine((c) => c.meter !== undefined, "Choose the column with the meter number.");
export const RatesIn = z.object({ base: num("The base charge", 0, 1000), tiers: z.array(z.object({ upTo: z.union([z.null(), num("Up to", 1, 10_000_000)]), price: num("The price", 0, 1000) })).min(1, "Give at least one price.").max(6), sewer: num("The sewer price", 0, 1000), sewerFixed: flag }) satisfies z.ZodType<Rates>;
export const PolicyIn = z.object({ basis: z.enum(["year", "average"]), trigger: num("Times normal", 1, 20), water: num("Water percent", 0, 100), sewer: num("Sewer percent", 0, 100), bills: num("Bills", 1, 6), every: num("Months between credits", 0, 120), days: num("Days to ask", 0, 730), proof: flag, cap: num("The most for one credit", 0, 100_000) }) satisfies z.ZodType<Policy>;
export const Patch = z.object({ quiet: z.object({ until: day, why: line(200).min(1, "Say why.") }).nullable().optional(), note: line(1000).optional(), lettersOnly: z.boolean().optional(), name: line(120).optional(), service: line(200).optional(), mail: line(300).optional(), email: z.union([z.literal(""), z.email("That email address isn't complete.")]).optional(), phone: line(40).optional(), account: line(60).optional() });
export type Patch = z.infer<typeof Patch>;
export const SendIn = z.object({ meters: z.array(z.string().max(64)).min(1, "Choose at least one meter.").max(500, "Choose at most 500 at a time."), how: z.enum(["letter", "email", "text"]) });
export const BillIn = z.object({ from: day, to: day, gallons: num("Gallons on the bill", 0, 10_000_000), usual: num("Normal gallons", 0, 10_000_000) }).refine((b) => b.to > b.from, "A bill must end after it starts.");
export const ClaimIn = z.object({ meter: z.string().max(64), bills: z.array(BillIn).min(1, "Add at least one bill.").max(6), repaired: z.union([z.literal("").transform(() => null), z.null(), day]), asked: day, proof: flag, note: line(1000), file: z.union([z.literal("").transform(() => null), z.null(), z.string().max(64)]).optional() });
export type ClaimIn = z.infer<typeof ClaimIn>;
export const Decide = z.object({ yes: z.boolean(), reason: line(500) });
export type Decided = { credit: Credit; policy: Policy; rates: Rates };
