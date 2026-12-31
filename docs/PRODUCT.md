# Curbkey

**Who it is for.** The billing clerk in a town with 200 to 10,000 water meters, whose meters already send readings, and whose meter maker's alerts nobody has set up, or cost too much. The town pays from the billing budget.

**The job today.** The reading file goes into the billing program once a month. A running toilet shows up as a bill of $400. The customer calls, is upset, and asks for a credit. The clerk digs through old reads, works out the credit by hand and takes it to the board.

**The promise.** Upload the readings you already have. See which meters have not stopped, warn those people in plain words before the bill, and work out the leak credit by the town's own rules.

**One group served better.** Small towns with mixed or coarse meters and holes in their readings. For each meter the page says what it can and can't show. "Can't tell" is an answer here. It is never shown as "all fine".

## The whole journey

1. Try the sample town without an account, or sign up.
2. Say which time zone, unit and meter step the files use. Upload readings (CSV or Excel). The page asks when the unit looks wrong.
3. Upload names, addresses, emails and phones, or go on without them.
4. See today's list: water has not stopped, use is well above normal, can't tell and why, no sign up to a date.
5. Read and change the letter. Print the letters, send emails from the town's own mail server, or save a list of phones and messages for the town's texting service. All are logged.
6. New readings come in, by hand or by a small scheduled upload. The page says which water stopped, and when.
7. A customer asks for a credit. The clerk opens the meter, sees the usual use, and the page works out the credit by the town's policy, line by line. An owner says yes or no.
8. The owner sets how long hourly readings are kept. After that only monthly totals stay.

## How we know it works

1. A steady leak, a quiet home, a replaced meter, a rollover, missing hours, both clock changes and cubic feet all give the answer that was worked out on paper first (`docs/PAPER-CASES.md`).
2. On real homes the README gives false alarms per home per year first, then what was found, next to the simple rules, with the number of homes, and says where ours is no better.
3. A file of readings with any column names can be read after the clerk picks the columns, and nothing is saved before they see what we read. A unit that looks wrong needs a clear yes.
4. A meter with too few readings, holes, or one reading a day never shows "no sign". It shows why we can't tell.
5. Monthly readings only ever lead to "use is well above normal". No page, letter or file says that a customer has a leak, or that a home seems empty.
6. One warning per meter within the town's waiting time, however often the water stops and starts.
7. Letters come out as one PDF with a page for each account holder. Emails go only when the town has set up its mail server. Text messages leave only as a file. People who opted out get letters only.
8. After new readings, a warned meter shows whether and when the water stopped.
9. The cost shown uses the town's own rates and names the gallons. There is no claim of money saved.
10. The credit follows the policy that the town typed in, shows each step, and counts only after an owner approves it.
11. Hourly readings are gone after the days the town chose. Opening the hours of a home is logged. The list of meters that have not moved is for owners only.
12. Two towns can't see each other's data. A member can't change rules, approve credits or see the list of meters to check.

## Left out

Reading meters over the air, sending texts, billing, payments, a login for residents, pipes in the street, and guessing what is leaking.
