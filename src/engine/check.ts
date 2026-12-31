// Has the water stopped? Works on one meter's register readings and nothing else.

/** t: the moment, in minutes. v: the register, in gallons. */
export type Read = { t: number; v: number };
/** The water between two readings that follow each other. use is null when it can't be known. */
export type Span = { from: number; to: number; use: number | null; why?: "back" };

export type Rules = {
  /** The water has to run this many days without a stop before we warn. */ days: number;
  /** Below this flow, in gallons an hour, it has to run longer: busy homes can go some days without a pause. */ small: number;
  /** How many days for a small flow. */ smallDays: number;
  /** Warn after one day when at least this many gallons an hour run. 0 switches it off. */ strong: number;
  /** A still stretch up to this many hours doesn't count as a stop, however the home normally is. */ still: number;
  /** And also up to this part of the still stretch that is normal for the home. */ part: number;
  /** The least steady flow worth a warning, in gallons an hour. */ least: number;
  /** The share of hours that may be unknown. */ blind: number;
};
export const RULES: Rules = { days: 2, small: 3, smallDays: 5, strong: 0, still: 1, part: 0.5, least: 0.4, blind: 0.15 };
export const WINDOW = 6, HOUR = 60, DAY = 1440, LOOK_BACK = 60;

/** Sorts nothing and guesses nothing: readings must be in time order. Digits: how many the register shows, if known. */
export function spans(reads: Read[], { digits, unit = 1 }: { digits?: number | null; unit?: number } = {}): Span[] {
  const top = digits ? 10 ** digits * unit : 0, out: Span[] = [];
  for (let i = 1; i < reads.length; i++) {
    const a = reads[i - 1]!, b = reads[i]!; if (b.t <= a.t) continue;
    let use = b.v - a.v;
    if (use < -1e-6) {
      // Past the last number and round again. Only when we know the digits, and only from the last 1% to the first 1%.
      if (top && a.v >= top * 0.99 && a.v < top && b.v <= top * 0.01) use += top;
      else { out.push({ from: a.t, to: b.t, use: null, why: "back" }); continue; }
    }
    out.push({ from: a.t, to: b.t, use: Math.abs(use) < 1e-6 ? 0 : use });
  }
  return out;
}

/** The same for files that give the water used in each stretch of time, not the register. t is the end of the stretch. */
export function usesToSpans(reads: Read[], every: number): Span[] {
  const out: Span[] = []; let at: number | null = null;
  for (const r of reads) { const from = r.t - every; if (at !== null && r.t <= at) continue; if (at !== null && from > at) out.push({ from: at, to: from, use: null }); out.push({ from: at !== null && from < at ? at : from, to: r.t, use: Math.max(0, r.v) }); at = r.t; }
  return out;
}
const asSpans = (x: Read[] | Span[]) => (x.length && "from" in x[0]! ? (x as Span[]) : spans(x as Read[]));

type Stretch = { from: number; to: number };
/** Every run of time in which the register did not move. A gap with the same reading on both sides was still all along. */
export function stills(ss: Span[]): Stretch[] {
  const out: Stretch[] = []; let at: Stretch | null = null;
  for (const s of ss) { if (s.use === 0) { if (at && at.to === s.from) at.to = s.to; else { at = { from: s.from, to: s.to }; out.push(at); } } else at = null; }
  return out;
}
/** A span longer than this can hide a stop, so it doesn't show whether water ran all the time. */
const LONG = 1.5 * HOUR;
const seen = (s: Span) => s.use !== null && (s.use === 0 || s.to - s.from <= LONG);

const middle = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor((s.length - 1) / 2)]! : null; };
/** The still stretch that is normal for this home, in hours: the middle day's longest one, over the 60 days before `end`. */
export function usualStill(ss: Span[], st: Stretch[], end: number): number | null {
  const first = ss[0]?.from; if (first === undefined) return null; const days: number[] = [];
  let i = st.length - 1, j = ss.length - 1;
  for (let to = end; to - DAY >= first && days.length < LOOK_BACK; to -= DAY) {
    const from = to - DAY; let known = 0;
    while (j >= 0 && ss[j]!.from >= to) j--;
    for (let k = j; k >= 0 && ss[k]!.to > from; k--) if (seen(ss[k]!)) known += Math.min(ss[k]!.to, to) - Math.max(ss[k]!.from, from);
    while (i >= 0 && st[i]!.from >= to) i--;
    let best = 0; for (let k = i; k >= 0 && st[k]!.to > from; k--) best = Math.max(best, st[k]!.to - st[k]!.from);
    if (known >= 0.8 * DAY) days.push(Math.min(best, DAY) / HOUR);
  }
  return days.length >= 7 ? middle(days) : null;
}

/** The least that ran through in any 6 hours in a row since `from`, in gallons an hour. Times with no reading count with the whole amount that ran through in them. */
export function steady(ss: Span[], from: number): number | null {
  const xs = ss.filter((s) => s.from >= from); let best: number | null = null, a = 0, use = 0, dark = 0;
  for (let b = 0; b < xs.length; b++) {
    if (xs[b]!.use === null) dark++; else use += xs[b]!.use!;
    while (xs[b]!.to - xs[a + 1]?.from! >= WINDOW * HOUR) { if (xs[a]!.use === null) dark--; else use -= xs[a]!.use!; a++; }
    const long = xs[b]!.to - xs[a]!.from; if (!dark && long >= WINDOW * HOUR) { const f = (use / long) * HOUR; if (best === null || f < best) best = f; }
  }
  return best;
}

export type Verdict =
  | "running" // water has not stopped
  | "watch" // not stopped for some days, but the flow is small and it may still be a busy home
  | "stops" // we can see it stop
  | "blind"; // the readings can't show it
export type Check = {
  verdict: Verdict;
  /** Why the readings can't show it. */ why?: "none" | "short" | "gaps" | "far" | "back";
  /** The last reading. Everything here is true up to then and no later. */ end: number | null;
  /** When the register last stood still for longer than `limit`, or the first reading if it never did. */ since: number | null;
  /** The water never stopped in all the readings we have. */ always: boolean;
  /** Hours without a stop. */ hours: number;
  /** Still stretches up to this many hours don't count as a stop. */ limit: number;
  /** Steady flow, gallons an hour. A floor, not a guess. */ flow: number;
  /** Gallons that ran through at that floor since then. */ gallons: number;
  /** The smallest steady flow that this meter can show in this home, gallons an hour. */ smallest: number;
  usual: number | null;
};

/** Hours in which a stop may be hidden. A short gap can't hide one: with the still time on both sides it is not over the limit. */
function darkSince(ss: Span[], from: number, limit: number): number {
  let sum = 0;
  for (let i = 0; i < ss.length; i++) {
    const s = ss[i]!; if (s.to <= from || seen(s)) continue; let a = i, b = i;
    if (s.use !== null) { while (a > 0 && ss[a - 1]!.use === 0 && ss[a - 1]!.from >= from) a--; while (b < ss.length - 1 && ss[b + 1]!.use === 0) b++; if (ss[b]!.to - ss[a]!.from <= limit * HOUR) continue; }
    sum += s.to - Math.max(s.from, from);
  }
  return sum / HOUR;
}

/** A pause in which the flow since then would have moved the register: the water was off, so it runs since the end of that pause. */
function truly(ss: Span[], from: number, flow: number, step: number, before: number): { from: number; flow: number } {
  for (const s of stills(ss).reverse()) { if (s.to > before) continue; if (s.from < from) break; const f = steady(ss, s.to) ?? 0; if (f >= flow && ((s.to - s.from) / HOUR) * f >= step - 1e-9) return { from: s.to, flow: f }; }
  return { from, flow };
}

/** Is water still running, as far as the last reading shows? Step: what the register counts in, in gallons. */
export function check(given: Read[] | Span[], step: number, rules: Rules = RULES): Check {
  const ss = asSpans(given), end = ss.at(-1)?.to ?? (given.length && "t" in given[0]! ? (given as Read[]).at(-1)!.t : null), none = { end, since: null, always: false, hours: 0, flow: 0, gallons: 0, usual: null };
  if (end === null || !ss.length) return { ...none, verdict: "blind", why: "none", limit: rules.still, smallest: step / rules.still };
  const st = stills(ss), usual = usualStill(ss, st, end - Math.max(rules.days, rules.smallDays) * DAY), limit = Math.max(rules.still, usual === null ? 0 : Math.floor(usual * rules.part)), smallest = Math.max(rules.least, step / (limit + 1));
  const back = { limit, smallest, usual, end };
  let last = -1; for (let i = st.length - 1; i >= 0; i--) if (st[i]!.to - st[i]!.from > limit * HOUR) { last = st[i]!.to; break; }
  let turned = -1; for (let i = ss.length - 1; i >= 0; i--) if (ss[i]!.why === "back") { turned = ss[i]!.to; break; }
  const since = Math.max(last, turned, ss[0]!.from), always = last < 0 && turned < 0, run = ss.filter((s) => s.from >= since), hours = (end - since) / HOUR;
  const need = rules.days * 24;
  // Few hours unknown over the whole time, and not more than half of the last days.
  const clear = (from: number, h: number) => darkSince(run, from, limit) <= rules.blind * h && darkSince(run, Math.max(from, end - need * HOUR), limit) <= need / 2;
  // The water may have started to run some time after the last long stop. Take the earliest start that holds up.
  const starts = [since, ...st.filter((x) => x.to > since).map((x) => x.to), ...run.filter((x) => !seen(x)).map((x) => x.to)].sort((a, b) => a - b); let watch: Check | null = null;
  for (const from of starts) {
    const h = (end - from) / HOUR; if (h < (rules.strong > 0 ? 24 : need) - 1e-9) break;
    if (!clear(from, h)) continue; const flow = steady(run, from) ?? 0;
    if (flow < rules.least) continue;
    const real = truly(run, from, flow, step, end - need * HOUR), hrs = (end - real.from) / HOUR, out: Check = { ...back, verdict: "running", since: real.from, always: always && real.from === since, hours: hrs, flow: real.flow, gallons: Math.floor(real.flow * hrs) }, long = (flow < rules.small ? Math.max(rules.days, rules.smallDays) : rules.days) * 24;
    if (h >= long - 1e-9 || (rules.strong > 0 && flow >= rules.strong)) return out; if (h >= need - 1e-9) watch ??= { ...out, verdict: "watch" };
  }
  if (watch) return watch;
  const base = { ...back, since, always, hours, flow: 0, gallons: 0 };
  if (hours >= need && clear(since, hours)) return { ...base, verdict: "stops" };
  // Not running long enough. Say that it stops only if the last days were in sight.
  const from = end - need * HOUR; if (ss[0]!.from > from && last < 0) return { ...base, verdict: "blind", why: turned > 0 ? "back" : "short" };
  if (last < from) return { ...base, verdict: "blind", why: turned > from ? "back" : run.filter((s) => s.to > from).every((s) => s.to - s.from > LONG) ? "far" : "gaps" };
  // One stop in sight and then mostly darkness: that says little about now.
  if (darkSince(ss, from, limit) > need / 2) return { ...base, verdict: "blind", why: ss.filter((s) => s.to > from).every((s) => s.to - s.from > LONG) ? "far" : "gaps" };
  return { ...base, verdict: "stops" };
}

/** Every time the water ran without a stop for long enough, first to last. The last may still be going. */
export function runs(given: Read[] | Span[], step: number, rules: Rules = RULES): { from: number; to: number; flow: number; going: boolean }[] {
  const ss = asSpans(given), now = check(ss, step, rules), cuts = [...stills(ss).filter((s) => s.to - s.from > now.limit * HOUR), ...ss.filter((s) => s.why === "back")].sort((a, b) => a.from - b.from), out: ReturnType<typeof runs> = [];
  let from = ss[0]?.from; if (from === undefined) return out;
  for (const c of [...cuts, null]) {
    const to = c?.from ?? ss.at(-1)!.to, part = ss.filter((s) => s.from >= from! && s.to <= to), dark = darkSince(part, from, now.limit) * HOUR, long = to - from;
    if (long >= rules.days * DAY && dark <= rules.blind * long) { const flow = steady(part, from) ?? 0; if (flow >= rules.least && (flow >= rules.small || long >= rules.smallDays * DAY)) { const real = truly(part, from, flow, step, to - rules.days * DAY); out.push({ ...real, to, going: !c }); } }
    if (c) from = c.to;
  }
  return out;
}
