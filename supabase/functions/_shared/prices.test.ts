import { test } from "node:test";
import assert from "node:assert/strict";
import { checkoutTerms, createPriceCatalog, parsePlanRequest, STARTER_ANNUAL_TRIAL_DAYS } from "./prices.ts";

const PRICES = [
  { id: "price_sm", lookup_key: "nro_starter_monthly", product: "prod_s_month", recurring: { interval: "month" }, active: true },
  { id: "price_sa", lookup_key: "nro_starter_annual", product: "prod_s_year", recurring: { interval: "year" }, active: true },
  { id: "price_pm", lookup_key: "nro_professional_monthly", product: "prod_p", recurring: { interval: "month" }, active: true },
  { id: "price_pa", lookup_key: "nro_professional_annual", product: "prod_p", recurring: { interval: "year" }, active: true },
];

function fakeStripe(prices = PRICES) {
  const calls: string[] = [];
  const fetchFn = (async (url: string) => {
    const u = new URL(url);
    calls.push(u.pathname + u.search);
    if (u.pathname === "/v1/prices") {
      const keys = u.searchParams.getAll("lookup_keys[]");
      return new Response(JSON.stringify({ data: prices.filter((p) => keys.includes(p.lookup_key)) }));
    }
    const price = prices.find((p) => p.id === u.pathname.split("/").pop());
    return new Response(JSON.stringify(price ?? { error: {} }), { status: price ? 200 : 404 });
  }) as unknown as typeof fetch;
  return { calls, fetchFn };
}
const env = (vars: Record<string, string>) => (name: string) => ({ STRIPE_SECRET_KEY: "sk_x", ...vars })[name];

test("only Starter and Professional, monthly or annual, can be bought", () => {
  assert.deepEqual(parsePlanRequest({ plan: "starter", interval: "annual" }), { plan: "starter", interval: "annual" });
  assert.equal(parsePlanRequest({ plan: "enterprise", interval: "monthly" }), null);
  assert.equal(parsePlanRequest({ priceId: "price_old" }), null);
  assert.equal(parsePlanRequest({ plan: "professional", interval: "weekly" }), null);
  assert.equal(parsePlanRequest({ plan: "professional" }), null);
  assert.equal(parsePlanRequest(null), null);
});

test("Starter gives a 7-day trial to first-time subscribers on both intervals; Professional never", () => {
  assert.equal(STARTER_ANNUAL_TRIAL_DAYS, 7);
  assert.equal(checkoutTerms("starter", "monthly", false).trialDays, 7);
  assert.equal(checkoutTerms("starter", "annual", false).trialDays, STARTER_ANNUAL_TRIAL_DAYS);
  assert.equal(checkoutTerms("starter", "monthly", true).trialDays, 0);
  assert.equal(checkoutTerms("starter", "annual", true).trialDays, 0);
  assert.equal(checkoutTerms("professional", "monthly", false).trialDays, 0);
  assert.equal(checkoutTerms("professional", "annual", false).trialDays, 0);
});

test("promotion codes are offered on monthly checkouts only", () => {
  assert.equal(checkoutTerms("starter", "monthly", false).allowPromotionCodes, true);
  assert.equal(checkoutTerms("professional", "monthly", true).allowPromotionCodes, true);
  assert.equal(checkoutTerms("starter", "annual", false).allowPromotionCodes, false);
  assert.equal(checkoutTerms("professional", "annual", false).allowPromotionCodes, false);
});

test("without secrets, prices come from Stripe lookup keys and are cached", async () => {
  const { calls, fetchFn } = fakeStripe();
  const catalog = createPriceCatalog({ env: env({}), fetchFn });
  assert.equal(await catalog.resolvePriceId({ plan: "starter", interval: "annual" }), "price_sa");
  assert.equal(await catalog.resolvePriceId({ plan: "professional", interval: "monthly" }), "price_pm");
  assert.equal(calls.length, 1);
  assert.match(calls[0], /active=true/);
});

test("a configured secret wins over the lookup key", async () => {
  const { fetchFn } = fakeStripe([...PRICES, { id: "price_secret", lookup_key: "", product: "prod_p", recurring: { interval: "year" }, active: true }]);
  const catalog = createPriceCatalog({ env: env({ STRIPE_PRICE_PRO_ANNUAL: "price_secret" }), fetchFn });
  assert.equal(await catalog.resolvePriceId({ plan: "professional", interval: "annual" }), "price_secret");
  assert.equal(await catalog.resolvePriceId({ plan: "starter", interval: "monthly" }), "price_sm");
});

test("monthly and annual products of a plan map to the same tier", async () => {
  const catalog = createPriceCatalog({ env: env({}), fetchFn: fakeStripe().fetchFn });
  assert.deepEqual(await catalog.productTiers(), { prod_s_month: "starter", prod_s_year: "starter", prod_p: "professional" });
});

test("a missing or wrong-interval price is refused rather than charged", async () => {
  const wrong = PRICES.map((p) => p.id === "price_sa" ? { ...p, recurring: { interval: "month" } } : p).filter((p) => p.id !== "price_pa");
  const catalog = createPriceCatalog({ env: env({}), fetchFn: fakeStripe(wrong).fetchFn });
  await assert.rejects(catalog.resolvePriceId({ plan: "starter", interval: "annual" }));
  await assert.rejects(catalog.resolvePriceId({ plan: "professional", interval: "annual" }));
  assert.equal(await catalog.resolvePriceId({ plan: "starter", interval: "monthly" }), "price_sm");
});
