export const TIER_RANK: Record<string, number> = { starter: 1, professional: 2, enterprise: 3 };
export const BUNDLE_SLUGS = ["psychology-of-restaurant-theft", "service-vs-hospitality", "science-of-restaurant-budget"];
export interface Subscription { status: string; items: { data: { price: { product: unknown } }[] } }
/** `productTiers` is the Stripe product -> tier map from `prices.ts` (both billing intervals of a plan share a tier). */
export function qualifies(subs: Subscription[], tier: string, allowTrial: boolean, productTiers: Record<string, string>): boolean {
  return subs.some(s => (s.status === "active" || (allowTrial && s.status === "trialing")) &&
    (TIER_RANK[productTiers[String(s.items.data[0]?.price.product)]] ?? 0) >= (TIER_RANK[tier] ?? 1));
}
export function paidBook(sessions: { mode: string | null; payment_status: string; metadata: Record<string, string> | null }[], book: { id: string; slug: string }): boolean {
  return sessions.some(s => s.mode === "payment" && s.payment_status === "paid" &&
    (s.metadata?.ebook_id === book.id || (BUNDLE_SLUGS.includes(book.slug) && s.metadata?.ebook_bundle === "core-3")));
}
export const visible = (published: boolean, admin: boolean) => published || admin;
export const featureEligible = (subs: Subscription[]) => subs.some(s => s.status === "active" || s.status === "trialing");
export function pdfRequiredTier(accessLevel?: string | null): "starter" | "professional" {
  return accessLevel === "professional" ? "professional" : "starter";
}
export function pdfEligible(subs: Subscription[], accessLevel: string | null | undefined, productTiers: Record<string, string>): boolean {
  if (pdfRequiredTier(accessLevel) === "professional") return qualifies(subs, "professional", true, productTiers);
  return featureEligible(subs);
}
/** A document as listed to a viewer. Only admins receive the private file location. */
export function pdfListRow<T extends { storage_path: string; access_level?: string | null }>(row: T, isAdmin: boolean, unlocked: boolean) {
  const { storage_path, ...shared } = row;
  return { ...shared, ...(isAdmin ? { storage_path } : {}), locked: !unlocked, required_plan: pdfRequiredTier(row.access_level) };
}
export function deliveryLink(kind: string, key: string, value: string, download = false) {
  const params = new URLSearchParams({ kind, [key]: value });
  if (download) params.set("download", "1");
  return `/__nro_media?${params}`;
}
/** Members-only media must pass the live access check on every playback request. */
export function contentPlayback(item: { slug: string; storage_path: string | null; media_url: string | null; access: string }): { url: string | null; type: "embed" | "file" | null } {
  if (item.storage_path) return { url: deliveryLink("content", "slug", item.slug), type: "file" };
  if (item.access === "free" && item.media_url) return { url: item.media_url, type: "embed" };
  return { url: null, type: null };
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
