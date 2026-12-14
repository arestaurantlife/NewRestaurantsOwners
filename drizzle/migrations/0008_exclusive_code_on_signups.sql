ALTER TABLE public.waitlist_submissions
  ADD COLUMN promo_code text,
  ADD COLUMN stripe_promotion_code_id text,
  ADD COLUMN promo_code_sent_at timestamptz;
CREATE UNIQUE INDEX waitlist_submissions_promo_code_key ON public.waitlist_submissions (promo_code) WHERE promo_code IS NOT NULL;