import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { CheckCircle2, Loader2, Mail } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

type State = "idle" | "sending" | "sent" | "invalid" | "failed";

export default function ConfirmCode() {
  const [params] = useSearchParams();
  const token = params.get("token") || "";
  const [state, setState] = useState<State>(token ? "idle" : "invalid");

  // Confirming needs a click, so mail scanners that open links cannot trigger it.
  const confirm = async () => {
    setState("sending");
    try {
      const { data, error } = await supabase.functions.invoke("submit-waitlist", { body: { confirmToken: token } });
      if (!error && data?.ok) return setState("sent");
      setState((error as { context?: { status?: number } } | null)?.context?.status === 400 ? "invalid" : "failed");
    } catch { setState("failed"); }
  };

  return (
    <div className="min-h-screen bg-background">
      <Helmet>
        <title>Confirm your email | NewRestaurantsOwners.com</title>
        <meta name="robots" content="noindex" />
      </Helmet>
      <Header />
      <main className="mx-auto w-full max-w-xl px-4 pt-32 pb-24 text-center">
        {state === "sent" ? <div role="status" className="space-y-4">
          <CheckCircle2 className="mx-auto h-12 w-12 text-primary" aria-hidden="true" />
          <h1 className="font-display text-4xl font-bold text-primary">Your code is on its way.</h1>
          <p className="leading-relaxed text-muted-foreground">We emailed your Exclusive Code. It gives you 30% off your first month of the Starter or Professional monthly plan.</p>
          <Button asChild><Link to="/#pricing">Choose your plan</Link></Button>
        </div> : state === "invalid" ? <div role="alert" className="space-y-4">
          <h1 className="font-display text-4xl font-bold text-primary">This link is no longer valid.</h1>
          <p className="leading-relaxed text-muted-foreground">The confirmation link is incomplete or has expired. Submit the offer form again with the same email address to get a new confirmation email. No account is needed. We send at most one per hour.</p>
          <Button asChild variant="outline"><Link to="/#waitlist">Back to the offer</Link></Button>
        </div> : <div className="space-y-4">
          <Mail className="mx-auto h-12 w-12 text-primary" aria-hidden="true" />
          <h1 className="font-display text-4xl font-bold text-primary">Confirm your email address</h1>
          <p className="leading-relaxed text-muted-foreground">Confirm that this address is yours and we will email your Exclusive Code right away.</p>
          {state === "failed" && <p role="alert" className="text-sm text-destructive">We couldn’t send your code just now. Please try again in a moment.</p>}
          <Button onClick={confirm} disabled={state === "sending"} className="gap-2">
            {state === "sending" && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {state === "sending" ? "Sending…" : "Confirm and send my code"}
          </Button>
        </div>}
      </main>
      <Footer />
    </div>
  );
}
