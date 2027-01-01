import { test } from "node:test";
import assert from "node:assert/strict";
import { pdfEligible, pdfRequiredTier, type Subscription } from "./media-policy.ts";

const TIERS = {
  prod_starter: "starter",
  prod_professional: "professional",
  prod_enterprise: "enterprise",
};

const subscription = (status: string, product = "prod_starter"): Subscription => ({
  status,
  items: { data: [{ price: { product } }] },
});

test("pdfRequiredTier defaults every value except professional to Starter", () => {
  assert.equal(pdfRequiredTier("professional"), "professional");
  assert.equal(pdfRequiredTier("starter"), "starter");
  assert.equal(pdfRequiredTier(null), "starter");
  assert.equal(pdfRequiredTier(undefined), "starter");
  assert.equal(pdfRequiredTier("unexpected"), "starter");
});

test("Starter PDFs keep existing active and trialing subscriber access", () => {
  for (const status of ["active", "trialing"]) {
    assert.equal(pdfEligible([subscription(status)], "starter", TIERS), true);
    assert.equal(pdfEligible([subscription(status)], null, TIERS), true);
  }
});

test("Professional PDFs allow active and trialing Professional or Enterprise subscribers", () => {
  for (const status of ["active", "trialing"]) {
    assert.equal(pdfEligible([subscription(status, "prod_professional")], "professional", TIERS), true);
    assert.equal(pdfEligible([subscription(status, "prod_enterprise")], "professional", TIERS), true);
  }
});

test("Starter subscribers do not unlock Professional PDFs", () => {
  for (const status of ["active", "trialing"]) {
    assert.equal(pdfEligible([subscription(status, "prod_starter")], "professional", TIERS), false);
  }
});

test("canceled and past_due subscriptions do not unlock PDFs", () => {
  for (const status of ["canceled", "past_due"]) {
    assert.equal(pdfEligible([subscription(status)], "starter", TIERS), false);
    assert.equal(pdfEligible([subscription(status, "prod_professional")], "professional", TIERS), false);
  }
});

test("missing subscriptions do not unlock PDFs", () => {
  assert.equal(pdfEligible([], "starter", TIERS), false);
  assert.equal(pdfEligible([], "professional", TIERS), false);
});
