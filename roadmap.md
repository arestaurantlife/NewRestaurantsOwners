# Free break-even checklist
- [x] Verify protected file delivery, real PDFs/eBooks, publication withdrawal, and uninterrupted generated six-minute video/audio with seeking; owner lessons can be checked when supplied.
- [x] Patch production dependency advisories, confirm a clean dependency scan, and verify navigation, downloads, and connected-app manifest.
- [x] Add isolated public signup page and private lead storage with duplicate handling.
- [x] Add owner signup view and notifications; verify submission and privacy rules.
- [x] Connect supplied PDF and verify the download button delivers the 2-page checklist.

# Privacy Policy
- [x] Create public policy page with exact supplied content, table of contents and mobile tables.
- [x] Add privacy agreements to registration/email capture and purchase controls; ensure footer access across pages.
- [x] Verify public page, links and mobile layout; report changed files and pages.

# Terms of Service
- [x] Add the exact supplied Terms at public /terms using the Privacy page layout.
- [x] Update shared agreement links and the Privacy Section 2 cross-link; retain existing footer Terms link.
- [x] Verify public page, agreement links and mobile layout; list changed files.
# Refund protection
- [x] Required terms checkbox + server enforcement + consent records
- [x] Content access log + admin Refund check
- [x] Trial reminder email (waiting on Stripe webhook secret from owner)
- [x] One-click cancellation

# Visitor growth
- [ ] Review existing offer, traffic, search visibility, and visitor conversion paths
- [ ] Research the business, competitors, audience needs, and relevant outreach channels
- [ ] Save evidence-based research and a ranked marketing plan

# Launch waiting list
- [x] Add homepage signup link and accessible form for the December 15, 2026 launch.
- [x] Display the owner's offer: 30% off the Professional tier for the first month only; leave existing checkout and prices unchanged.
- [x] Store consented contacts privately and notify the owner; verify a real submission.
- [ ] Promotional campaign setup awaits a marketing service choice; offer confirmed as 30% off Professional for the first month.

# Prime cost calculator
- [x] Add a homepage calculator before pricing without changing saved content or subscription plans.
- [x] Include adjustable sales and cost percentages, target-gap estimates, and a pricing link.
- [x] Verify calculation rules and desktop/mobile interactions.
- [x] Add and verify the shared calculator on Financial Operations and Food Cost & Bar Cost Control, with a working homepage pricing link.

# Prelaunch claim corrections
- [x] Replace signup caption and the two specified FAQ answers verbatim.
- [x] Remove supplier ratings, unsupported counts and their editor fields; checked all saved supplier blocks, which contain no rating values or counts to clear.
- [x] Verify the homepage and signup screen without touching hero, pricing, checkout or scenarios.

# Selected security fixes
- [x] Protect existing Exclusive Code signups behind verified email ownership; regression tests pass and function deployed.
- [x] Earlier signups that never received a code get it once, at their own address, when their email is re-entered; the public response stays identical.
- [x] Remove contact-form private activity checks; insert-only delivery regression tests pass and function deployed.
- [x] Sanitize saved editor markup before direct browser insertion.
- [x] Bound admin refund email input before format validation.
- [x] Remove private signup-record lookups from public rate-limit decisions and verify duplicate behavior.
- [x] Remove the checklist's privileged duplicate lookup; test insert-only behavior and verify new and repeat submissions after deployment.

# Social media links
- [x] Icon spots at the bottom of every page and on the Contact page (hidden until a link is saved).
- [x] Icon row on the free checklist page after download (hidden until a link is saved).
- [x] Save the TikTok, Instagram and YouTube profile links (@newrestaurantsowners on each).

# Exclusive Code (30% off NRO)
- [x] Stripe discount "30% off NRO": 30% off the first month, Starter and Professional only.
- [x] Each signup gets a personal single-use code by email, locked to their email and to new subscribers.
- [ ] When payments switch from test to live, create the same discount in live mode (same ID) with the live Starter and Professional products.
- [ ] Owner decides whether the 4 people who signed up before codes existed should be emailed a code.

# Public launch and live payments
- [x] Connect the owner's activated live Stripe account securely; replacement key saved and validated through the secure form.
- [x] Confirm a Stripe key is saved and provide the secure replacement form; saved secret values cannot be displayed. No key was changed.
- [ ] Recreate Starter and Professional memberships at $47 and $97 per month; preserve Starter's 7-day trial and card-required disclosure, and review existing Enterprise mappings before switching accounts.
- [ ] Recreate "30% off NRO" for the first paid month of Starter and Professional, then update every plan mapping and access check together.
- [ ] Configure and verify the live Stripe webhook, billing portal, checkout and discount redemption without making a real charge.
- [ ] Publish the site and verify the public launch experience.

# Annual pricing
- [x] Monthly/Annual toggle on the homepage pricing section: Starter $47/month or $470/year, Professional $97/month or $970/year; Enterprise shown as "Coming soon" with no price or checkout.
- [x] Server price config (`_shared/prices.ts`): price IDs come from the secrets STRIPE_PRICE_STARTER_MONTHLY, STRIPE_PRICE_STARTER_ANNUAL, STRIPE_PRICE_PRO_MONTHLY and STRIPE_PRICE_PRO_ANNUAL, falling back to the Stripe lookup keys nro_starter_monthly, nro_starter_annual, nro_professional_monthly and nro_professional_annual; plan access is derived from those prices.
- [ ] Not deployed or published yet. Before deploying, the four prices must exist in the Stripe account the saved key belongs to (as secrets or lookup keys), or checkout fails and members' plans read as unknown.
- [x] Live STRIPE_SECRET_KEY saved through the secure form; account metadata identifies the owner's live business account.
- [x] The live NRO webhook endpoint for stripe-webhook exists in Stripe (owner confirmed).
- [x] STRIPE_WEBHOOK_SECRET is saved in this project (owner entered it; not yet verified against a live Stripe event).
- [ ] Live Stripe returned no billing portal configurations; portal setup, including monthly/annual switching, remains pending.
- [ ] STARTER_ANNUAL_TRIAL_DAYS is 7 pending final confirmation.
- [ ] Checkout now uses automatic tax with a required billing address, which needs Stripe Tax set up in the Stripe account; the Exclusive Code coupon is now `nro_first_month_30` and must exist there (monthly plans only).

# Stripe billing refresh
- [x] Redeployed create-checkout, customer-portal, ebook-checkout, check-subscription and stripe-webhook to pick up the saved key; deployment succeeded without test purchases or frontend publication.
