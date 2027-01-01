ALTER TABLE public.feature_pdfs
  ADD COLUMN access_level text NOT NULL DEFAULT 'starter';

ALTER TABLE public.feature_pdfs
  ADD CONSTRAINT feature_pdfs_access_level_check
  CHECK (access_level IN ('starter', 'professional'));

UPDATE public.feature_pdfs
SET access_level = 'starter'
WHERE access_level IS DISTINCT FROM 'starter';

CREATE TABLE public.plan_access_sections (
  section_key text PRIMARY KEY,
  label text NOT NULL,
  default_level text NOT NULL DEFAULT 'starter' CHECK (default_level IN ('starter', 'professional')),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.plan_access_sections TO authenticated;
GRANT ALL ON public.plan_access_sections TO service_role;

ALTER TABLE public.plan_access_sections ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view plan access sections"
ON public.plan_access_sections
FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Admins can insert plan access sections"
ON public.plan_access_sections
FOR INSERT
TO authenticated
WITH CHECK ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));

CREATE POLICY "Admins can update plan access sections"
ON public.plan_access_sections
FOR UPDATE
TO authenticated
USING ((select public.has_role((select auth.uid()), 'admin'::public.app_role)))
WITH CHECK ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));

CREATE POLICY "Admins can delete plan access sections"
ON public.plan_access_sections
FOR DELETE
TO authenticated
USING ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));

INSERT INTO public.plan_access_sections (section_key, label, default_level) VALUES
  ('financial-operations', 'Financial Operations', 'starter'),
  ('labor-cost-management', 'Labor Cost Management', 'starter'),
  ('food-cost-control', 'Food Cost & Bar Cost Control', 'starter'),
  ('employee-training', 'Employee Training', 'starter'),
  ('essential-forms', 'Essential Forms', 'starter'),
  ('learning-library', 'Learning Library', 'starter'),
  ('ebook-library', 'eBook Library', 'starter'),
  ('training-codes', 'Staff Training Codes', 'professional')
ON CONFLICT (section_key) DO NOTHING;

CREATE TABLE public.plan_access_changes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id uuid NOT NULL,
  item_type text NOT NULL,
  item_id text NOT NULL,
  item_label text,
  old_level text NOT NULL,
  new_level text NOT NULL,
  changed_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT ON public.plan_access_changes TO authenticated;
GRANT ALL ON public.plan_access_changes TO service_role;

ALTER TABLE public.plan_access_changes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view plan access changes"
ON public.plan_access_changes
FOR SELECT
TO authenticated
USING ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));

CREATE POLICY "Admins can insert plan access changes"
ON public.plan_access_changes
FOR INSERT
TO authenticated
WITH CHECK ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));