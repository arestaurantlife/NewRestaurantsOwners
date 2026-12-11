import { useState, type FormEvent } from "react";
import { Helmet } from "react-helmet-async";
import { Check, Download, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import PrivacyNotice from "@/components/PrivacyNotice";
import SocialLinks, { activeSocialLinks } from "@/components/SocialLinks";
import { supabase } from "@/integrations/supabase/client";
import { checklistSchema } from "@/lib/checklist";
import { functionErrorMessage } from "@/lib/functionError";
import logo from "@/assets/nro-hero-logo.png.asset.json";
import checklistPdf from "@/assets/NRO-Break-Even-Checklist.pdf.asset.json";

export default function FreeChecklist() {
  const [firstName, setFirstName] = useState("");
  const [email, setEmail] = useState("");
  const [marketingConsent, setMarketingConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError("");
    const parsed = checklistSchema.safeParse({ firstName, email, marketingConsent });
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? "Please check your details."); return; }
    setBusy(true);
    try {
      const { data, error: submitError } = await supabase.functions.invoke("submit-checklist", { body: parsed.data });
      if (submitError) throw submitError;
      if (!data?.ok) throw new Error("Signup was not saved.");
      setDone(true);
    } catch (err) {
      setError(await functionErrorMessage(err, "Could not save your request. Please try again."));
    } finally { setBusy(false); }
  }

  return (
    <div className="checklist-page min-h-screen bg-background text-foreground">
      <Helmet>
        <title>Free Break-Even Checklist | New Restaurants Owners</title>
        <meta name="description" content="Find the sales number your restaurant has to hit to stop losing money. Free printable checklist for new restaurant owners." />
        <meta property="og:title" content="Free Break-Even Checklist | New Restaurants Owners" />
        <meta property="og:description" content="Find the sales number your restaurant has to hit to stop losing money. Free printable checklist for new restaurant owners." />
        <meta property="og:type" content="website" />
        <meta name="twitter:card" content="summary_large_image" />
        <link rel="canonical" href="https://newrestaurantsowners.com/free-checklist" />
      </Helmet>
      <main className="mx-auto max-w-xl px-5 pt-6 pb-8 sm:px-8 sm:pt-12">
        <a href="/" className="mb-6 flex items-center gap-3 text-gold text-xs font-semibold uppercase">
          <img src={logo.url} alt="NRO" className="h-10 w-10 shrink-0" />
          New Restaurants Owners
        </a>
        <h1 className="font-display text-4xl sm:text-5xl leading-tight font-bold text-primary mb-4">The Break-Even Checklist</h1>
        <p className="text-base leading-relaxed mb-5">Packed every night and still short on cash? Find the sales number your restaurant has to hit just to stop losing money.</p>
        <ul className="space-y-3 mb-6 text-sm leading-relaxed">
          {[
            "List your fixed costs and find your true variable cost percentage",
            "Run the break-even math down to daily sales and covers per day",
            'A "below break-even? check these first" list for prime cost, menu mix, waste and labor',
          ].map(text => <li key={text} className="flex gap-3"><Check aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-gold" /><span>{text}</span></li>)}
        </ul>
        {done ? (
          <section aria-live="polite" className="border-t border-gold/40 pt-6">
            <h2 className="font-display text-2xl text-primary font-semibold mb-4">You're in. Your checklist is ready.</h2>
            <Button asChild size="lg" className="h-auto min-h-14 w-full whitespace-normal px-4 py-3">
              <a href={checklistPdf.url} download={checklistPdf.original_filename}><Download />Download the checklist (PDF)</a>
            </Button>
            <p className="mt-4 text-sm leading-relaxed">NewRestaurantsOwners.com membership opens December 15.{marketingConsent ? " We'll email you when doors open." : ""}</p>
            {activeSocialLinks().length > 0 && (
              <div className="mt-6 flex items-center gap-3">
                <p className="text-sm font-semibold">Follow us</p>
                <SocialLinks linkClassName="flex h-11 w-11 items-center justify-center rounded-full border border-gold/50 text-primary hover:bg-primary hover:text-primary-foreground transition-colors" iconClassName="w-4 h-4" />
              </div>
            )}
          </section>
        ) : (
          <form onSubmit={submit} className="space-y-4" noValidate>
            <div className="space-y-1.5"><Label htmlFor="checklist-name">First name</Label><Input id="checklist-name" name="given-name" autoComplete="given-name" required maxLength={100} value={firstName} onChange={e => setFirstName(e.target.value)} className="h-12 bg-card text-base" /></div>
            <div className="space-y-1.5"><Label htmlFor="checklist-email">Email</Label><Input id="checklist-email" name="email" type="email" autoComplete="email" required maxLength={255} value={email} onChange={e => setEmail(e.target.value)} className="h-12 bg-card text-base" aria-describedby={error ? "checklist-error" : undefined} /></div>
            <label className="flex items-start gap-3 text-xs leading-relaxed cursor-pointer py-1">
              <Checkbox className="mt-0.5 shrink-0" checked={marketingConsent} onCheckedChange={value => setMarketingConsent(value === true)} />
              <span>Email me when NewRestaurantsOwners.com membership opens December 15. I can unsubscribe anytime.</span>
            </label>
            {error && <p id="checklist-error" role="alert" className="text-sm text-destructive">{error}</p>}
            <Button type="submit" disabled={busy} size="lg" className="w-full min-h-14 h-auto whitespace-normal px-4 py-3">{busy ? <Loader2 className="animate-spin" /> : <Download />} {busy ? "Getting your checklist…" : "Send me the free checklist"}</Button>
            <PrivacyNotice />
            <p className="text-center text-xs text-muted-foreground">Free. No spam. Unsubscribe anytime.</p>
          </form>
        )}
        <footer className="mt-8 border-t border-gold/30 pt-5 text-xs leading-relaxed text-muted-foreground">From NewRestaurantsOwners.com. Built by Walter Mosca, Founder of NRO.com, drawing on 36+ years in restaurant and hotel food and beverage operations.</footer>
      </main>
    </div>
  );
}