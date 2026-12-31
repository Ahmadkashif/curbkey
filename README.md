# Curbkey

Curbkey is for the water office of a small town. Its meters already send a number every hour or every day. Curbkey reads that file, lists the homes where water has not stopped, and writes the letter before the bill does. When a customer asks for money off, it works out the leak credit by the town's own policy.

A meter shows that water runs. It can't show why. So Curbkey says "water has not stopped since Tuesday", and never "you have a leak".

![The home page](docs/screenshots/home-laptop.png)

## Run it

You need Node 24 or newer.

```sh
npm ci
npm run dev        # http://127.0.0.1:5225
```

Choose "Open the sample town" on the home page. It needs no account, and everyone in it is made up. The database and files go into `./data`.

Or with Docker:

```sh
docker compose up --build
```

| Command | What it does |
|---|---|
| `npm test` | Engine and API tests |
| `PW_CHANNEL=chrome npm run test:e2e` | Builds, then walks the full journey in Chrome at laptop and phone sizes |
| `npm run typecheck` | Types |
| `npm run seed` | Makes a sample town with its own sign-in |
| `npm run outbox` | Shows emails that were not sent because no mail server is set |
| `npm run backup` | Copies the database and files to a new folder |
| `npm run bench <folder>` | Measures the check again. `bench/README.md` says where the readings come from |

`GET /api/health` answers when the database can be used. Migrations run when the server starts.

## Settings

Copy `.env.example` to `.env`. Everything is optional on your own computer. In production you need `APP_URL` with https, `AUTH_SECRET`, `SMTP_URL`, `MAIL_FROM` and `CONTACT_EMAIL`. Payments switch on only when all five Stripe settings are there. Without them people get the free trial and nothing pretends to take money.

## Backup and restore

`npm run backup` is safe while the app runs. To restore, stop the app, move the current `DATA_DIR` aside, put the backup folder in its place, and start the app. Keep `AUTH_SECRET` the same, or everyone has to sign in again.

## What is kept, and for how long

Water use by the hour shows when people are home.

- Hourly readings are deleted after 90 days, or the number of days the town sets, from 70 to 400. Only monthly totals stay.
- The lists show no hours. Opening the hours of one meter puts the person's name in the history.
- Only owners see the list of meters that have not moved, and each visit is written down.
- No page, letter or export says that a home looks empty. A letter with such words is refused.
- Backups hold what was there on the day they were made. Delete old ones.

**Before you add real customers.** Curbkey stores addresses and readings without encrypting them itself. Hosting this for a town needs encrypted disks and backups, a written agreement, and a look at the state's rules on public records and customer data.

## How it works

- `src/engine/` has no framework code. `reads.ts` reads the file, `clock.ts` handles daylight saving time, `use.ts` turns the register into water used, `check.ts` looks for water that doesn't stop, and `money.ts` works out costs and credits.
- `src/product/` stores meters, warnings and credits, and makes the letters and exports.
- `src/server/` is the account and workspace code.
- The check looks at how long the register stands still. It learns how long that normally is for each meter, so a meter that counts in tens can still say something.
- It warns after two days without a real stop, or five days for a flow under 3 gallons an hour.
- With holes in the readings it says "can't tell". With one reading a month it only says that use is well above normal.
- A home gets one warning in the town's waiting time, 30 days at first, even when the water stops and starts again.

## Measured against the simple way

Real hourly readings from 16 homes in one German town, 11.6 home-years in all. We added 41 steady flows of each size to them by calculation. These are not real leaks. A 17th home was left out, because its water already ran for months.

**The first score was no better than the usual rule.** We set the rules on 6 homes and scored them once on 10 others. We had 1.45 false alarms per home per year. The rule many meters use, water in each of the last 24 hours, had 1.33. Then we changed our rule after seeing those false alarms, so no home is untouched any more. The tables below may be too good, and need new homes to confirm them.

**False alarms per home per year, on 16 homes**

| Readings | Curbkey | 24 hours without a stop | 48 hours without a stop |
|---|---|---|---|
| Every hour, 1-gallon steps | 0.09 (1) | 1.03 (12) | 0.09 (1) |
| Hours missing, 1-gallon steps | 0.09 (1) | 0.34 (4) | 0 |
| Every hour, 10-gallon steps | 0.09 (1) | 0 | 0 |
| Every hour, 100-gallon steps | 0 | 0 | 0 |

**Added flows found within 8 days, of 41**

| Readings | Flow, gallons an hour | Curbkey | 24 hours | 48 hours |
|---|---|---|---|---|
| Every hour, 1-gallon steps | 0.5 | 40 | 3 | 1 |
| Every hour, 1-gallon steps | 1 | 40 | 41 | 39 |
| Hours missing, 1-gallon steps | 1 | 36 | 34 | 11 |
| Every hour, 10-gallon steps | 2 | 34 | 0 | 0 |
| Every hour, 100-gallon steps | 30 | 41 | 0 | 0 |

What that means:
- **On a meter that counts every gallon and misses no hours, waiting 48 hours is as good as Curbkey.** It is a rule your meter program may already have.
- Curbkey helps with coarse meters, missing hours and very small flows.
- Water that stops and starts is mostly missed: 4 of 41 found, where the 24-hour rule found 16.
- Waiting for the bill to double found 28 of 41 flows of 30 gallons an hour, and none at 1 gallon an hour or less. It took nearly three weeks.

`bench/results.json` has every figure, and `docs/TEST-PLAN.md` says what was fixed before the first run.

## Limits

- Tested on homes in one German town, not on American homes, softeners, pools or lawn sprinklers.
- One reading a day or more is needed to see water that doesn't stop. A 100-gallon meter shows only large flows.
- It doesn't send texts. It makes a file for the town's texting service.
- It doesn't change bills. The town enters an approved credit in its billing program.
- It doesn't collect readings from meters, and doesn't find leaks in the town's own pipes.
- It can't say that a letter was the reason the water stopped.

See `docs/PRODUCT.md`, `docs/PAPER-CASES.md`, `docs/MARKET.md`, `STATUS.md`, `DATA_LICENSES.md` and `brand/BRAND.md`.

## Licence

AGPL-3.0, see `LICENSE`: if you host a changed version for others, you must share your changes. Fonts, data and packages by others keep their own licences, listed in `DATA_LICENSES.md`.
