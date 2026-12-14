import { useEffect, useState, useCallback, useMemo } from "react";
import { Loader2, Search, X, BookOpen, Star, Lock } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import PdfResourceCard from "./PdfResourceCard";
import PdfViewerDialog from "./PdfViewerDialog";
import FeaturePdfManager from "./FeaturePdfManager";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export interface FeaturePdfRow {
  id: string;
  feature_slug: string;
  title: string;
  description: string | null;
  storage_path: string;
  sort_order: number;
  tags: string[];
}

interface Props {
  featureSlug: string;
  /** Tags to surface as prominent quick-open links above the library. */
  quickLinkTags?: string[];
}

const BUCKET = "feature-pdfs";

const FeaturePdfLibrary = ({ featureSlug, quickLinkTags }: Props) => {
  const { isAdmin } = useIsAdmin();
  const [allRows, setRows] = useState<FeaturePdfRow[]>([]);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [locked, setLocked] = useState<null | "signin" | "subscribe">(null);
  // Members only see resources that have a file; admins also see the ones without.
  const rows = useMemo(
    () => (isAdmin ? allRows : allRows.filter((r) => urls[r.id])),
    [allRows, urls, isAdmin],
  );
  const logAccess = useCallback((id: string, action: "view" | "download") => {
    supabase.functions.invoke("log-pdf-access", { body: { id, action } }).catch(() => {});
  }, []);

  const availableTags = useMemo(() => {
    const counts = new Map<string, number>();
    rows.forEach((r) => (r.tags ?? []).forEach((t) => counts.set(t, (counts.get(t) ?? 0) + 1)));
    return Array.from(counts.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([tag, count]) => ({ tag, count }));
  }, [rows]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rows.filter((r) => {
      const matchesQuery =
        !q ||
        r.title.toLowerCase().includes(q) ||
        (r.description ?? "").toLowerCase().includes(q);
      const matchesTags =
        selectedTags.length === 0 ||
        selectedTags.every((t) => (r.tags ?? []).includes(t));
      return matchesQuery && matchesTags;
    });
  }, [rows, searchQuery, selectedTags]);

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const clearFilters = () => {
    setSearchQuery("");
    setSelectedTags([]);
  };

  const load = useCallback(async () => {
    setLoading(true);
    const { data: access, error: accessErr } = await supabase.functions.invoke("get-pdf-urls", {
      body: { featureSlug },
    });
    if (accessErr || !access?.allowed) {
      setLocked(access?.reason === "signin" ? "signin" : "subscribe");
      setRows([]);
      setUrls({});
      setLoading(false);
      return;
    }
    const list = ((access.rows ?? []) as any[]).map((r) => ({
      ...r,
      tags: Array.isArray(r.tags) ? r.tags : [],
    })) as FeaturePdfRow[];
    setLocked(null);
    setRows(list);
    setUrls(access.urls ?? {});
    setLoading(false);
  }, [featureSlug]);

  // Recheck the visible library state; delivery independently checks every request.
  useEffect(() => {
    if (locked) return;
    const id = window.setInterval(async () => {
      if (document.hidden) return;
      const { data: access, error } = await supabase.functions.invoke("get-pdf-urls", {
        body: { featureSlug },
      });
      if (error) return;
      if (!access?.allowed) {
        setLocked(access?.reason === "signin" ? "signin" : "subscribe");
        setRows([]);
        setUrls({});
        return;
      }
      setUrls(access.urls ?? {});
    }, 45_000);
    return () => window.clearInterval(id);
  }, [featureSlug, locked]);

  useEffect(() => {
    load();
  }, [load]);

  const handleDelete = async (row: FeaturePdfRow) => {
    if (!confirm(`Remove "${row.title}"? This cannot be undone.`)) return;
    setDeletingId(row.id);
    const { error: storageErr } = await supabase.storage
      .from(BUCKET)
      .remove([row.storage_path]);
    if (storageErr) {
      console.warn("Storage remove warning:", storageErr.message);
    }
    const { error } = await supabase.from("feature_pdfs").delete().eq("id", row.id);
    setDeletingId(null);
    if (error) {
      toast.error("Failed to remove PDF");
      return;
    }
    toast.success("PDF removed");
    load();
  };

  const hasActiveFilters = searchQuery.trim().length > 0 || selectedTags.length > 0;

  const quickLinks = useMemo(() => {
    if (!quickLinkTags?.length) return [];
    return quickLinkTags
      .map((tag) => {
        const normalized = tag.toLowerCase();
        const row = rows.find((r) => (r.tags ?? []).includes(normalized));
        return row ? { tag, row } : null;
      })
      .filter((x): x is { tag: string; row: FeaturePdfRow } => x !== null);
  }, [quickLinkTags, rows]);

  if (!loading && locked) {
    return (
      <div className="text-center py-12 px-6 bg-muted/30 rounded-2xl border border-dashed border-border">
        <Lock className="w-8 h-8 text-primary mx-auto mb-3" />
        <p className="font-display text-xl font-bold text-foreground mb-2">Subscribers only</p>
        <p className="text-muted-foreground mb-4">
          {locked === "signin"
            ? "Sign in with a paid subscription to open and download these PDFs."
            : "An active paid subscription is required to open and download these PDFs."}
        </p>
        <Button asChild>
          <Link to={locked === "signin" ? "/auth" : "/#pricing"}>
            {locked === "signin" ? "Sign in" : "Start your free trial"}
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {isAdmin && (
        <FeaturePdfManager featureSlug={featureSlug} onUploaded={load} />
      )}

      {/* Quick links */}
      {quickLinks.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2">
          {quickLinks.map(({ tag, row }) => (
            <PdfViewerDialog
              key={row.id}
              title={row.title}
              url={urls[row.id] ?? "#"}
              onAccess={(a) => logAccess(row.id, a)}
              trigger={
                <button
                  type="button"
                  className="group text-left bg-gradient-hero text-primary-foreground rounded-2xl p-5 shadow-soft hover:shadow-elevated transition-all flex items-start gap-4"
                >
                  <div className="w-11 h-11 rounded-xl bg-primary-foreground/15 flex items-center justify-center flex-shrink-0">
                    <Star className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs uppercase tracking-wide opacity-80 mb-1">
                      {tag}
                    </p>
                    <p className="font-display font-bold truncate">{row.title}</p>
                    <span className="inline-flex items-center gap-1 text-sm mt-2 opacity-90 group-hover:opacity-100">
                      <BookOpen className="w-4 h-4" />
                      Open PDF
                    </span>
                  </div>
                </button>
              }
            />
          ))}
        </div>
      )}


      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
        <Input
          placeholder="Search by title or keyword..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-9 pr-10"
        />
        {searchQuery && (
          <Button
            variant="ghost"
            size="icon"
            className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7 text-muted-foreground hover:text-foreground"
            onClick={() => setSearchQuery("")}
            aria-label="Clear search"
          >
            <X className="w-4 h-4" />
          </Button>
        )}
      </div>

      {/* Tag filter chips */}
      {availableTags.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <Badge
            variant={selectedTags.length === 0 ? "default" : "outline"}
            className="cursor-pointer"
            onClick={() => setSelectedTags([])}
          >
            All
          </Badge>
          {availableTags.map(({ tag, count }) => {
            const active = selectedTags.includes(tag);
            return (
              <Badge
                key={tag}
                variant={active ? "default" : "outline"}
                className="cursor-pointer hover:bg-primary hover:text-primary-foreground transition-colors"
                onClick={() => toggleTag(tag)}
              >
                {tag}
                <span className="ml-1.5 opacity-60 text-xs">{count}</span>
              </Badge>
            );
          })}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
        </div>
      ) : rows.length === 0 ? (
        <div className="text-center py-12 bg-muted/30 rounded-2xl border border-dashed border-border">
          <p className="text-muted-foreground">
            No PDFs uploaded yet.{isAdmin ? " Use the uploader above to add one." : ""}
          </p>
        </div>
      ) : filteredRows.length === 0 ? (
        <div className="text-center py-12 bg-muted/30 rounded-2xl border border-dashed border-border">
          <p className="text-muted-foreground">
            No PDFs match your filters
            {searchQuery && <> for "{searchQuery}"</>}
            {selectedTags.length > 0 && (
              <> with tag{selectedTags.length > 1 ? "s" : ""}: {selectedTags.join(", ")}</>
            )}
            .
          </p>
          <Button variant="link" className="mt-1" onClick={clearFilters}>
            Clear filters
          </Button>
        </div>
      ) : (
        <div className="grid gap-4">
          {filteredRows.map((row) => (
            <PdfResourceCard
              key={row.id}
              title={row.title}
              description={row.description ?? ""}
              url={urls[row.id] ?? "#"}
              onAccess={(a) => logAccess(row.id, a)}
              tags={row.tags}
              selectedTags={selectedTags}
              onTagClick={toggleTag}
              onDelete={isAdmin ? () => handleDelete(row) : undefined}
              deleting={deletingId === row.id}
            />
          ))}
        </div>
      )}

      {hasActiveFilters && filteredRows.length > 0 && (
        <div className="text-center">
          <Button variant="ghost" size="sm" onClick={clearFilters}>
            Clear all filters
          </Button>
        </div>
      )}
    </div>
  );
};

export default FeaturePdfLibrary;
