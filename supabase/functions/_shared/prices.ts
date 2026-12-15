// Single source of truth for membership prices on the server.
// Price IDs come from secrets, or from Stripe lookup keys when a secret is missing;
// nothing is hardcoded, so test and live Stripe accounts work with the same code.
export type Plan = "starter" | "professional";
export type Interval = "monthly" | "annual";

/** Free-trial length for a first-time Starter annual subscriber (0 = no trial). Pending final confirmation. */
export const STARTER_ANNUAL_TRIAL_DAYS = 7;
export const STARTER_MONTHLY_TRIAL_DAYS = 7;

export const PLANS: readonly Plan[] = ["starter", "professional"];
export const INTERVALS: readonly Interval[] = ["monthly", "annual"];

type Slot = { plan: Plan; interval: Interval; secret: string; lookupKey: string };
export const PRICE_SLOTS: readonly Slot[] = [
  { plan: "starter", interval: "monthly", secret: "STRIPE_PRICE_STARTER_MONTHLY", lookupKey: "nro_starter_monthly" },
  { plan: "starter", interval: "annual", secret: "STRIPE_PRICE_STARTER_ANNUAL", lookupKey: "nro_starter_annual" },
  { plan: "professional", interval: "monthly", secret: "STRIPE_PRICE_PRO_MONTHLY", lookupKey: "nro_professional_monthly" },
  { plan: "professional", interval: "annual", secret: "STRIPE_PRICE_PRO_ANNUAL", lookupKey: "nro_professional_annual" },
];

/** Only Starter/Professional and monthly/annual may be bought; Enterprise, price IDs and anything else are rejected. */
export function parsePlanRequest(body: unknown): { plan: Plan; interval: Interval } | null {
  const b = (body ?? {}) as Record<string, unknown>;
  const plan = PLANS.find((p) => p === b.plan);
  const interval = INTERVALS.find((i) => i === b.interval);
  return plan && interval ? { plan, interval } : null;
}

/** Trial and discount rules for a checkout. */
export function checkoutTerms(plan: Plan, interval: Interval, hasEverSubscribed: boolean) {
  const days = plan !== "starter" || hasEverSubscribed ? 0
    : interval === "annual" ? STARTER_ANNUAL_TRIAL_DAYS : STARTER_MONTHLY_TRIAL_DAYS;
  return {
    trialDays: days > 0 ? days : 0,
    // Exclusive Codes are a first-month offer: monthly only, never on annual.
    allowPromotionCodes: interval === "monthly",
  };
}

type StripePrice = {
  id: string; active?: boolean; lookup_key?: string | null;
  product: string | { id: string };
  recurring?: { interval?: string } | null;
};
type Entry = { priceId: string; productId: string };
type Deps = { env: (name: string) => string | undefined; fetchFn: typeof fetch; now?: () => number };

const RETRY_MS = 60_000;
const STRIPE_INTERVAL: Record<Interval, string> = { monthly: "month", annual: "year" };
const slotKey = (plan: Plan, interval: Interval) => `${plan}:${interval}`;

export function createPriceCatalog(deps: Deps) {
  let cached: { until: number; entries: Map<string, Entry> } | null = null;
  let pending: Promise<Map<string, Entry>> | null = null;
  const now = deps.now ?? Date.now;

  async function get(path: string): Promise<{ ok: boolean; body: any }> {
    const key = deps.env("STRIPE_SECRET_KEY");
    if (!key) throw new Error("STRIPE_SECRET_KEY is not set");
    const res = await deps.fetchFn(`https://api.stripe.com/v1/${path}`, { headers: { Authorization: `Bearer ${key}` } });
    return { ok: res.ok, body: await res.json() };
  }

  async function load(): Promise<Map<string, Entry>> {
    const entries = new Map<string, Entry>();
    const accept = (slot: Slot, price: StripePrice | undefined) => {
      if (!price) return;
      if (price.recurring?.interval !== STRIPE_INTERVAL[slot.interval]) {
        console.error(`[PRICES] ${slot.secret}/${slot.lookupKey} is not billed per ${STRIPE_INTERVAL[slot.interval]}; ignored`);
        return;
      }
      const productId = typeof price.product === "string" ? price.product : price.product?.id;
      if (productId) entries.set(slotKey(slot.plan, slot.interval), { priceId: price.id, productId });
    };

    const fromSecret = PRICE_SLOTS.filter((s) => deps.env(s.secret));
    const fromLookup = PRICE_SLOTS.filter((s) => !deps.env(s.secret));
    await Promise.all([
      ...fromSecret.map(async (slot) => {
        const { ok, body } = await get(`prices/${encodeURIComponent(deps.env(slot.secret)!.trim())}`);
        if (ok) accept(slot, body); else console.error(`[PRICES] ${slot.secret} does not name a usable Stripe price`);
      }),
      (async () => {
        if (!fromLookup.length) return;
        const params = new URLSearchParams({ active: "true", limit: "100" });
        for (const s of fromLookup) params.append("lookup_keys[]", s.lookupKey);
        const { ok, body } = await get(`prices?${params}`);
        if (!ok) throw new Error("Stripe price lookup failed");
        for (const slot of fromLookup) {
          accept(slot, (body.data as StripePrice[]).find((p) => p.lookup_key === slot.lookupKey && p.active !== false));
        }
      })(),
    ]);
    // A complete catalog is kept for the life of the worker; a partial one is retried soon.
    cached = { until: entries.size === PRICE_SLOTS.length ? Infinity : now() + RETRY_MS, entries };
    return entries;
  }

  function entries(): Promise<Map<string, Entry>> {
    if (cached && now() < cached.until) return Promise.resolve(cached.entries);
    pending ??= load().finally(() => { pending = null; });
    return pending;
  }

  return {
    /** { plan, interval } -> Stripe price ID. Throws when that price is not configured. */
    async resolvePriceId({ plan, interval }: { plan: Plan; interval: Interval }): Promise<string> {
      const entry = (await entries()).get(slotKey(plan, interval));
      if (!entry) throw new Error(`No Stripe price configured for ${plan} ${interval}`);
      return entry.priceId;
    },
    /** Stripe product ID -> tier; monthly and annual products of one plan share a tier. Enterprise is not sold. */
    async productTiers(): Promise<Record<string, Plan>> {
      const tiers: Record<string, Plan> = {};
      for (const [key, entry] of await entries()) tiers[entry.productId] = key.split(":")[0] as Plan;
      return tiers;
    },
  };
}

// deno-lint-ignore no-explicit-any
const runtimeEnv = (name: string): string | undefined => (globalThis as any).Deno?.env.get(name) || undefined;
const catalog = createPriceCatalog({ env: runtimeEnv, fetchFn: (...a) => fetch(...a) });

export const resolvePriceId = catalog.resolvePriceId;
export const productTiers = catalog.productTiers;
