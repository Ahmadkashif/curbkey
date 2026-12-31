import { layout, readingsFile } from "./town";
import { pdf, type Person, upload } from "./helpers";

let n = 0;
const meterOf = async (p: Person) => {
  const number = `SECRET-A${++n}`; await p.ok("POST", "/api/readings", readingsFile([number], { leak: 8 }));
  const f = new FormData(); f.set("file", new File([`Meter,Name,Service,Mail,Phone\n${number},SECRET-A,1 Test Road,"1 Test Road, Sampleton",620-555-0101`], "a.csv")); f.set("columns", JSON.stringify({ meter: 0, name: 1, service: 2, mail: 3, phone: 4 })); await p.ok("POST", "/api/accounts", f);
  return (await p.ok("GET", "/api/meters")).meters.find((m: { number: string }) => m.number === number).id as string;
};
export const claimOf = async (p: Person, file?: string) => { await p.ok("PUT", "/api/rates", { base: 10, tiers: [{ upTo: null, price: 5 }], sewer: 5, sewerFixed: false }); await p.ok("PUT", "/api/policy", { basis: "average", trigger: 2, water: 50, sewer: 50, bills: 2, every: 0, days: 0, proof: false, cap: 0 }); return (await p.ok("POST", "/api/credits", { meter: await meterOf(p), bills: [{ from: "2026-01-01", to: "2026-02-01", gallons: 9000, usual: 3000 }], repaired: "", asked: "2026-02-03", proof: false, note: "SECRET-A", ...(file && { file }) })).id as string; };
/**
 * One line for each address with an id in it. `make` creates the thing as its owner and returns its address.
 * The isolation test tries every method on it from another workspace. A route that is missing here fails the test.
 */
export const cases: Record<string, { make: (p: Person) => Promise<string>; change?: unknown }> = {
  "/api/files/[id]": { make: async (p) => `/api/files/${(await p.ok("POST", "/api/files", upload("secret.txt", "SECRET-A plain words"))).file.id}` },
  "/api/meters/[id]": { make: async (p) => `/api/meters/${await meterOf(p)}`, change: { note: "stolen" } },
  "/api/meters/[id]/bill": { make: async (p) => `/api/meters/${await meterOf(p)}/bill?from=2026-01-01&to=2026-02-01` },
  "/api/notices/[id]": { make: async (p) => `/api/notices/${(await p.ok("POST", "/api/notices", { meters: [await meterOf(p)], how: "letter" })).batch}` },
  "/api/credits/[id]": { make: async (p) => `/api/credits/${await claimOf(p)}`, change: { yes: true, reason: "x" } },
  "/api/credits/[id]/pdf": { make: async (p) => `/api/credits/${await claimOf(p)}/pdf` },
};
export { layout, pdf };

/** Routes that do not need a workspace. Everything else must answer 401 to a stranger. */
export const open = ["/api/auth/[...all]", "/api/health", "/api/sample", "/api/samples/[name]", "/api/billing/webhook", "/api/contact"];
