# Cases worked out by hand

Written on 2026-12-31, before the code. The tests use the same numbers.

**Words.** A meter counts in steps, for example of 1 gallon. An hour is *still* when the reading at its end equals the reading at its start. A *still stretch* is a run of still hours. A home where nothing leaks has at least one good still stretch in a day, usually when people sleep or are at work. When water runs all the time, the still stretches go away. The check looks at that over whole days, not only at night, so a person who works nights is not a problem.

The *steady flow* is the least that ran through the meter in any 6 hours in a row, divided by 6. It is a floor: the true leak may be larger.

## 1. A steady leak

Meter step 1 gallon. The home uses water from 6 to 9 in the morning and 5 to 10 in the evening. On Tuesday at 2 pm a toilet starts to run at 2 gallons an hour.

- Tuesday 9 am to 2 pm: still. After 2 pm no hour is still.
- By Friday 2 pm: 72 hours with no still hour. Steady flow 2 gallons an hour. Water through the leak: at least 2 x 72 = 144 gallons.
- 2 gallons an hour is a small flow, so we wait for 5 days. On Friday the page says "Watching". On Sunday at 2 pm, after 120 hours and at least 240 gallons, the warning comes. (Changed after the first score. The paper case first had the warning on Friday. See the test plan.)
- **We say:** water has not stopped since Tuesday, at least 2 gallons an hour. Never "you have a leak".

## 2. Nobody uses any water

The reading stays at 4,512 for 10 days.

- Use 0. One still stretch of 240 hours. No warning and no letter.
- We never say or hint that nobody is home, on any page, letter or export.
- After a long time (45 days unless the town changes it) it goes on the owner's list of meters to check, as "the meter has not moved since 3 June", because a stuck meter looks the same.

2b. The same home, with 1 gallon an hour running: 24 gallons a day, flat. Same words as case 1. No word about the rest being quiet.

## 3. The meter was replaced

Readings 8,429, 8,431, then 12, 14.

- The use between 8,431 and 12 is not known. It is not minus 8,419, not 0 and not 12.
- We start a new stretch at 12. Until there are enough hours after it, the answer is "can't tell yet".
- It goes on the list of meters to check.

3b. A register with 6 digits goes from 999,990 to 15. The number of digits is known and the first reading is within 1% of the top, so this is a rollover: 1,000,015 - 999,990 = 25 gallons. If we don't know the digits, we treat it like a replaced meter.

## 4. Readings are missing

1 am 100, then nothing at 2 and 3, then 4 am 106.

- 6 gallons in 3 hours. It counts in the day's use. We can't say which hours were still.
- If the reading at 4 am had been 100, all 3 hours were still, and we know that for certain.
- With more than 15 hours in 100 not known, the answer is "can't tell", never "no sign".
- If the readings stopped 5 days ago, the answer is about 5 days ago and says so.

## 5. The clocks change

- 1 November 2026: 1 am comes twice, with 500 and then 502. That is two readings an hour apart, and the day has 25 hours. It is not a double line in the file.
- 14 March 2027: 1 am, then 3 am. That is one hour, not a missing reading.
- Some systems stay on winter time all year. Then 2 am on 14 March exists, and there is nothing to correct. The town says which it is.

## 6. Gallons or cubic feet

One cubic foot is 7.48 gallons. A leak of 2 gallons an hour is 0.27 cubic feet. If a file in cubic feet is read as gallons, everything is 7.48 times too small, and leaks disappear.

- We never guess the unit. The town chooses it.
- We show what the middle home would use in a day with that unit, and ask if it is outside 40 to 500 gallons.

## 7. Things that look like a leak

| | Water use | Longest still stretch in a day | Warning |
|---|---|---|---|
| Water softener | 60 gallons between 2 and 3 am, some nights | 3 hours or more | No |
| Garden watering | 600 gallons, 2 to 5 am | 8 hours, in the day | No, but may be "use is up" |
| Ice maker | 0.1 gallon every 90 minutes, one step in 15 hours | 14 hours | No |
| Night worker | Still from 9 am to 5 pm | 8 hours | No |
| Large family | Some use in 20 of 24 hours | 3 or 4 hours | No |
| Pool being filled | 500 gallons an hour for 14 hours | 0 while it fills, then normal | No. It is over before 2 days. The town can ask for a warning after 1 day of strong flow, and then the words mention a pool |

## 8. Water that stops and starts

It runs 4 days at 5 gallons an hour, stops for 2, and runs 4 again.

- First warning on day 2. On day 8 the check sees it again.
- No new letter, because the last one is newer than the town's waiting time (30 days unless changed). The page shows both runs.

## 9. A meter that counts in tens

Step 10 gallons, water running at 2 gallons an hour. The register moves once in 5 hours, so there are still stretches of 4 or 5 hours, like in any home.

- In a home that is normally still for 7 hours, this may show. In a home that is normally still for 5, it can't.
- We work out for each meter the smallest flow it can show: the step divided by the still stretch that is normal there. 10 / 6 is about 1.7 gallons an hour. We print it. Below that the answer is "this meter can't show it", never "no leak".

## 10. Monthly readings

14,000 gallons this month, 6,000 in the same month last year.

- **We say:** use is 2.3 times what is usual for this home. We never say that water ran all night, because one reading a month can't show it.
