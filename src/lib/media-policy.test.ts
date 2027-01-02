import { test } from "node:test";
import { strict as assert } from "node:assert";
import { qualifies, paidBook, visible, featureEligible, deliveryLink, contentPlayback, safePath, boundedRange, pdfListRow } from "../../supabase/functions/_shared/media-policy";
const TIERS = { prod_starter_month: "starter", prod_starter_year: "starter", prod_pro: "professional", prod_ent: "enterprise" };
const subscription = (status: string, product = "prod_starter_month") => ({ status, items: { data: [{ price: { product } }] } });
test("active Starter can access Starter lessons", () => assert.equal(qualifies([subscription("active")], "starter", true, TIERS), true));
test("Starter cannot access Professional lessons", () => assert.equal(qualifies([subscription("active")], "professional", true, TIERS), false));
test("Enterprise includes Professional lessons", () => assert.equal(qualifies([subscription("active", "prod_ent")], "professional", true, TIERS), true));
test("annual Starter has the same access as monthly Starter", () => assert.equal(qualifies([subscription("active", "prod_starter_year")], "starter", true, TIERS), true));
test("trial members can access lessons", () => assert.equal(qualifies([subscription("trialing")], "starter", true, TIERS), true));
test("trial members cannot access member eBooks", () => assert.equal(qualifies([subscription("trialing")], "starter", false, TIERS), false));
test("ended membership denies a subsequent lesson request", () => assert.equal(qualifies([subscription("canceled")], "starter", true, TIERS), false));
test("signed-out visitors do not have subscriber access", () => assert.equal(qualifies([], "starter", true, TIERS), false));
test("unknown products cannot grant access", () => assert.equal(qualifies([subscription("active", "unrecognized")], "starter", true, TIERS), false));
test("withdrawn material is denied to visitors", () => assert.equal(visible(false, false), false));
test("admins retain unpublished preview access", () => assert.equal(visible(false, true), true));
test("feature PDFs include trials", () => assert.equal(featureEligible([subscription("trialing")]), true));
test("feature PDFs exclude ended memberships", () => assert.equal(featureEligible([subscription("canceled")]), false));
test("a settled individual eBook purchase remains eligible", () => assert.equal(paidBook([{ mode: "payment", payment_status: "paid", metadata: { ebook_id: "book-1" } }], { id: "book-1", slug: "other" }), true));
test("an unpaid checkout does not grant eBook access", () => assert.equal(paidBook([{ mode: "payment", payment_status: "unpaid", metadata: { ebook_id: "book-1" } }], { id: "book-1", slug: "other" }), false));
test("the paid core bundle includes its original books", () => assert.equal(paidBook([{ mode: "payment", payment_status: "paid", metadata: { ebook_bundle: "core-3" } }], { id: "book-1", slug: "psychology-of-restaurant-theft" }), true));
test("the bundle does not grant unrelated books", () => assert.equal(paidBook([{ mode: "payment", payment_status: "paid", metadata: { ebook_bundle: "core-3" } }], { id: "book-1", slug: "other" }), false));
test("delivery links contain resource identity rather than storage credentials", () => {
  assert.equal(deliveryLink("content", "slug", "lesson-one"), "/__nro_media?kind=content&slug=lesson-one");
  assert.equal(new URL(deliveryLink("ebook", "id", "book-1", true), "https://example.com").searchParams.get("download"), "1");
});
test("members-only external links are never disclosed for later reuse", () => {
  assert.deepEqual(contentPlayback({ slug: "lesson-one", storage_path: null, media_url: "https://youtu.be/private-lesson", access: "subscriber" }), { url: null, type: null });
});
test("free lessons can still use external embeds", () => {
  assert.deepEqual(contentPlayback({ slug: "welcome", storage_path: null, media_url: "https://youtu.be/welcome", access: "free" }), { url: "https://youtu.be/welcome", type: "embed" });
});
test("members-only uploaded media uses access-checked delivery", () => {
  assert.deepEqual(contentPlayback({ slug: "lesson-one", storage_path: "media/lesson.mp4", media_url: null, access: "subscriber" }), { url: "/__nro_media?kind=content&slug=lesson-one", type: "file" });
});
test("storage traversal is rejected", () => { assert.equal(safePath("../private.pdf"), false); assert.equal(safePath("folder/book.pdf"), true); });
test("video buffering is bounded to one megabyte per request", () => assert.equal(boundedRange("bytes=0-", "lesson.mp4"), "bytes=0-1048575"));
test("media seek ranges preserve the requested offset", () => assert.equal(boundedRange("bytes=2000000-", "podcast.mp3"), "bytes=2000000-3048575"));
test("short ranges and PDF ranges are not expanded or truncated", () => {
  assert.equal(boundedRange("bytes=0-31", "lesson.mp4"), "bytes=0-31");
  assert.equal(boundedRange("bytes=0-", "guide.pdf"), "bytes=0-");
});
const pdfRow = { id: "pdf-1", title: "Cost sheet", storage_path: "food-cost-control/sheet.pdf", access_level: "professional" };
test("locked and unlocked documents never tell members where the file is stored", () => {
  assert.equal("storage_path" in pdfListRow(pdfRow, false, false), false);
  assert.equal("storage_path" in pdfListRow(pdfRow, false, true), false);
});
test("admins keep the file location so they can remove documents", () => assert.equal(pdfListRow(pdfRow, true, true).storage_path, pdfRow.storage_path));
