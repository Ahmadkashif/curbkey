import { expect, type Page, test } from "@playwright/test";
import { UNITS } from "../../src/engine/units";
import { ZONES } from "../../src/engine/clock";
import { addDays } from "../../src/product/words";
import { rowsFor } from "../api/town";
import { checkPage, lastMail, linkIn, newEmail, openMenu, password, signIn, signUp } from "./helpers";

const errorsOn = (page: Page) => { const all: string[] = []; page.on("pageerror", (e) => all.push(e.message)); page.on("console", (m) => { if (m.type() === "error" && !/status of 4\d\d/.test(m.text())) all.push(m.text()); }); return all; };
const today = () => new Date().toISOString().slice(0, 10), file = (name: string, rows: string[]) => ({ name, mimeType: "text/csv", buffer: Buffer.from(rows.join("\n")) });
const sample = async (page: Page) => { await page.goto("/"); await page.getByRole("button", { name: "Open the sample town" }).first().click(); await page.waitForURL("**/app"); };
const saved = async (page: Page, act: () => Promise<unknown>) => { await Promise.all([page.waitForEvent("load"), act()]); await page.waitForLoadState("networkidle"); };
const gets = async (page: Page, act: () => Promise<unknown>, ends: RegExp) => { const got = page.waitForEvent("download", { timeout: 30_000 }); await act(); expect((await got).suggestedFilename()).toMatch(ends); };
const fold = (page: Page, title: string | RegExp) => page.locator("summary").filter({ hasText: title }).first().click();
const reads = async (page: Page, rows: string[]) => { await page.goto("/app/reads"); await page.getByLabel("Readings, as CSV or Excel").setInputFiles(file("reads.csv", ["Meter,Read Time,Reading (gal)", ...rows])); };
const keep = async (page: Page) => { await page.getByRole("button", { name: "Check the whole file" }).click(); await page.getByRole("button", { name: "Save these readings" }).click(); await expect(page.getByText(/^Saved:/)).toBeVisible(); };
const accounts = async (page: Page, rows: string[]) => { await page.goto("/app/reads"); await page.getByLabel("Account list, as CSV or Excel").setInputFiles(file("accounts.csv", ["Meter,Account Holder,Service Address,Mailing Address,Email,Phone", ...rows])); await page.getByRole("button", { name: "Save these accounts" }).click(); await expect(page.getByText(/meters? saved/)).toBeVisible(); };
const zone = async (page: Page) => { await page.goto("/app/settings"); await page.getByLabel("Time zone of the town").selectOption("America/Chicago"); await page.locator("section", { has: page.locator("#rules") }).getByRole("button", { name: "Save" }).click(); await expect(page.getByText("Saved.")).toBeVisible(); };

// Each run has its own address, so the sign-up limit does not stop the tests.
test.beforeEach(async ({ context }, info) => {
  await context.setExtraHTTPHeaders({ "x-forwarded-for": `10.1.${info.workerIndex}.${info.parallelIndex + info.testId.charCodeAt(0) + info.testId.charCodeAt(5)}` });
});

test("a file of readings becomes letters, and newer readings show where the water stopped", async ({ page }) => {
  test.setTimeout(240_000); const errors = errorsOn(page); await signUp(page, "Owner", "Town of Tests"); await expect(page.getByRole("heading", { name: "Find the water that never stops" })).toBeVisible(); await checkPage(page); await zone(page);
  const all = [...rowsFor(["101"], { days: 40, leak: 12, ago: 72 }), ...rowsFor(["102"], { days: 40, leak: 8, ago: 72 }), ...rowsFor(["103"], { days: 40, ago: 72 })];
  await reads(page, all); await expect(page.locator("#r-unit")).toHaveValue("gal"); await expect(page.locator("#r-meter")).toHaveValue("0"); await checkPage(page); await keep(page); await checkPage(page);
  await accounts(page, [`101,Ana Ruiz,11 Alder Way,"11 Alder Way, Sampleton, KS 67000",ana@example.com,620-555-0111`, `102,Bo Lee,12 Alder Way,"PO Box 9, Sampleton, KS 67000",,`]); await checkPage(page);
  await page.goto("/app/settings"); await page.getByLabel("Base charge a month, $").fill("18"); await page.getByLabel("Price, $ for 1,000 gallons").fill("9"); await page.getByRole("button", { name: "Save rates" }).click(); await expect(page.getByText("Saved.")).toBeVisible();
  await page.goto("/app"); await expect(page.getByRole("heading", { name: "2 homes to warn" })).toBeVisible(); await expect(page.locator(".jobs li").first()).toContainText("Water has not stopped"); await expect(page.locator(".jobs")).toContainText("extra so far"); await checkPage(page);
  // Set one aside, take that back, then warn both.
  await page.getByRole("link", { name: "Bo Lee" }).click(); await page.waitForURL("**/meters/**"); await checkPage(page); await fold(page, "There is a known reason"); await page.getByLabel("Why").fill("A pond pump"); await saved(page, () => page.getByRole("button", { name: "Set aside" }).click()); await expect(page.getByText("A pond pump")).toBeVisible();
  await page.goto("/app"); await expect(page.getByRole("heading", { name: "1 home to warn" })).toBeVisible(); await page.goto("/app/meters?box=quiet"); await page.getByRole("link", { name: "Bo Lee" }).click(); await page.waitForURL("**/meters/**"); await saved(page, () => page.getByRole("button", { name: "Watch this meter again" }).click());
  await page.goto("/app"); await expect(page.locator("#how option[value=email]")).toBeDisabled(); await page.getByLabel("Warn by").selectOption("text"); await expect(page.getByRole("button", { name: "Make a file of 1 text" })).toBeVisible(); await expect(page.getByText("1 chosen meter can't be reached that way.")).toBeVisible();
  await page.getByLabel("Warn by").selectOption("letter"); await gets(page, () => page.getByRole("button", { name: "Make 2 letters" }).click(), /\.pdf$/); await expect(page.getByText("2 letters ready.")).toBeVisible(); await checkPage(page); await saved(page, () => page.getByRole("button", { name: "Done" }).click());
  await expect(page.getByRole("heading", { name: "Nobody to warn today" })).toBeVisible(); await expect(page.getByText("The water stopped at 0 of 2 homes you warned.")).toBeVisible();
  // Meter 101 stops. Meter 102 goes on.
  await reads(page, [...rowsFor(["101"], { days: 40, leak: 12, leakHours: 0 }).slice(-70).map((r) => { const [m, t, v] = r.split(","); return `${m},${t},${Number(v) + 5000}`; }), ...rowsFor(["103"], { days: 43 }).slice(-70).map((r) => { const [m, t, v] = r.split(","); return `${m},${t},${Number(v) + 5000}`; })]); await keep(page);
  await page.goto("/app"); await expect(page.getByText(/The water stopped at 1 of 2 homes you warned/)).toBeVisible(); await page.goto("/app/meters?find=ana"); await page.getByRole("link", { name: "Ana Ruiz" }).click(); await page.waitForURL("**/meters/**"); await expect(page.locator("main")).toContainText("The water stopped after it"); await checkPage(page);
  // The hours are behind a door, and the door writes down who opens it.
  await page.getByRole("link", { name: "Open the hours" }).click(); await page.waitForURL("**/hours"); await expect(page.getByRole("img", { name: /A row for each day/ })).toBeVisible(); await checkPage(page); await page.goto("/app/history"); await expect(page.locator("main")).toContainText("opened the hours of a meter"); await checkPage(page);
  expect(errors).toEqual([]);
});

test("a leak credit goes from request to an owner's decision", async ({ page }) => {
  test.setTimeout(180_000); const errors = errorsOn(page); await signUp(page); await accounts(page, ["201,Cy Day,3 Elm Street,3 Elm Street,,"]);
  await page.goto("/app/credits"); await expect(page.getByText("We don't guess either of them.")).toBeVisible(); await checkPage(page);
  await page.goto("/app/settings"); await page.getByLabel("Base charge a month, $").fill("18"); await page.getByLabel("Price, $ for 1,000 gallons").fill("5"); await page.getByRole("button", { name: "Add a price step" }).click(); await expect(page.getByLabel("Price 2, $ for 1,000 gallons")).toBeVisible(); await expect(page.getByLabel("Price, $ for 1,000 gallons", { exact: true })).toHaveValue("5"); await page.getByRole("button", { name: "Take the last step away" }).click(); await page.getByLabel("Sewer, $ for 1,000 gallons").fill("4"); await page.getByRole("button", { name: "Save rates" }).click(); await expect(page.getByText("Saved.")).toBeVisible();
  for (const [l, v] of [["A bill counts from how many times normal", "2"], ["Part of the extra water taken off, %", "50"], ["Part of the extra sewer taken off, %", "100"], ["Bills at most in one credit", "2"], ["One credit in how many months", "24"], ["Days to ask after the repair", "60"], ["The most for one credit, $", "0"]] as const) await page.getByLabel(l).fill(v);
  await page.getByLabel("The customer has to show proof of the repair").check(); await page.getByRole("button", { name: "Save policy" }).click(); await expect(page.getByText("Saved.").last()).toBeVisible();
  await page.goto("/app/credits/new"); await page.getByLabel("Meter", { exact: true }).selectOption({ index: 1 }); await page.getByLabel("From").fill(addDays(today(), -45)); await page.getByLabel("To", { exact: true }).fill(addDays(today(), -15)); await page.getByRole("button", { name: "Fill in from our readings" }).click(); await expect(page.getByText(/Our readings don't cover this bill/)).toBeVisible();
  // 24,000 gallons on the bill, 4,000 normal: 20,000 extra. Water 20 x $5 x 50% = $50, sewer 20 x $4 = $80.
  await page.getByLabel("Gallons on the bill").fill("24000"); await page.getByLabel("Normal gallons for that time").fill("4000"); await page.getByLabel("Day of the repair").fill(addDays(today(), -10)); await checkPage(page); await page.getByRole("button", { name: "Work out the credit" }).click(); await page.waitForURL(/credits\/(?!new)/);
  await expect(page.locator(".verdict")).toContainText("$130.00"); await expect(page.getByText("Where this doesn't meet your policy")).toBeVisible(); await checkPage(page); await gets(page, () => page.getByRole("link", { name: "Download the worksheet as PDF" }).click(), /\.pdf$/);
  await page.getByLabel("Why you approve it although it doesn't meet the policy").fill("The clerk saw the new valve"); await saved(page, () => page.getByRole("button", { name: "Approve this credit" }).click()); await expect(page.locator(".verdict")).toContainText("$130.00 approved by Owner."); await checkPage(page);
  await page.goto("/app/credits/new"); await page.getByLabel("Meter", { exact: true }).selectOption({ index: 1 }); await page.getByLabel("From").fill(addDays(today(), -80)); await page.getByLabel("To", { exact: true }).fill(addDays(today(), -50)); await page.getByLabel("Gallons on the bill").fill("5000"); await page.getByLabel("Normal gallons for that time").fill("4000"); await page.getByLabel("Receipt or photo, if you have one").setInputFiles({ name: "r.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%%EOF") }); await page.getByRole("button", { name: "Work out the credit" }).click(); await page.waitForURL(/credits\/(?!new)/);
  await expect(page.getByRole("link", { name: "Open the receipt" })).toBeVisible(); await page.getByLabel("Decline").check(); await page.getByLabel("Why, in words for the customer").fill("The bill was under twice the normal use."); await saved(page, () => page.getByRole("button", { name: "Decline this request" }).click()); await expect(page.locator(".verdict")).toContainText("Declined by Owner.");
  await page.getByRole("button", { name: "Delete this request" }).click(); await page.getByRole("button", { name: "Delete this request" }).click(); await page.waitForURL("**/app/credits"); await expect(page.locator(".claims tbody tr")).toHaveCount(1); await checkPage(page); expect(errors).toEqual([]);
});

test("a wrong unit is asked about, every unit and zone can be chosen, and bad rows are named", async ({ page }) => {
  test.setTimeout(180_000); await signUp(page); await page.goto("/app/settings"); for (const z of Object.keys(ZONES)) await page.getByLabel("Time zone of the town").selectOption(z); await zone(page);
  await reads(page, [...rowsFor(["301", "302", "303"], { days: 10 }), "304,not a date,12"]); for (const u of Object.keys(UNITS)) { await page.locator("#r-unit").selectOption(u); await expect(page.locator(".found table")).toBeVisible(); }
  await page.locator("#r-unit").selectOption("kgal"); await page.getByRole("button", { name: "Check the whole file" }).click(); await expect(page.getByText("Is the unit right?")).toBeVisible(); await expect(page.getByRole("button", { name: "Save these readings" })).toBeDisabled(); await expect(page.getByText("1 row can't be used.")).toBeVisible(); await checkPage(page);
  await page.getByRole("button", { name: /^Change to .*gallon/i }).first().click(); await page.locator("#r-unit").selectOption("gal"); await page.getByRole("button", { name: "Check the whole file" }).click(); await expect(page.getByText("Is the unit right?")).toHaveCount(0); await page.getByRole("button", { name: "Save these readings" }).click(); await expect(page.getByText(/^Saved: .* for 3 meters/)).toBeVisible();
  await page.getByLabel("Readings, as CSV or Excel").setInputFiles(file("old.xls", ["x"])); await expect(page.getByText("We found no rows").or(page.getByText("old Excel"))).toBeVisible();
  await page.goto("/app/reads"); await page.getByRole("button", { name: "Make a key" }).click(); await expect(page.getByText("Copy this key now.")).toBeVisible(); await checkPage(page); await saved(page, () => page.getByRole("button", { name: "Switch the key off" }).click()); await expect(page.getByText("No key yet.")).toBeVisible();
  await page.getByRole("button", { name: "Delete all readings" }).click(); await saved(page, () => page.getByRole("button", { name: "Delete all readings" }).click()); await page.goto("/app"); await expect(page.getByRole("heading", { name: "Find the water that never stops" })).toBeVisible();
});

test("both made-up files work in a new workspace", async ({ page }) => {
  test.setTimeout(180_000); await signUp(page); await page.goto("/app/reads"); await page.getByRole("button", { name: "Try it with our made-up readings" }).click(); await expect(page.getByRole("heading", { name: /^Check how sample-readings.csv/ })).toBeVisible(); await keep(page);
  await page.goto("/app/reads"); await page.getByRole("button", { name: "Try it with our made-up accounts" }).click(); await page.getByRole("button", { name: "Save these accounts" }).click().catch(() => {}); await expect(page.getByText(/meters? saved/)).toBeVisible(); await page.goto("/app"); await expect(page.getByRole("heading", { name: /homes? to warn/ })).toBeVisible(); await checkPage(page);
});

test("the sample is full, and never says that a home looks empty", async ({ page }) => {
  test.setTimeout(240_000); const errors = errorsOn(page), odd = /\b(vacant|unoccupied|on vacation|empty home|home is empty|seems? empty|nobody (is )?home)\b|you have a leak/i; await sample(page); await checkPage(page);
  for (const b of ["warn", "told", "watch", "quiet", "clear", "cant", "stale"]) { await page.goto(`/app/meters?box=${b}`); await expect(page.locator(".jobs li").first(), b).toBeVisible(); await checkPage(page); expect(await page.locator("main").innerText()).not.toMatch(odd); }
  for (const p of ["reads", "credits", "credits/new", "check", "history", "settings", "meters"]) { await page.goto(`/app/${p}`); await checkPage(page); expect(await page.locator("main").innerText(), p).not.toMatch(odd); }
  // Letters that never went out are taken back, and the home is on the list again.
  await page.goto("/app/meters?box=told"); const told = await page.locator(".jobs li").count(); await page.locator(".jobs a").first().click(); await page.waitForURL("**/meters/**"); await fold(page, /^Letter, /); await page.getByRole("button", { name: /didn't go out/ }).first().click(); await checkPage(page); await saved(page, () => page.getByRole("button", { name: /^Take (it back|back all)/ }).click()); await page.goto("/app/meters?box=told"); expect(await page.locator(".jobs li").count()).toBeLessThan(told);
  await page.goto("/app/credits"); await page.locator(".claims a").first().click(); await page.waitForURL("**/credits/**"); await checkPage(page);
  await page.goto("/app/meters"); await gets(page, () => page.getByRole("link", { name: "Download all for Excel" }).click(), /\.xlsx$/); await page.goto("/app"); await page.getByLabel("Warn by").selectOption("text"); await gets(page, () => page.getByRole("button", { name: /^Make a file of/ }).click(), /\.csv$/);
  await saved(page, () => page.getByRole("button", { name: "Done" }).click()); expect(errors).toEqual([]);
});

test("a colleague joins with fewer rights, then reset, export and delete", async ({ page, browser }) => {
  test.setTimeout(240_000); const errors = errorsOn(page), email = await signUp(page), guest = newEmail("guest"); await zone(page); await reads(page, rowsFor(["401"], { days: 10, leak: 9 })); await keep(page);
  await page.goto("/app/settings"); await page.getByLabel("Email of the person to invite").fill(guest); await page.getByRole("button", { name: "Invite", exact: true }).click(); await expect(page.getByText(guest)).toBeVisible();
  const other = await browser.newContext(), theirs = await other.newPage(); await theirs.goto(linkIn(lastMail(guest))); await checkPage(theirs); await theirs.getByLabel("Your name").fill("Guest"); await theirs.getByLabel("Password").fill(password); await theirs.getByRole("button", { name: "Create account and join" }).click(); await theirs.waitForURL("**/app");
  await expect(theirs.getByRole("heading", { name: "1 home to warn" })).toBeVisible(); await theirs.goto("/app/check"); await theirs.waitForURL("**/app"); await theirs.goto("/app/settings"); await expect(theirs.getByRole("button", { name: "Save rates" })).toBeHidden(); await expect(theirs.getByRole("button", { name: "Delete workspace" })).toHaveCount(0); await checkPage(theirs); await other.close();
  await page.goto("/app/settings"); await fold(page, "Text: water has not stopped"); const words = page.locator("#w-runText"), first = await words.inputValue(); await words.fill(`${first} Is nobody home?`); await page.getByRole("button", { name: "Save the words" }).click(); await expect(page.getByRole("alert").filter({ hasText: "Don't write that a home seems empty" })).toBeVisible(); await page.getByRole("button", { name: "Put our words back" }).click(); await expect(words).toHaveValue(first);
  await openMenu(page); await page.getByRole("button", { name: "Sign out" }).click(); await page.waitForURL("**/"); await page.goto("/forgot"); await page.getByLabel("Email").fill(email); await page.getByRole("button", { name: "Send me a link" }).click(); await expect(page.getByText("a link is on its way")).toBeVisible();
  await page.goto(linkIn(lastMail(email))); await page.getByLabel("New password").fill("a brand new password"); await page.getByRole("button", { name: "Save new password" }).click(); await page.waitForURL("**/sign-in?reset=1"); await signIn(page, email, "a brand new password");
  await page.goto("/app/settings"); await gets(page, () => page.getByRole("link", { name: "Download everything" }).first().click(), /\.zip$/); await page.getByRole("button", { name: "Delete workspace" }).click(); await page.getByRole("button", { name: "Yes, delete workspace" }).click(); await page.waitForURL("**/welcome"); await checkPage(page); expect(errors).toEqual([]);
});

test("the meter on the home page agrees with the engine", async ({ page }) => {
  await page.goto("/"); const said = page.locator(".tell"), hour = page.getByLabel(/^Move through the week/); await expect(said).toContainText("Water has not stopped since Tuesday"); await expect(said).toContainText("At least 9 gallons an hour");
  await hour.fill("60"); await expect(said).toContainText("No long stop since Monday"); await expect(said).toContainText("Too soon to say"); await page.getByLabel("An ordinary week").check(); await hour.fill("168"); await expect(said).toContainText("Water stops. Nobody to warn."); await page.getByLabel("Garden watered at night").check(); await expect(said).toContainText("Water stops"); await expect(said).not.toContainText("not stopped");
  await page.getByLabel("No water used").check(); await expect(said).toContainText("Nobody to warn"); await page.getByLabel("A new meter put in").check(); await hour.fill("84"); await expect(said).toContainText("The register went back"); await expect(page.locator(".looks li[data-warn]")).toHaveCount(1); await checkPage(page);
  await page.goto("/pricing"); const n = page.getByLabel("Water meters in your town"); for (const [at, plan] of [["0", "Small town"], ["8", "Town"], ["13", "Big town"]] as const) { await n.fill(at); await expect(page.locator(".fit")).toContainText(`${plan}: $`); }
});

test("menu, contact form and a wrong password", async ({ page }, info) => {
  await page.goto("/"); const button = page.getByRole("button", { name: "Menu", exact: true }), link = page.locator("header").getByRole("link", { name: "Pricing" });
  if (info.project.name === "phone") {
    await expect(link).toBeHidden(); expect((await page.locator("header").boundingBox())!.height).toBeLessThan(80); const go = (await page.getByRole("button", { name: "Open the sample town" }).first().boundingBox())!; expect(go.y + go.height).toBeLessThan(740);
    await button.click(); await checkPage(page); await page.keyboard.press("Escape"); await expect(link).toBeHidden(); await expect(button).toBeFocused(); await button.click();
  } else await expect(button).toBeHidden();
  await link.click(); await page.waitForURL("**/pricing");
  await page.goto("/contact"); await page.getByLabel("Your name").fill("Sam"); await page.getByLabel("Email").fill("sam@example.com"); await page.getByLabel("Message").fill("Hello there"); await page.getByRole("button", { name: "Send message" }).click(); await expect(page.getByText("Your message is saved")).toBeVisible();
  await page.goto("/sign-in"); await page.getByLabel("Email").fill("nobody@example.com"); await page.getByLabel("Password").fill("not the password"); await page.getByRole("button", { name: "Sign in" }).click(); await expect(page.getByRole("alert").filter({ hasText: "Invalid email or password" })).toBeVisible();
});

test("every page is accessible and fits the screen", async ({ page }) => {
  test.setTimeout(240_000);
  for (const p of ["/", "/how", "/pricing", "/method", "/help", "/contact", "/privacy", "/terms", "/sign-up", "/sign-in", "/forgot", "/reset", "/no-such-page"]) { await page.goto(p); await checkPage(page); }
  await signUp(page); for (const p of ["/app", "/app/meters", "/app/reads", "/app/credits", "/app/credits/new", "/app/check", "/app/history", "/app/settings", "/app/account"]) { await page.goto(p); await checkPage(page); }
});
