# How we test the leak check

Written on 2026-12-31, before the detector was written and before looking at any result.

## The homes

17 real homes in Mauth, Germany, with a reading every few seconds for up to about two years (Wilhelm and others, Zenodo 7506076, CC BY 4.0). We cut them down to one reading an hour, as an American utility would get, and turn cubic metres into gallons.

- **For choosing the settings:** hh-01 to hh-06.
- **Set aside, scored once after the settings are fixed:** hh-07 to hh-17.
- The split is by home, never by day.
- The homes have no list of real leaks. We look at each home's hourly use by eye first, without the detector. A home that already has water running without a stop is named and left out of the false alarm count for that time.

## The leaks we add

The dataset has no known leaks, so we add water to real homes. This shows how the check does with a steady leak on top of real life. It is not the same as finding real leaks.

| | |
|---|---|
| Sizes | 0.5, 1, 2, 5, 10 and 30 gallons an hour |
| Starts | 2 in the afternoon, at one quarter, one half and three quarters of the home's record |
| Length | 21 days |
| Meter steps | 1 gallon, 10 gallons and 100 gallons. The reading is cut down to a whole step, as a register does |
| Missing reads | Once with every reading we have. Once more with 1 hour in 20 taken out at random, and 12 hours in a row taken out once a week |
| Stop and start | One more kind: 5 gallons an hour, 8 hours on and 8 hours off |

## What we count, in this order

1. **False alarms per home per year** on the homes as they are, with nothing added. New warnings only, not repeats.
2. Leaks found within 3 days and within 7 days, for each size and meter step.
3. Days from the start of the leak to the first warning.

Every figure comes with the number of homes behind it.

## What we compare with

- **The usual meter rule:** water in every one of the last 24 hours.
- **The bill:** the month's use is at least twice the month before.

If ours is no better than the usual rule, the README says so.

## Notes made before the first run

- **Seen by eye, without the detector** (hourly use drawn as a picture for each home). Water that never stops:
  - hh-13: all the time, from May to August 2021, at about 1 to 2 gallons an hour. Left out of the false alarm count and of the added leaks. That leaves 10 set-aside homes.
  - hh-06 (settings group): about 26 to 30 March 2021. Warnings in this time are not false alarms.
  - hh-02 (settings group): about 2 to 6 September 2021, weak. Warnings in this time are not false alarms.
- Many homes have long times with no readings. "One quarter of the record" therefore means one quarter of the hours that have a reading. An added leak counts only if at least 4 of its first 7 days have readings.
- The check runs once a day at 8 in the morning, with the last 90 days in sight, as it would after a nightly file. A home gets no second warning within 30 days. The same goes for the usual meter rule.
- False alarms per home per year count only the days on which readings came in.

## Settings, fixed before the set-aside homes were scored

Chosen on hh-01 to hh-06: a still stretch counts as a stop when it is over 1 hour and over half of what is normal for the home; 3 days; at least 0.4 gallons an hour; at most 15 hours in 100 unknown (the paper cases first said 10, and 15 gave the same false alarms and found leaks sooner). Two days instead of 3 gave 1.5 false alarms per home per year on these homes, so we kept 3.

## What happened

**The one score on the set-aside homes (10 homes, 8.3 home-years, 1-gallon steps):** 12 false alarms, or 1.45 per home per year. The usual meter rule had 11, or 1.33. So ours was no better where it matters most. The false alarms were busy homes: 3 days of light use with only short pauses.

**What we changed.** A small flow now has to run longer than a large one before we warn. That idea came from looking at the false alarms in the set-aside homes, so those homes are no longer untouched, and we have no others.

**What we report instead.** For each home, the settings are chosen on the other 15 and then scored on that one. That is fairer than scoring on the homes that chose the settings, but the idea itself had already seen all of them. The numbers may be too good. They need new homes to confirm them.

**A stronger simple rule.** We also scored "water in every one of the last 48 hours", which nobody asked us to beat. On fine meters with no missing hours it is as good as ours. Ours is better when hours are missing, when the meter counts in tens or hundreds, and for very small flows.

**Settings chosen on all 16 homes, and used in the product:** warn after 2 days from 3 gallons an hour, and after 5 days below that. The rest is as fixed above.
