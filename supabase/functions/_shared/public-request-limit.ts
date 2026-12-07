/**
 * Best-effort, per-instance request limiting without reading private records.
 * Keys should identify only the current email and network, never other visitors.
 */
export function createPublicRequestLimiter(limit: number, windowMs: number) {
  const hits = new Map<string, number[]>();

  return (key: string, now = Date.now()): boolean => {
    const recent = (hits.get(key) ?? []).filter((timestamp) => now - timestamp < windowMs);
    if (recent.length >= limit) {
      hits.set(key, recent);
      return true;
    }

    // Prevent an abandoned instance's map from growing indefinitely.
    if (!hits.has(key) && hits.size >= 5_000) {
      for (const [storedKey, timestamps] of hits) {
        if (!timestamps.some((timestamp) => now - timestamp < windowMs)) hits.delete(storedKey);
      }
    }

    recent.push(now);
    hits.set(key, recent);
    return false;
  };
}
