# Status of Curbkey, 2027-01-01

100 unit and API tests and 18 browser tests pass (January 1, 2027). The browser tests walk the full journey at laptop and phone size (360 pixels) on a production build. All of it ran from a clean copy. There a backup was made and restored, and the Docker image was built, started and opened a sample.

| # | Criterion | State | Proof |
|---|---|---|---|
| 1 | Cases worked out on paper first give the same answer | passed | `docs/PAPER-CASES.md`. `engine.test.ts`, cases 1 to 10 |
| 2 | Measured on real homes against the simple rules | done, with a mixed result | README. **The first one-time score was no better than the usual rule.** A 48-hour wait does as well on fine meters with no hours missing |
| 3 | Any file, columns chosen by the clerk, nothing saved before they look, an odd unit asked about | passed | `town.test.ts`, "looking at a file". `journey.spec.ts`, "a wrong unit is asked about" |
| 4 | Too few, missing or daily readings never read as fine | passed | `town.test.ts`, "missing, daily and late readings" |
| 5 | Never "you have a leak", never that a home seems empty | passed | `town.test.ts`, "no screen, letter or file has words" and "a town's own letter". `journey.spec.ts`, "the sample is full" |
| 6 | One warning in the town's waiting time | passed | `town.test.ts`, "water that stops and starts again" |
| 7 | Letters as PDF, emails only with a mail server, texts only as a file | passed | `town.test.ts` reads the text inside the PDF. `journey.spec.ts` |
| 8 | Shows whether and when the water stopped | passed | `journey.spec.ts`, "newer readings show where the water stopped" |
| 9 | Costs at the town's own rates, no claim of savings | passed | `engine.test.ts`, "the cost of the extra water, by hand" |
| 10 | The credit follows the town's policy, and an owner decides | passed | `engine.test.ts`, "a leak credit, by hand". `journey.spec.ts`, "a leak credit goes from request" |
| 11 | Hours are deleted on time, and opening them is logged | passed | `town.test.ts`, "the hours are deleted". `journey.spec.ts` |
| 12 | Towns are kept apart, and members have fewer rights | passed | `isolation.test.ts`, every address with an id and every method. `town.test.ts`, "members can't" |
| 13 | Plan limits, no pretend payments | passed | `plans.test.ts` |
| 14 | WCAG 2.1 AA checks, 360 pixels | passed | axe on every page in `journey.spec.ts` |

**Speed.** With 10,000 meters, on this computer: a nightly file of 240,000 readings took 61 seconds with 64 days of history in place. A first file of 720,000 readings took 19 seconds. The list came back in 0.2 seconds and the Excel file in 0.8.

## What the owner needs to do, most important first
1. **Test it on new homes, best on American ones.** The rule was changed after its first score, so the later figures may be too good. A town could share old readings without names. Hourly readings of 31 homes in Utah are free to use (CC BY 4.0, HydroShare resource 0b72cddfc51c45b188e0e6cd8927227e), but the site asks programs to stay out. A person has to download them.
2. **Ask clerks whether they would pay.** We found no proof. Ask first the towns whose meter program already has alerts: would letters, credits and coarse meters be worth it?
3. Have a lawyer review the privacy and terms pages, and the state's rules on public records and customer water data. Both pages are drafts. Curbkey doesn't encrypt addresses and readings itself.
4. Try real export files from two or three meter programs. We had none, so the files in the tests are our own.
5. Set `CONTACT_EMAIL` and the mail server. Until then, contact messages wait in the outbox (`npm run outbox`).
6. Add the Stripe keys, choose hosting, be ready to send invoices, and run a trademark search on the name.

## Website
Lighthouse on the production build, on this computer, which was busy with other work. Phone setting, performance: home 95, how it works 98, pricing 96, sign-up 100. Laptop setting: 100 on all four. Accessibility is 100 on all of them. The home page is about 231 KB on a phone before pictures. `npm audit` found no known problems.

## Changes to the shared base
- `tests/api/isolation.test.ts` used example notes. It now uses accounts and meters. Nothing else changed in it.

## Known limits
- Tested on 16 homes in one German town with made-up leaks. No softeners, pools or lawn sprinklers were known in them.
- Water that stops and starts is mostly missed.
- A garden that is watered all day and night, or a pool that fills for days, can be listed. The office can set the meter aside.
- With one reading a month it can only say that use is high.
- Emails and texts: the mail server was tested with a stand-in, and texts leave only as a file.
- A wrong unit is caught only when the middle home looks odd. A town with few meters gets no such question below three meters.
- Most market figures come from search summaries, and `docs/MARKET.md` says which.
- The name had a web search, not a trademark search.
- Stripe was tested with stand-ins, not a real account.
