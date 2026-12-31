import { expect, test } from "vitest";
import { join, pdf, signUp, upload } from "./helpers";
import { claimOf } from "./isolation-cases";

test("the bill of an approved credit stays when a second request with the same bill is deleted", async () => {
  const o = await signUp(), m = await join(o), bill = (await o.ok("POST", "/api/files", upload("plumber.pdf", pdf))).file.id as string;
  const approved = await claimOf(o, bill), second = await claimOf(o, bill), third = await claimOf(o, bill);
  await o.ok("PUT", `/api/credits/${approved}`, { yes: true, reason: "Checked by hand." });
  await m.ok("DELETE", `/api/credits/${second}`);
  await m.ok("DELETE", `/api/credits/${third}`);
  expect((await o.get(`/api/files/${bill}`)).status).toBe(200);
  expect((await m.call("DELETE", `/api/files/${bill}`)).status).toBe(409);
});

test("a bill goes with the last request that holds it", async () => {
  const o = await signUp(), bill = (await o.ok("POST", "/api/files", upload("plumber.pdf", pdf))).file.id as string;
  const a = await claimOf(o, bill), b = await claimOf(o, bill);
  await o.ok("DELETE", `/api/credits/${a}`);
  expect((await o.get(`/api/files/${bill}`)).status).toBe(200);
  await o.ok("DELETE", `/api/credits/${b}`);
  expect((await o.get(`/api/files/${bill}`)).status).toBe(404);
});
