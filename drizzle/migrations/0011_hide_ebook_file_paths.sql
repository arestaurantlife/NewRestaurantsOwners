CREATE OR REPLACE FUNCTION public.ebooks_hide_file_path()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.storage_path IS NULL THEN
    DELETE FROM public.ebook_files WHERE ebook_id = NEW.id;
  ELSIF NEW.storage_path <> 'uploaded' THEN
    INSERT INTO public.ebook_files (ebook_id, storage_path) VALUES (NEW.id, NEW.storage_path)
    ON CONFLICT (ebook_id) DO UPDATE SET storage_path = EXCLUDED.storage_path;
    NEW.storage_path := 'uploaded';
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER ebooks_hide_file_path
BEFORE INSERT OR UPDATE OF storage_path ON public.ebooks
FOR EACH ROW EXECUTE FUNCTION public.ebooks_hide_file_path();

COMMENT ON COLUMN public.ebooks.storage_path IS 'Only NULL or ''uploaded''. The real file location lives in the admin-only ebook_files table.';

-- Re-saving moves every existing path into ebook_files and leaves the marker.
UPDATE public.ebooks SET storage_path = storage_path WHERE storage_path IS NOT NULL;
