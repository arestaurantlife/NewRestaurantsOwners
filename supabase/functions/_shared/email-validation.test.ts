import { expect, test } from "bun:test";
import { normalizeAdminEmail } from "./email-validation";

test("admin refund emails normalize after validation", () => {
  expect(normalizeAdminEmail(" OWNER@Example.com ")).toBe("owner@example.com");
});

test("admin refund emails longer than 255 characters are rejected before pattern matching", () => {
  const malformed = `a@b.${"b.".repeat(200)}x`;
  expect(malformed.length).toBeGreaterThan(255);
  expect(normalizeAdminEmail(malformed)).toBeNull();
});

test("admin refund emails reject malformed and non-string values", () => {
  expect(normalizeAdminEmail("not-an-email")).toBeNull();
  expect(normalizeAdminEmail(null)).toBeNull();
});
