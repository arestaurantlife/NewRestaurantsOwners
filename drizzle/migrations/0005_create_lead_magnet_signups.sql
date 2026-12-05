CREATE TABLE public.lead_magnet_signups (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 first_name text NOT NULL,
 email text NOT NULL UNIQUE,
 source text NOT NULL DEFAULT 'break-even-checklist',
 created_at timestamptz NOT NULL DEFAULT now(),
 marketing_consent boolean NOT NULL DEFAULT false,
 consent_text text
);
GRANT INSERT ON public.lead_magnet_signups TO anon, authenticated;
GRANT SELECT ON public.lead_magnet_signups TO authenticated;
GRANT ALL ON public.lead_magnet_signups TO service_role;
ALTER TABLE public.lead_magnet_signups ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Visitors can submit checklist requests" ON public.lead_magnet_signups FOR INSERT TO anon, authenticated WITH CHECK (source = 'break-even-checklist');
CREATE POLICY "Admins can read checklist requests" ON public.lead_magnet_signups FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));
CREATE FUNCTION public.validate_checklist_signup() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
 NEW.first_name := btrim(NEW.first_name);
 NEW.email := lower(btrim(NEW.email));
 NEW.created_at := now();
 IF length(NEW.first_name) NOT BETWEEN 1 AND 100 OR length(NEW.email) > 255 OR NEW.email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' OR NEW.source <> 'break-even-checklist' THEN
 RAISE EXCEPTION 'Invalid checklist signup' USING ERRCODE = '22023';
 END IF;
 NEW.consent_text := CASE WHEN NEW.marketing_consent THEN 'Email me when NewRestaurantsOwners.com membership opens December 15. I can unsubscribe anytime.' ELSE NULL END;
 RETURN NEW;
END;
$$;
CREATE TRIGGER validate_checklist_signup BEFORE INSERT ON public.lead_magnet_signups FOR EACH ROW EXECUTE FUNCTION public.validate_checklist_signup();