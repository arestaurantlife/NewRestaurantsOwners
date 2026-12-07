import { supabase } from "@/integrations/supabase/client";

/** Native media requests stay same-origin; the worker supplies current auth in headers. */
export const mediaDeliveryUrl = (kind: string, key: string, value: string) =>
  `/__nro_media?${new URLSearchParams({ kind, [key]: value })}`;

let installation: Promise<void> | undefined;
export function initializeMediaDelivery(): Promise<void> {
  if (installation) return installation;
  installation = (async () => {
    if (!("serviceWorker" in navigator)) throw new Error("Secure media delivery requires service worker support");
    navigator.serviceWorker.addEventListener("message", async event => {
      if (event.data?.type !== "nro-media-auth" || !event.ports[0]) return;
      const port = event.ports[0];
      try {
        const { data, error } = await supabase.auth.getSession();
        if (error) throw error;
        port.postMessage({
          endpoint: `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/deliver-media`,
          key: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
          token: data.session?.access_token ?? null,
        });
      } catch {
        port.postMessage({ error: true });
      }
    });
    await navigator.serviceWorker.register("/nro-media-worker.js", { scope: "/", updateViaCache: "none" });
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise<void>((resolve, reject) => {
        const timeout = window.setTimeout(() => reject(new Error("Secure media initialization timed out")), 10000);
        navigator.serviceWorker.addEventListener("controllerchange", () => {
          window.clearTimeout(timeout);
          resolve();
        }, { once: true });
        if (navigator.serviceWorker.controller) { window.clearTimeout(timeout); resolve(); }
      });
    }
  })();
  return installation;
}
