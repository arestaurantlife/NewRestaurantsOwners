DROP POLICY "Authenticated users can view plan access sections" ON public.plan_access_sections;
CREATE POLICY "Admins can view plan access sections"
ON public.plan_access_sections FOR SELECT TO authenticated
USING ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));

CREATE OR REPLACE FUNCTION public.profiles_lock_email()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  SELECT coalesce(u.email, '') INTO NEW.email FROM auth.users u WHERE u.id = NEW.user_id;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.profiles_lock_email() FROM public, anon, authenticated;
CREATE TRIGGER profiles_lock_email
BEFORE INSERT OR UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.profiles_lock_email();

CREATE TABLE public.ebook_files (
  ebook_id uuid PRIMARY KEY REFERENCES public.ebooks(id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED,
  storage_path text NOT NULL
);
REVOKE ALL ON public.ebook_files FROM public, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ebook_files TO authenticated;
GRANT ALL ON public.ebook_files TO service_role;
ALTER TABLE public.ebook_files ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage ebook file locations"
ON public.ebook_files FOR ALL TO authenticated
USING ((select public.has_role((select auth.uid()), 'admin'::public.app_role)))
WITH CHECK ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));

INSERT INTO public.ebook_files (ebook_id, storage_path)
SELECT id, storage_path FROM public.ebooks WHERE storage_path IS NOT NULL;
