/** Deletes readings past the days a town keeps, once an hour, whether or not anybody signs in. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { purge } = await import("./product/desk.ts");
  const run = () => { try { purge(); } catch (e) { console.error("Old readings were not deleted:", (e as Error).message); } };
  setTimeout(run, 10_000).unref(); setInterval(run, 3600_000).unref();
}
