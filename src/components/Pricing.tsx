import { functionErrorMessage } from "@/lib/functionError";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Check, Sparkles, Loader2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import * as RadioGroup from "@radix-ui/react-radio-group";
import { PLAN_PRICES, annualMonthlyEquivalent, type BillingInterval, type PlanKey } from "@/lib/stripe";
import { merge } from "@/pagebuilder/types";
import PrivacyNotice from "@/components/PrivacyNotice";
import TermsConsent from "@/components/TermsConsent";

// Card position selects the plan. Enterprise is shown but not sold.
type TierKey = PlanKey | "enterprise";
const tierKeys: TierKey[] = ["starter", "professional", "enterprise"];

export const pricingDefaults = {
  eyebrow: "Simple Pricing",
  titleLead: "Invest in Your",
  titleAccent: "Restaurant's Success",
  subtitle:
    "Starter includes a 7-day free trial. Credit card required. You won't be charged until day 8; cancel anytime before then.",
  guarantee: "\n",
  plans: [
    {
      name: "Starter",
      description: "Perfect for new restaurant owners just getting started",
      price: "47",
      period: "month",
      features:
        "Financial Operations Guide\nBasic Cost Calculators\n16+ Essential Forms\nEmail Support\nMonthly Webinars",
      popular: "no",
    },
    {
      name: "Professional",
      description: "Everything you need to run a profitable restaurant",
      price: "97",
      period: "month",
      features:
        "Everything in Starter\nComplete Training Library\nLabor & Food Cost Systems\n50+ Operational Forms\nPrivate Community Access\nWeekly Live Q&A Sessions\nPriority Email Support",
      popular: "yes",
    },
    {
      name: "Enterprise",
      description: "For multi-location owners and serious operators",
      price: "197",
      period: "month",
      features:
        "Everything in Professional\n1-on-1 Monthly Consulting\nCustom Form Templates\nMulti-Location Tools\nTeam Access (5 users)\nDedicated Account Manager\nCustom Training Modules",
      popular: "no",
    },
  ],
};

const Pricing = ({ content }: { content?: Record<string, unknown> }) => {
  const c = merge(pricingDefaults, content);
  const { user, session, subscription } = useAuth();
  const navigate = useNavigate();
  const [loadingPlan, setLoadingPlan] = useState<TierKey | null>(null);
  const [interval, setBillingInterval] = useState<BillingInterval>("monthly");
  const annual = interval === "annual";
  const [agreed, setAgreed] = useState<Partial<Record<TierKey, boolean>>>({});

  const handleSubscribe = async (tierKey: PlanKey) => {
    if (!agreed[tierKey]) return;
    if (!user || !session) {
      navigate("/auth");
      return;
    }
    setLoadingPlan(tierKey);
    try {
      // Existing members change plans in Stripe's billing page, never a second checkout.
      if (subscription.subscribed) {
        const { data: portal, error: portalError } = await supabase.functions.invoke("customer-portal", {
          headers: { Authorization: `Bearer ${session.access_token}` },
        });
        if (portalError || !portal?.url) throw new Error("Couldn't open billing to change your plan. Please try again.");
        toast.info("You already have a plan — change it on the billing page that just opened.");
        const w = window.open(portal.url, "_blank");
        if (!w || w.closed) window.location.href = portal.url;
        return;
      }
      const { data, error } = await supabase.functions.invoke("create-checkout", {
        body: { plan: tierKey, interval, acceptedTerms: true },
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (error) {
        throw new Error(await functionErrorMessage(error, "Failed to start checkout"));
      }
      if (data?.url) {
        const newWindow = window.open(data.url, "_blank");
        if (!newWindow || newWindow.closed || typeof newWindow.closed === "undefined") {
          window.location.href = data.url;
        }
      } else {
        throw new Error("No checkout URL received");
      }
    } catch (err) {
      console.error("Checkout error:", err);
      toast.error(err instanceof Error ? err.message : "Failed to start checkout");
    } finally {
      setLoadingPlan(null);
    }
  };

  const isCurrentPlan = (tierKey: TierKey) =>
    subscription.subscribed && subscription.tier === tierKey;

  return <section id="pricing" className="py-20 md:py-32 bg-background">
      <div className="container mx-auto px-4">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-16">
          <span className="inline-block px-4 py-2 rounded-full bg-gold/10 text-gold font-medium text-sm mb-4">
            {c.eyebrow}
          </span>
          <h2 className="font-display text-3xl md:text-4xl lg:text-5xl font-bold text-foreground mb-6">
            {c.titleLead} <span className="text-primary">{c.titleAccent}</span>
          </h2>
          <p className="text-lg text-muted-foreground">{c.subtitle}</p>
        </div>

        {/* Billing interval */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mb-12">
          <RadioGroup.Root
            orientation="horizontal"
            value={interval}
            onValueChange={(v) => { if (v) setBillingInterval(v as BillingInterval); }}
            aria-label="Billing interval"
            className="inline-flex rounded-full border border-primary/15 bg-card p-1 shadow-soft"
          >
            {(["monthly", "annual"] as const).map((value) => (
              <RadioGroup.Item
                key={value}
                value={value}
                className="min-w-[7rem] rounded-full px-5 py-2.5 text-sm font-semibold text-muted-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2 focus-visible:ring-offset-background data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground"
              >
                {value === "monthly" ? "Monthly" : "Annual"}
              </RadioGroup.Item>
            ))}
          </RadioGroup.Root>
          <span className="inline-flex items-center rounded-full bg-gold/15 px-3 py-1 text-xs font-semibold text-gold">
            Save ~17% · 2 months free
          </span>
        </div>

        {/* Pricing Cards */}
        <div className="grid md:grid-cols-3 gap-8 max-w-6xl mx-auto items-stretch">
          {c.plans.map((plan, index) => {
          const key = tierKeys[index] ?? tierKeys[0];
          const popular = String(plan.popular).toLowerCase() === "yes" || String(plan.popular) === "true";
          const features = String(plan.features ?? "").split("\n").map(f => f.trim()).filter(Boolean);
          const isCurrent = isCurrentPlan(key);
          const isLoading = loadingPlan === key;
          return <div key={`${plan.name}-${index}`} className={`relative rounded-2xl p-8 transition-all duration-300 hover:-translate-y-2 flex flex-col overflow-hidden ${popular ? "pt-16 bg-gradient-hero text-primary-foreground shadow-wine ring-2 ring-gold md:scale-105" : "bg-card border border-primary/10 hover:border-primary/30 shadow-soft hover:shadow-wine"} ${isCurrent ? "ring-2 ring-gold" : ""}`}>
                {popular && <>
                    <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-gold to-transparent" />
                    <div className="absolute top-4 left-1/2 -translate-x-1/2 z-10 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 px-4 py-1.5 rounded-full bg-gold text-charcoal text-sm font-semibold shadow-gold">
                        <Sparkles className="w-4 h-4" />
                        Most Popular
                      </span>
                    </div>
                  </>}

                {isCurrent && <div className="absolute -top-4 right-4 z-10">
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-green-500 text-white text-xs font-semibold">
                      <Check className="w-3 h-3" />
                      Your Plan
                    </span>
                  </div>}

                <div className="mb-4">
                  <h3 className={`font-display text-2xl font-bold mb-2 tracking-tight ${popular ? "text-primary-foreground" : "text-foreground"}`}>
                    {plan.name}
                  </h3>
                  <span className="block h-0.5 w-8 mb-3 bg-gold" />
                  <p className={`text-sm ${popular ? "text-primary-foreground/80" : "text-muted-foreground"}`}>
                    {plan.description}
                  </p>
                </div>

                {key === "enterprise" ? <div className="mb-6">
                    <span className="inline-flex items-center rounded-full border border-gold/40 bg-gold/10 px-4 py-1.5 text-sm font-semibold uppercase tracking-widest text-gold">
                      Coming soon
                    </span>
                  </div> : <div className="mb-6">
                    <span className={`text-5xl font-display font-bold ${popular ? "text-primary-foreground" : "text-foreground"}`}>
                      ${annual ? annualMonthlyEquivalent(key) : plan.price}
                    </span>
                    <span className={`text-lg ${popular ? "text-primary-foreground/80" : "text-muted-foreground"}`}>
                      /{annual ? "month" : plan.period}
                    </span>
                    {annual && <p className={`mt-1 text-sm ${popular ? "text-primary-foreground/80" : "text-muted-foreground"}`}>
                        billed ${PLAN_PRICES[key].annual}/year
                      </p>}
                  </div>}

                <ul className="space-y-3 mb-8 flex-1">
                  {features.map(feature => <li key={feature} className="flex items-start gap-3">
                      <Check className="w-5 h-5 mt-0.5 text-gold flex-shrink-0" />
                      <span className={`text-sm ${popular ? "text-primary-foreground/90" : "text-foreground"}`}>
                        {feature}
                      </span>
                    </li>)}
                  {key === "starter" && <li className="flex items-start gap-3">
                      <Check className="w-5 h-5 mt-0.5 text-gold flex-shrink-0" />
                      <span className="text-sm text-foreground">2 Ebooks from the library</span>
                    </li>}
                  {key === "professional" && <li className="flex items-start gap-3">
                      <Check className="w-5 h-5 mt-0.5 text-gold flex-shrink-0" />
                      <span className={`text-sm ${popular ? "text-primary-foreground/90" : "text-foreground"}`}>Access to the entire library</span>
                    </li>}
                </ul>

                {key === "enterprise" ? <Button size="lg" className="w-full mt-auto" onClick={() => navigate("/contact")}>
                    Inquire About Enterprise
                  </Button> : <>
                {!isCurrent && <TermsConsent checked={!!agreed[key]} onChange={(v) => setAgreed((a) => ({ ...a, [key]: v }))} checkboxClassName={popular ? "border-primary-foreground bg-primary-foreground data-[state=checked]:bg-primary-foreground data-[state=checked]:text-primary" : undefined} className={`mt-auto mb-3 ${popular ? "text-primary-foreground/90" : "text-foreground"}`} />}
                <Button variant={popular ? "hero" : "default"} size="lg" className={`w-full ${isCurrent ? "mt-auto" : ""}`} onClick={() => handleSubscribe(key)} disabled={isLoading || isCurrent || !agreed[key]}>
                  {isLoading ? <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Processing...
                    </> : isCurrent ? "Current Plan" : key === "starter" ? "Start 7-Day Free Trial" : "Subscribe"}
                </Button>
                <PrivacyNotice purchasing className={`mt-2 ${popular ? "text-primary-foreground/70" : ""}`} />
                {key === "starter" && <p className={`text-xs text-center mt-2 ${popular ? "text-primary-foreground/70" : "text-muted-foreground"}`}>
                    {annual ? "Card required. Billed $470/year after 7 days unless cancelled." : "Card required. Billed $47/month after 7 days unless cancelled."}
                  </p>}
                </>}
              </div>;
        })}
        </div>

        {/* Money-back guarantee */}
        <p className="text-center text-muted-foreground mt-10">{c.guarantee}</p>
      </div>
    </section>;
};
export default Pricing;
