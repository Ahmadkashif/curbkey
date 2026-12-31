/** Everything a product changes first. Safe to import anywhere: no secrets here. */
export type Limits = { members: number; storageMb: number } & Record<string, number>;
export type Plan = {
  id: string;
  name: string;
  /** Shown to buyers. The amount charged is set in Stripe under the price id. */
  monthly: number;
  currency: string;
  /** Name of the environment variable that holds the Stripe price id. */
  stripePriceEnv?: string;
  limits: Limits;
};

export const product = {
  name: "Curbkey",
  /** Short, lower case. Used for cookies and file names. */
  slug: "curbkey",
  port: 5225,
  trialDays: 30,
  /** What a new workspace gets during its trial, and what a sample workspace gets. */
  trial: { id: "trial", name: "Free trial", monthly: 0, currency: "USD", limits: { members: 10, storageMb: 200, meters: 2500 } } as Plan,
  plans: [
    { id: "small", name: "Small town", monthly: 79, currency: "USD", stripePriceEnv: "STRIPE_PRICE_SMALL", limits: { members: 5, storageMb: 500, meters: 750 } },
    { id: "town", name: "Town", monthly: 199, currency: "USD", stripePriceEnv: "STRIPE_PRICE_TOWN", limits: { members: 10, storageMb: 1000, meters: 2500 } },
    { id: "county", name: "Big town", monthly: 449, currency: "USD", stripePriceEnv: "STRIPE_PRICE_COUNTY", limits: { members: 25, storageMb: 4000, meters: 10000 } },
  ] as Plan[],
  uploads: {
    maxMb: 30,
    /** For proof of a repair. Files of readings are read and not kept. Checked against the bytes of the file, not its name. */
    types: ["application/pdf", "image/jpeg", "image/png", "text/csv", "text/plain"],
  },
};
