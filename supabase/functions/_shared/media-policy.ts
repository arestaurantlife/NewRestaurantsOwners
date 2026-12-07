export const TIER_RANK: Record<string, number> = { starter: 1, professional: 2, enterprise: 3 };
export const PRODUCT_TIERS: Record<string, string> = {
  prod_TklF0dW7NLmDbW: "starter", prod_TklGmoEjtrJEhN: "professional", prod_TklGsn7x8cQTbx: "enterprise",
};
export const BUNDLE_SLUGS = ["psychology-of-restaurant-theft", "service-vs-hospitality", "science-of-restaurant-budget"];
export interface Subscription { status: string; items: { data: { price: { product: unknown } }[] } }
export function qualifies(subs: Subscription[], tier: string, allowTrial: boolean): boolean {
  return subs.some(s => (s.status === "active" || (allowTrial && s.status === "trialing")) &&
    (TIER_RANK[PRODUCT_TIERS[String(s.items.data[0]?.price.product)]] ?? 0) >= (TIER_RANK[tier] ?? 1));
}
export function paidBook(sessions: { mode: string | null; payment_status: string; metadata: Record<string, string> | null }[], book: { id: string; slug: string }): boolean {
  return sessions.some(s => s.mode === "payment" && s.payment_status === "paid" &&
    (s.metadata?.ebook_id === book.id || (BUNDLE_SLUGS.includes(book.slug) && s.metadata?.ebook_bundle === "core-3")));
}
export const visible = (published: boolean, admin: boolean) => published || admin;
export const featureEligible = (subs: Subscription[]) => subs.some(s => s.status === "active" || s.status === "trialing");
export function deliveryLink(kind: string, key: string, value: string, download = false) {
  const params = new URLSearchParams({ kind, [key]: value });
  if (download) params.set("download", "1");
  return `/__nro_media?${params}`;
}
export function safePath(path: string) {
  return path.length > 0 && path.length < 1500 && !path.split("/").some(p => !p || p === "." || p === "..") && !/[\x00-\x1f\\]/.test(path);
}

/** Bound streaming requests to small chunks, below Cloud's worker duration limits. */
export function boundedRange(range: string | null, path: string): string | null {
  if (!range || !/\.(mp4|webm|mov|mp3|m4a|wav|ogg|aac)$/i.test(path)) return range;
  const match = /^bytes=(\d+)-(\d*)$/.exec(range);
  if (!match) return range;
  const start = Number(match[1]);
  const requestedEnd = match[2] ? Number(match[2]) : Infinity;
  if (!Number.isSafeInteger(start)) return range;
  return `bytes=${start}-${Math.min(requestedEnd, start + 1024 * 1024 - 1)}`;
}
