// Admin-only: first paid charge date (from Stripe) plus every logged access for a user email.
import Stripe from "https://esm.sh/stripe@14.21.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
import { normalizeAdminEmail } from "../_shared/email-validation.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
    const token = (req.headers.get("Authorization") ?? "").replace("Bearer ", "");
    const { data: u } = await admin.auth.getUser(token);
    if (!u?.user) return json({ error: "Please sign in" }, 401);
    const { data: roleRow } = await admin.from("user_roles").select("role").eq("user_id", u.user.id).eq("role", "admin").maybeSingle();
    if (!roleRow) return json({ error: "Admins only" }, 403);

    const { email } = await req.json().catch(() => ({}));
    const target = normalizeAdminEmail(email);
    if (!target) return json({ error: "Enter a valid email" }, 400);

    // Payments are looked up only for registered accounts. Escape LIKE wildcards so the match is exact.
    const { data: profile, error: profileErr } = await admin.from("profiles").select("user_id, email")
      .ilike("email", target.replace(/[\\%_]/g, "\\$&")).maybeSingle();
    if (profileErr) throw profileErr;
    if (!profile) return json({ found: false, email: target, first_paid_at: null, logs: [] });

    const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY")!, { apiVersion: "2023-10-16" });
    const customers = await stripe.customers.list({ email: target, limit: 10 });
    let firstPaidAt: number | null = null;
    for (const c of customers.data) {
      const charges = await stripe.charges.list({ customer: c.id, limit: 100 });
      for (const ch of charges.data) {
        if (ch.paid && ch.status === "succeeded" && ch.amount > 0) {
          if (firstPaidAt === null || ch.created < firstPaidAt) firstPaidAt = ch.created;
        }
      }
    }

    let logs: unknown[] = [];
    if (profile.user_id) {
      const { data } = await admin.from("content_access_log")
        .select("content_id, content_title, content_type, action, accessed_at")
        .eq("user_id", profile.user_id).order("accessed_at", { ascending: true }).limit(1000);
      logs = data ?? [];
    }
    return json({
      found: true,
      email: target,
      first_paid_at: firstPaidAt ? new Date(firstPaidAt * 1000).toISOString() : null,
      logs,
    });
  } catch (e) {
    console.error("[ADMIN-REFUND-CHECK]", e);
    return json({ error: "Lookup failed" }, 500);
  }
});
