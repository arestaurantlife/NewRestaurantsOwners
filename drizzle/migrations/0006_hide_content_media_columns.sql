REVOKE SELECT ON public.content_items FROM anon, authenticated;
GRANT SELECT (id, slug, kind, parent_id, title, description, thumbnail, duration, access, min_tier, published, sort_order, created_at, updated_at) ON public.content_items TO anon, authenticated;
GRANT ALL ON public.content_items TO service_role;

CREATE OR REPLACE FUNCTION public.admin_list_content_items()
RETURNS SETOF public.content_items
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'not authorized' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY SELECT * FROM public.content_items ORDER BY sort_order, created_at;
END $$;
REVOKE EXECUTE ON FUNCTION public.admin_list_content_items() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_content_items() TO authenticated, service_role;