import { supabase } from "@/integrations/supabase/client";

/** Native media requests stay same-origin; the worker supplies current auth in headers. */
export const mediaDeliveryUrl = (kind: string, key: string, value: string) =>
  `/__nro_media?${new URLSearchParams({ kind, [key]: value })}`;

/** Native download links can bypass workers; fetch first so permission is checked. */
export async function downloadMedia(url: string, filename = "document.pdf") {
  if (url.startsWith("/__nro_media") && !navigator.serviceWorker?.controller) {
    throw new Error("Secure file delivery is not available. Please reload the page.");
  }
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok || response.headers.get("Content-Type")?.includes("text/html")) {
    throw new Error("This file is no longer available to your account.");
  }
  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = response.headers.get("Content-Disposition")?.match(/filename="([^"]+)"/)?.[1] ?? filename;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60000);
}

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
    const registration = await navigator.serviceWorker.register("/nro-media-worker.js", { scope: "/", updateViaCache: "none" });
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise<void>((resolve, reject) => {
        // Startup must never be held for long: private media fails closed, the rest of the site still renders.
        const timeout = window.setTimeout(() => reject(new Error("Secure media initialization timed out")), 3000);
        navigator.serviceWorker.addEventListener("controllerchange", () => {
          window.clearTimeout(timeout);
          resolve();
        }, { once: true });
        if (navigator.serviceWorker.controller) { window.clearTimeout(timeout); resolve(); return; }
        // A forced reload leaves an already-active worker that never re-activates; ask it to take this page.
        registration.active?.postMessage({ type: "nro-media-claim" });
      });
    }
  })();
  return installation;
}
