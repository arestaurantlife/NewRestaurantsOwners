/* No credentials or media bodies are stored in worker state or caches. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));
/* A force-reloaded page is uncontrolled while this worker stays active; it asks to be claimed. */
self.addEventListener("message", event => {
  if (event.data?.type === "nro-media-claim") event.waitUntil(self.clients.claim());
});
const failure = status => new Response("This file is not available. Return to the site and try again.", {
  status, headers: { "Content-Type": "text/plain", "Cache-Control": "no-store" },
});
const askClient = client => new Promise(resolve => {
  const channel = new MessageChannel();
  const timeout = setTimeout(() => { channel.port1.close(); resolve(null); }, 3000);
  channel.port1.onmessage = event => { clearTimeout(timeout); channel.port1.close(); resolve(event.data); };
  client.postMessage({ type: "nro-media-auth" }, [channel.port2]);
});
self.addEventListener("fetch", event => {
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin || url.pathname !== "/__nro_media") return;
  event.respondWith((async () => {
    if (!["GET", "HEAD"].includes(event.request.method)) return failure(405);
    // A PDF's native viewer may be a new client without an app listener; use its opener's app session.
    const primary = event.clientId ? await self.clients.get(event.clientId) : null;
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const candidates = [primary, ...windows.filter(c => c.id !== primary?.id)].filter(c => c && new URL(c.url).origin === self.location.origin);
    let config = null;
    for (const client of candidates) {
      config = await askClient(client);
      if (config && !config.error) break;
    }
    if (!config || config.error) return failure(401);
    const target = new URL(config.endpoint);
    if (target.protocol !== "https:" || target.pathname !== "/functions/v1/deliver-media") return failure(502);
    target.search = url.search;
    const headers = new Headers({ apikey: config.key });
    if (config.token) headers.set("Authorization", `Bearer ${config.token}`);
    const range = event.request.headers.get("Range");
    if (range) headers.set("Range", range);
    try {
      const upstream = await fetch(target, { method: event.request.method, headers, cache: "no-store", redirect: "error" });
      const resultHeaders = new Headers(upstream.headers);
      resultHeaders.set("Cache-Control", "no-store");
      return new Response(upstream.body, { status: upstream.status, headers: resultHeaders });
    } catch { return failure(502); }
  })());
});
