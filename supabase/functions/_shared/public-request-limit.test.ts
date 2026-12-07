import { describe, expect, test } from "bun:test";
import { createPublicRequestLimiter } from "./public-request-limit";

describe("public request limits", () => {
  test("the waiting list allows three requests per email and network in ten minutes", () => {
    const limited = createPublicRequestLimiter(3, 600_000);
    const key = "192.0.2.10:owner@example.com";
    expect(limited(key, 1_000)).toBe(false);
    expect(limited(key, 2_000)).toBe(false);
    expect(limited(key, 3_000)).toBe(false);
    expect(limited(key, 4_000)).toBe(true);
    expect(limited(key, 602_001)).toBe(false);
  });

  test("one visitor cannot consume another email's waiting-list allowance", () => {
    const limited = createPublicRequestLimiter(3, 600_000);
    for (let attempt = 0; attempt < 3; attempt++) limited("192.0.2.10:first@example.com", 1_000);
    expect(limited("192.0.2.10:first@example.com", 2_000)).toBe(true);
    expect(limited("192.0.2.10:second@example.com", 2_000)).toBe(false);
  });

  test("the checklist allows thirty requests per email and network in one minute", () => {
    const limited = createPublicRequestLimiter(30, 60_000);
    const key = "192.0.2.10:owner@example.com";
    for (let attempt = 0; attempt < 30; attempt++) {
      expect(limited(key, 1_000)).toBe(false);
    }
    expect(limited(key, 2_000)).toBe(true);
    expect(limited(key, 61_001)).toBe(false);
  });
});
