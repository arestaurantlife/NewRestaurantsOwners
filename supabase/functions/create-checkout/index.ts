import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@14.21.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
import { consentMetadata, recordConsent } from "../_shared/audit.ts";
import { checkoutTerms, parsePlanRequest, resolvePriceId } from "../_shared/prices.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const logStep = (step: string, details?: Record<string, unknown>) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[CREATE-CHECKOUT] ${step}${detailsStr}`);
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    logStep("Function started");

    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    if (!stripeKey) throw new Error("STRIPE_SECRET_KEY is not set");

    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? ""
    );

    const authHeader = req.headers.get("Authorization");
    const token = authHeader?.startsWith("Bearer ") ? authHeader.slice("Bearer ".length).trim() : "";
    if (!token) {
      logStep("ERROR", { message: "No valid authorization token provided" });
      return new Response(JSON.stringify({ error: "Please sign in to continue." }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 401,
      });
    }

    const { data: userData, error: userError } = await supabaseClient.auth.getUser(token);
    const user = userData.user;
    if (userError || !user) {
      logStep("ERROR", { message: userError ? `Authentication error: ${userError.message}` : "User not authenticated" });
      return new Response(JSON.stringify({ error: "Please sign in to continue." }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 401,
      });
    }
    if (!user.email) throw new Error("User not authenticated or email not available");
    logStep("User authenticated", { userId: user.id });

    const body = await req.json().catch(() => null);
    if (body?.acceptedTerms !== true) {
      return new Response(JSON.stringify({ error: "You must agree to the Terms of Service and Refund Policy." }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 400,
      });
    }
    // Only Starter/Professional, monthly/annual; the price itself is chosen on the server.
    const requested = parsePlanRequest(body);
    if (!requested) {
      logStep("Invalid plan rejected");
      return new Response(JSON.stringify({ error: "Invalid plan" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 400,
      });
    }
    const { plan, interval } = requested;
    const priceId = await resolvePriceId(requested);
    logStep("Plan validated", { plan, interval });

    const stripe = new Stripe(stripeKey, { apiVersion: "2023-10-16" });
    
    const customers = await stripe.customers.list({ email: user.email, limit: 1 });
    let customerId: string | undefined;
    
    let hasEverSubscribed = false;

    if (customers.data.length > 0) {
      customerId = customers.data[0].id;
      logStep("Existing customer found", { customerId });

      const allSubs = await stripe.subscriptions.list({
        customer: customerId,
        status: "all",
        limit: 100,
      });
      hasEverSubscribed = allSubs.data.length > 0;

      if (allSubs.data.some((s) => s.status === "active" || s.status === "trialing")) {
        throw new Error("You already have an active subscription. Please manage it from your dashboard.");
      }
    }

    const { trialDays, allowPromotionCodes } = checkoutTerms(plan, interval, hasEverSubscribed);
    logStep("Trial eligibility", { trialDays, hasEverSubscribed });

    const ALLOWED_ORIGINS = new Set([
      "https://newrestaurantsowners.com",
      "https://www.newrestaurantsowners.com",
      "https://newrestaurantsowners.lovable.app",
      "http://localhost:5173",
      "http://localhost:8080",
    ]);
    const requestOrigin = req.headers.get("origin") ?? "";
    const origin = ALLOWED_ORIGINS.has(requestOrigin)
      ? requestOrigin
      : "https://newrestaurantsowners.com";
    
    const acceptedAt = new Date().toISOString();
    const meta = { ...consentMetadata(acceptedAt), plan, interval, user_id: user.id };
    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      customer_email: customerId ? undefined : user.email,
      // Automatic tax needs the billing address saved on a reused customer.
      ...(customerId ? { customer_update: { address: "auto" } } : {}),
      line_items: [{ price: priceId, quantity: 1 }],
      mode: "subscription",
      ui_mode: "hosted",
      billing_address_collection: "required",
      phone_number_collection: { enabled: false },
      automatic_tax: { enabled: true },
      integration_identifier: "hosted_web_0001",
      origin_context: "web",
      success_url: `${origin}/dashboard?checkout=success`,
      cancel_url: `${origin}/?checkout=cancelled`,
      // Promotion codes (Exclusive Code) apply to monthly plans only; annual takes no discount.
      ...(allowPromotionCodes ? { allow_promotion_codes: true } : {}),
      metadata: meta,
      subscription_data: { metadata: meta, ...(trialDays > 0 ? { trial_period_days: trialDays } : {}) },
      payment_method_collection: "always",
    } as Stripe.Checkout.SessionCreateParams);

    logStep("Checkout session created", { sessionId: session.id });

    const serviceClient = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "", { auth: { persistSession: false } });
    await recordConsent(serviceClient, req, {
      user_id: user.id, email: user.email, product: `plan:${plan}:${interval}`, stripe_session_id: session.id, accepted_at: acceptedAt,
    });

    return new Response(JSON.stringify({ url: session.url }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logStep("ERROR", { message: errorMessage });
    const isUserError = errorMessage.includes("already have an active subscription");
    return new Response(JSON.stringify({ error: isUserError ? errorMessage : "An internal error occurred. Please try again." }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: isUserError ? 400 : 500,
    });
  }
});
