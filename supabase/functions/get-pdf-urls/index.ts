import Stripe from "https://esm.sh/stripe@14.21.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
import { deliveryLink, featureEligible, pdfEligible, pdfRequiredTier, type Subscription } from "../_shared/media-policy.ts";
import { productTiers } from "../_shared/prices.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { persistSession: false } },
    );
    const token = (req.headers.get("Authorization") ?? "").replace("Bearer ", "");
    if (!token) return json({ allowed: false, reason: "signin" });
    const { data: u } = await admin.auth.getUser(token);
    const user = u?.user;
    if (!user?.email) return json({ allowed: false, reason: "signin" });

    const { featureSlug } = await req.json().catch(() => ({}));
    if (typeof featureSlug !== "string" || !featureSlug || featureSlug.length > 100) {
      return json({ error: "Invalid request" }, 400);
    }

    const { data: roleRow } = await admin
      .from("user_roles").select("role").eq("user_id", user.id).eq("role", "admin").maybeSingle();
    const isAdmin = !!roleRow;
    let subs: Subscription[] = [];

    if (!isAdmin) {
      const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY")!, { apiVersion: "2023-10-16" });
      const customers = await stripe.customers.list({ email: user.email, limit: 1 });
      if (customers.data.length) {
        subs = (await stripe.subscriptions.list({ customer: customers.data[0].id, status: "all", limit: 100 })).data;
      }
      if (!featureEligible(subs)) return json({ allowed: false, reason: "subscribe" });
    }
    const tiers: Record<string, string> = isAdmin ? {} : await productTiers();

    const { data: rows } = await admin
      .from("feature_pdfs").select("id, feature_slug, title, description, storage_path, access_level, sort_order, tags, created_at").eq("feature_slug", featureSlug)
      .order("sort_order", { ascending: true }).order("created_at", { ascending: true });
    const urls: Record<string, string> = {};
    const responseRows = (rows ?? []).map((r) => {
      const required_plan = pdfRequiredTier(r.access_level);
      const unlocked = isAdmin || pdfEligible(subs, r.access_level, tiers);
      if (unlocked) urls[r.id] = deliveryLink("pdf", "id", r.id);
      return { ...r, locked: !unlocked, required_plan };
    });
    return json({ allowed: true, urls, rows: responseRows });
  } catch (e) {
    console.error("[GET-PDF-URLS]", e);
    return json({ error: "Could not load documents" }, 500);
  }
});
