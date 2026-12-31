# Who buys Curbkey, and what they might pay

Checked on 2026-12-31. "Search only" means we saw a search summary and didn't open the page. Check those before quoting one.

## Who buys, and how many

The buyer is the billing clerk or water superintendent of a small town whose meters already send readings.

| Fact | Source | How checked |
|---|---|---|
| 138,923 of 145,720 public water systems in the US are small, early 2024 | Congressional Research Service, R47315, with EPA counts | Search only |
| More than 92% of about 51,000 community water systems are small | EPA | Search only |
| About 1 home in 10 has leaks of 90 gallons a day or more | EPA WaterSense | Search only |
| In a random trial with 7,862 homes, leaks ended 116 hours sooner when people were told | [Environmental Research Letters](https://doi.org/10.1088/1748-9326/ad7bce), East Bay, California | Search only |
| 29 to 50% less leaked water for each meter in four utilities with leak notices | Alliance for Water Efficiency | Search only |

**Our estimate.** Of 51,000 community systems, perhaps 15,000 have between 200 and 10,000 meters and an office with a clerk. If one in four has meters that send hourly or daily readings, that is about 3,700 possible buyers. We found no count of small towns with such meters. The owner should ask a meter supplier.

## What they can buy today

| Choice | Price | What it does | Checked |
|---|---|---|---|
| Wait for the bill | Staff time, credits | What most small offices do. In our test, a high bill showed 28 of 41 of the biggest leaks, after about 18 days | Our own test |
| Badger BEACON with EyeOnWater | Not public. Free to residents | Flags at least 1 gallon in every hour for 24 hours. Residents sign up themselves | Search only |
| AquaHawk | About $35,304 a year in Ann Arbor, $14,000 in Port Washington, $14,938 in Bellaire. About $2.90 a meter each year in Vernal | Leak alerts and a customer portal | Search only, from council papers |
| WaterSmart, now VertexOne | $132,572 for three years in Downers Grove. Up to $53,115 for five years in Seabrook | Portal, letters, leak alerts | Search only, from council papers |
| Leak Desk | $95 a month for up to 100 meters | Leak watching for buildings | Search only |
| Fluvio, Botminds | Not public | Alerts that reach residents, with the cost of a leak | Search only |

**Where rivals are strong.** They link to the meters, show use to residents and send alerts by the hour. A town that has set up BEACON or AquaHawk and mails its own notices may not need Curbkey.

**Where we aim to be better.** Any meter program's file works. The letter goes to the mailing address in the billing file, so nobody has to sign up. Meters that count in tens and files with holes still say something, and the page tells the clerk when they don't. The leak credit is worked out by the town's own policy. Public prices.

**Where we are not better.** On meters that count every gallon with no hours missing, waiting two days without a stop does as well as our rule. The clerk could do that in a spreadsheet, with patience.

**What we don't know.** Whether a clerk who has the meter maker's alerts already would pay for letters, credits and coarse meters. That is the first thing to test.

## Price

![Estimate of buyers and money left at five prices](demand.svg)

These are **our estimates**. Nobody has paid yet. Each row starts with 100 towns with 751 to 2,500 meters that add their own readings in the trial.

| Price a month | Share who pay | Customers | Takings a month | Cost to serve | Left over | Support hours |
|---|---|---|---|---|---|---|
| $79 | 14% | 14 | $1,106 | $526 | $580 | 10.5 |
| $129 | 12% | 12 | $1,548 | $468 | $1,080 | 9 |
| **$199** | **10%** | **10** | **$1,990** | **$411** | **$1,579** | **7.5** |
| $349 | 5% | 5 | $1,745 | $227 | $1,518 | 3.75 |
| $599 | 2% | 2 | $1,198 | $105 | $1,093 | 1.5 |

**Demand.** Small towns can often buy without a council vote under a set amount, which differs by town. $199 a month is $2,388 a year. For 2,000 meters that is $1.19 a meter, under half of the $2.90 that Vernal paid. Above about $4,000 a year we expect a vote and three quotes.

**Supply at each price.** Portals with links to the meters cost $14,000 a year and more in the papers we saw. We do less, so we must cost clearly less. At $79 for this size we would earn too little for the support that a yearly change of staff brings.

**Cost to serve one town for a month:** about $35. That is $5 for hosting and backups, and $30 for 45 minutes of support. Card fees of 2.9% and 30 cents come on top. Check Stripe's current fees.

**Chosen:** $79 a month up to 750 meters, $199 up to 2,500, and $449 up to 10,000. 30 days free, because a town needs a full billing month to judge it.

**Known weak point.** Towns buy slowly and pay by invoice. The owner has to be ready to send one.

## First 100 customers

Nobody has been contacted. The owner sends these.

1. **State rural water associations.** They train the clerks of small systems and hold yearly meetings. Offer a 20-minute talk: what your meter file already knows.
2. **Clerks who bring leak credits to the board.** Meeting minutes are public. A town that votes on credits every month has the problem.
3. **Sellers of meters to small towns.** They get calls about alerts nobody set up.
4. **A free one-page letter to print.** Search terms such as "water leak letter to customer" and "leak adjustment form".
5. **Towns that were turned away by price.** Council papers name them when a portal was voted down.

**First message, to a town clerk:**

> Subject: The $400 water bill nobody saw coming
>
> Hi [name],
>
> When a toilet runs for a month, how does your office find out? In many towns it is when the customer calls about the bill.
>
> I made a tool that reads the file your meter program already exports. It lists the homes where water hasn't stopped for days, and writes the letter. It also works out the leak credit by your own policy.
>
> Could I show you on a made-up town? It takes 15 minutes, and I don't need your customers' data.
>
> [Owner's name]

## What the owner must supply

- One or two towns that share old readings without names, to repeat the test on American homes.
- A lawyer for the privacy page, the terms and a data agreement with towns.
- Hosting with encrypted disks and backups.
- A domain, and a trademark search on the name.
- A Stripe account with three monthly prices, its keys, and a way to send invoices.
- An email service and a contact address.
