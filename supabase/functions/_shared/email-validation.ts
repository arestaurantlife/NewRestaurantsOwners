/** Normalize an admin-supplied email only after enforcing a strict input bound. */
export function normalizeAdminEmail(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 255) return null;
  const email = value.trim().toLowerCase();
  if (email.length === 0 || email.length > 255) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  return email;
}
