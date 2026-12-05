import { test } from "node:test";
import { strict as assert } from "node:assert";
import { checklistSchema } from "./checklist";

test("checklist requests reject invalid email addresses", () => {
  assert.equal(checklistSchema.safeParse({ firstName: "Walter", email: "not-an-email" }).success, false);
});
test("checklist email addresses normalize for duplicate handling", () => {
  assert.equal(checklistSchema.parse({ firstName: "Walter", email: " OWNER@Example.com " }).email, "owner@example.com");
});
test("the free checklist does not require launch-email consent", () => {
  assert.equal(checklistSchema.parse({ firstName: "Walter", email: "owner@example.com" }).marketingConsent, false);
  assert.equal(checklistSchema.parse({ firstName: "Walter", email: "owner@example.com", marketingConsent: true }).marketingConsent, true);
});