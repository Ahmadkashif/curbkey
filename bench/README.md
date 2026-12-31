# How the numbers were made

`measure.ts` scores the check in `src/engine/check.ts` on real homes with added water, next to two simple meter rules and the bill. `docs/TEST-PLAN.md` says what was fixed before the first run, and what changed after it.

The readings are not in this repository. They are from 17 homes in Mauth, Germany: Wilhelm and others, Zenodo record 7506076, CC BY 4.0. Make one file for each home, `h/hh-01.csv` and so on. Each line is a whole hour (hours since 1970 in UTC), a comma, and the register at that hour in gallons. `hourly.py` makes such a file from a home's zip file.

    python3 -I bench/hourly.py hh-01.zip h/hh-01.csv
    node bench/measure.ts <folder that holds h>

The result goes to `bench/results.json`.
