// Membership plans sold on the site. Display amounts only: Stripe price IDs live on the server.
export type PlanKey = "starter" | "professional";
export type BillingInterval = "monthly" | "annual";

/** Whole-dollar display prices. */
export const PLAN_PRICES: Record<PlanKey, Record<BillingInterval, number>> = {
  starter: { monthly: 47, annual: 470 },
  professional: { monthly: 97, annual: 970 },
};

/** Annual price shown as a per-month equivalent, e.g. 470 -> "39.17". */
export const annualMonthlyEquivalent = (plan: PlanKey) => (PLAN_PRICES[plan].annual / 12).toFixed(2);
