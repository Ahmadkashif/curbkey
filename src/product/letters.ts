// The words that go out. A town may change them, but not into a claim that the readings can't carry.
import { type Clock, local } from "../engine/clock.ts";
import type { Kind, MeterRow, SetupRow, State } from "./types.ts";
import { about, gallons, money, weekDay, longDay } from "./words.ts";

export type Letters = { run: string; high: string; runText: string; highText: string };
export const DEFAULTS: Letters = {
  run: `Dear {name},

Water has not stopped running through the meter at {address} {since}. At least {flow} gallons an hour went through it all that time. That comes to about {gallons} gallons so far. {cost}

Some homes have a reason for this, such as a water softener, an ice maker or watering at night. If you don't know of one, this is a quick way to look:

1. Turn off every tap and every machine that uses water.
2. Look at the meter. If the small wheel or the last number still moves, water is running somewhere.
3. Put a few drops of food coloring in each toilet tank and don't flush for ten minutes. If color shows in the bowl, water is getting past the valve.

If you rent this home to someone, please pass this letter on to them.

Our readings go up to {until}. If the water has stopped since then, you can put this letter aside. If you have a question, call us at {phone}.`,
  high: `Dear {name},

Use at {address} is well above this home's normal. Between {from} and {until} it was about {now} gallons a day. Normal for this home is about {usual} gallons a day. {cost}

There may be a good reason, such as guests, a new garden or a pool. This reading can't show why. If you don't know of a reason, look at the meter with every tap turned off. If it still moves, water is running somewhere.

If you rent this home to someone, please pass this letter on to them.

If you have a question, call us at {phone}.`,
  runText: "{town}: Water has not stopped running through the meter at {address} {since}. Please check toilets and taps. Questions: {phone}. Reply STOP to get no more texts.",
  highText: "{town}: Water use at {address} is well above this home's normal, about {now} gallons a day. Questions: {phone}. Reply STOP to get no more texts.",
};
export const LETTER_NAMES: Record<keyof Letters, string> = { run: "Letter and email: water has not stopped", high: "Letter and email: use is well above normal", runText: "Text: water has not stopped", highText: "Text: use is well above normal" };
const MAY: Record<keyof Letters, string[]> = { run: ["name", "address", "since", "until", "flow", "gallons", "cost", "phone", "town", "meter", "account"], high: ["name", "address", "from", "until", "now", "usual", "cost", "phone", "town", "meter", "account"], runText: ["address", "since", "flow", "phone", "town"], highText: ["address", "now", "usual", "phone", "town"] };
const MUST: Record<keyof Letters, string[]> = { run: ["address", "since"], high: ["address"], runText: ["address"], highText: ["address"] };

/** What no page, letter or file of ours may say: that a home has nobody in it, or that there is a leak. */
const NEVER: [RegExp, string][] = [
  [/\b(empty|vacant|unoccupied|abandoned|away|on vacation|on holiday|out of town|nobody|no ?one)\b|\bnot (at )?home\b/i, "Don't write that a home seems empty or that nobody is there. A letter can be read by anyone who opens the mailbox."],
  [/\byou(r (home|house|toilet|pipe|property))?( may| might| must| probably| likely)?( have| has|'ve got)( got)?( a| an)?( \w+)? leak\b|\bthere is an? (\w+ )?leak\b|\b(is|are) leaking\b|\bleak (was )?(found|detected)\b/i, "Don't write that there is a leak. The meter shows that water runs, not why."],
];
export function oddWords(which: keyof Letters, text: string): string | null {
  if (!text.trim()) return "The words are missing.";
  for (const [no, why] of NEVER) if (no.test(text)) return why;
  for (const [, k] of text.matchAll(/\{(\w*)\}/g)) if (!MAY[which].includes(k!)) return `We don't know {${k}}. Here you can use ${MAY[which].map((x) => `{${x}}`).join(", ")}.`;
  for (const k of MUST[which]) if (!text.includes(`{${k}}`)) return `Keep {${k}} in the text, so the reader knows what it is about.`;
  if (which.endsWith("Text") && !/\bSTOP\b/.test(text)) return "Keep the words that say how to stop the texts, with STOP in capitals.";
  if (which.endsWith("Text") && text.length > 300) return "Keep a text under 300 characters.";
  return text.length > 5000 ? "Keep a letter under 5,000 characters." : null;
}
export const lettersOf = (s: SetupRow): Letters => ({ ...DEFAULTS, ...(s.letters ? (JSON.parse(s.letters) as Partial<Letters>) : {}) });
export function sinceWords(s: State, c: Clock): string { const at = local(s.check.since!, c); return s.check.always ? `in all of our readings, which start on ${weekDay(at.day)}` : `since ${weekDay(at.day)}`; }

export function wordsFor(kind: Kind, short: boolean, m: MeterRow, s: State, set: SetupRow, town: string, clock: Clock, cost: number | null): string {
  const t = lettersOf(set), h = s.high, all: Record<string, string> = {
    name: m.name || "customer", address: m.service || `meter ${m.number}`, town, phone: set.phone || "the town office", meter: m.number, account: m.account, until: longDay(local(kind === "high" && h ? h.end : s.last, clock).day),
    since: s.check.since === null ? "" : sinceWords(s, clock), flow: gallons(s.check.flow), gallons: about(s.check.gallons),
    from: h ? longDay(local(h.start, clock).day) : "", now: h ? about(h.now) : "", usual: h ? about(h.usual) : "",
    cost: cost !== null && cost >= 1 ? `At the town's rates, the extra water ${kind === "run" ? "so far " : ""}costs about ${money(cost).replace(/\.\d+$/, "")}.` : "",
  };
  const text = t[short ? (kind === "run" ? "runText" : "highText") : kind].replace(/\{(\w+)\}/g, (_, k: string) => all[k] ?? "");
  return text.replace(/[ \t]+$/gm, "").replace(/ {2,}/g, " ").trim();
}
