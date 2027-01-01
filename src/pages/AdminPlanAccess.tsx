import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Search } from "lucide-react";
import { toast } from "sonner";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import {
  AccessLevel, draftKey, draftLevel, LEVEL_LABEL, pendingChanges, PlanChange, PlanDraft, PlanItem,
  savePlanChanges, setDraftLevel,
} from "@/lib/planAccess";

const PDF_SECTIONS = [
  "financial-operations",
  "labor-cost-management",
  "food-cost-control",
  "employee-training",
  "essential-forms",
];
const LEVELS: AccessLevel[] = ["starter", "professional"];
const FILTERS = [
  { value: "all", label: "All" },
  { value: "starter", label: "Starter" },
  { value: "professional", label: "Professional" },
  { value: "unsaved", label: "Unsaved" },
];
const TOGGLE_ON = "data-[state=on]:bg-primary data-[state=on]:text-primary-foreground";

interface Group {
  slug: string;
  label: string;
  /** Missing for a PDF page that has no section setting. */
  section?: PlanItem;
  pdfs: PlanItem[];
}

const slugLabel = (slug: string) => slug.split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");

const fetchPdfs = async () => {
  const rows: { id: string; feature_slug: string; title: string; access_level: string }[] = [];
  for (;;) {
    const { data, error } = await supabase
      .from("feature_pdfs")
      .select("id, feature_slug, title, access_level")
      .order("sort_order")
      .order("created_at")
      .order("id")
      .range(rows.length, rows.length + 999);
    if (error) throw error;
    if (!data.length) return rows;
    rows.push(...data);
  }
};

const fetchGroups = async (): Promise<Group[]> => {
  const [pdfs, sections] = await Promise.all([
    fetchPdfs(),
    supabase.from("plan_access_sections").select("section_key, label, default_level").in("section_key", PDF_SECTIONS),
  ]);
  if (sections.error) throw sections.error;
  const slugs = [...new Set([...PDF_SECTIONS, ...pdfs.map((p) => p.feature_slug)])];
  return slugs.map((slug) => {
    const s = sections.data.find((row) => row.section_key === slug);
    const label = s?.label ?? slugLabel(slug);
    return {
      slug,
      label,
      section: s && { item_type: "section", item_id: slug, item_label: label, level: s.default_level as AccessLevel },
      pdfs: pdfs
        .filter((p) => p.feature_slug === slug)
        .map((p) => ({ item_type: "feature_pdf", item_id: p.id, item_label: p.title, level: p.access_level as AccessLevel })),
    };
  });
};

const fetchHistory = async () => {
  const { data, error } = await supabase
    .from("plan_access_changes")
    .select("*")
    .order("changed_at", { ascending: false })
    .order("id")
    .limit(25);
  if (error) throw error;
  return data;
};

const levelName = (level: string) => LEVEL_LABEL[level as AccessLevel] ?? level;
const changeName = (c: PlanChange) => (c.item_type === "section" ? `${c.item_label} (section default)` : c.item_label);

const LoadError = ({ message, onRetry }: { message: string; onRetry: () => void }) => (
  <div className="text-center py-8">
    <p className="text-destructive mb-3">{message}</p>
    <Button variant="outline" size="sm" onClick={onRetry}>Try again</Button>
  </div>
);

const Spinner = () => (
  <div className="flex justify-center py-10"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>
);

const AdminPlanAccess = () => {
  const { user, loading: authLoading } = useAuth();
  const { isAdmin, loading: adminLoading } = useIsAdmin();
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const [draft, setDraft] = useState<PlanDraft>({});
  const [confirming, setConfirming] = useState(false);

  const groupsQuery = useQuery({ queryKey: ["plan-access", "groups"], queryFn: fetchGroups, enabled: isAdmin });
  const historyQuery = useQuery({ queryKey: ["plan-access", "history"], queryFn: fetchHistory, enabled: isAdmin });

  const groups = groupsQuery.data ?? [];
  const items = groups.flatMap((g) => (g.section ? [g.section, ...g.pdfs] : g.pdfs));
  const changes = pendingChanges(items, draft);

  const save = useMutation({
    mutationFn: (toSave: PlanChange[]) => savePlanChanges(supabase, user!.id, toSave),
    onSuccess: async ({ saved, failed, historyError }) => {
      await queryClient.invalidateQueries({ queryKey: ["plan-access"] });
      setDraft((d) => {
        const next = { ...d };
        saved.forEach((c) => delete next[draftKey(c)]);
        return next;
      });
      if (failed.length) {
        toast.error(`${failed.length} of ${saved.length + failed.length} changes didn't save`, {
          description: "Check the list and try again.",
        });
      }
      if (historyError) {
        toast.error("Changes saved, but the history couldn't be recorded");
      } else if (saved.length && !failed.length) {
        toast.success(`Saved ${saved.length} ${saved.length === 1 ? "change" : "changes"}`);
      }
    },
    onError: () => toast.error("Couldn't save. Please try again."),
  });

  if (authLoading || adminLoading) {
    return <div className="min-h-screen flex items-center justify-center"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>;
  }
  if (!user || !isAdmin) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="container mx-auto px-4 pt-32 pb-20 text-center">
          <h1 className="font-display text-3xl font-bold text-foreground mb-3">Admins only</h1>
          <p className="text-muted-foreground mb-6">You need an admin account to manage plan access.</p>
          <Button asChild><Link to={user ? "/" : "/auth"}>{user ? "Back to home" : "Sign in"}</Link></Button>
        </main>
        <Footer />
      </div>
    );
  }

  const search = params.get("q") ?? "";
  const filter = FILTERS.find((f) => f.value === params.get("show"))?.value ?? "all";
  const setParam = (key: string, value: string) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      if (value) next.set(key, value);
      else next.delete(key);
      return next;
    }, { replace: true });

  const isPending = (item: PlanItem) => draftLevel(item, draft) !== item.level;
  const pick = (targets: PlanItem[], level: AccessLevel) => setDraft((d) => setDraftLevel(d, targets, level));

  // Starter/Professional filter on the saved level, so a row doesn't vanish while you're editing it.
  const query = search.trim().toLowerCase();
  const matches = (item: PlanItem) =>
    item.item_label.toLowerCase().includes(query) &&
    (filter === "all" || (filter === "unsaved" ? isPending(item) : item.level === filter));
  const filtering = !!query || filter !== "all";
  const visible = groups
    .map((g) => ({ ...g, shown: g.pdfs.filter(matches) }))
    .filter((g) => !filtering || g.shown.length > 0 || (filter === "unsaved" && !query && g.section && isPending(g.section)));

  return (
    <div className="min-h-screen bg-background">
      <Helmet><title>Plan Access | NewRestaurantsOwners.com</title><meta name="robots" content="noindex" /></Helmet>
      <Header />
      <main className="container mx-auto px-4 pt-28 pb-20 max-w-5xl">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="font-display text-3xl font-bold text-foreground">Plan Access</h1>
            <p className="text-muted-foreground">Choose which plan each PDF needs. New uploads start as Starter.</p>
          </div>
          <Button variant="outline" asChild><Link to="/dashboard">Back to dashboard</Link></Button>
        </div>

        <div className="sticky top-16 md:top-20 z-40 -mx-4 px-4 py-3 mb-6 bg-background/95 backdrop-blur-md border-b border-border space-y-3">
          <div className="flex flex-col md:flex-row md:items-center gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
              <Input
                className="pl-9"
                aria-label="Search PDFs"
                placeholder="Search PDFs by title..."
                value={search}
                onChange={(e) => setParam("q", e.target.value)}
              />
            </div>
            <ToggleGroup
              type="single"
              size="sm"
              variant="outline"
              aria-label="Filter"
              className="justify-start flex-wrap"
              value={filter}
              onValueChange={(v) => v && setParam("show", v === "all" ? "" : v)}
            >
              {FILTERS.map((f) => (
                <ToggleGroupItem key={f.value} value={f.value} className={TOGGLE_ON}>{f.label}</ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p role="status" className={changes.length ? "text-sm font-semibold text-primary" : "text-sm text-muted-foreground"}>
              {changes.length ? `${changes.length} unsaved ${changes.length === 1 ? "change" : "changes"}` : "No unsaved changes"}
            </p>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => setDraft({})} disabled={!changes.length || save.isPending}>
                Reset
              </Button>
              <Button size="sm" onClick={() => setConfirming(true)} disabled={!changes.length || save.isPending}>
                {save.isPending && <Loader2 className="w-4 h-4 mr-1 animate-spin" />}
                Save changes
              </Button>
            </div>
          </div>
        </div>

        {groupsQuery.isLoading ? (
          <Spinner />
        ) : groupsQuery.isError ? (
          <LoadError message="Couldn't load the PDFs." onRetry={() => groupsQuery.refetch()} />
        ) : visible.length === 0 ? (
          <div className="text-center py-10">
            <p className="text-muted-foreground">No PDFs match your search or filter.</p>
            <Button variant="link" onClick={() => setParams({}, { replace: true })}>Clear search and filter</Button>
          </div>
        ) : (
          <div className="space-y-6">
            {visible.map(({ slug, label, section, pdfs, shown }) => {
              const targets = section ? [section, ...pdfs] : pdfs;
              const professional = pdfs.filter((p) => draftLevel(p, draft) === "professional").length;
              return (
                <Card key={slug} data-testid={`section-${slug}`}>
                  <CardHeader className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 space-y-0">
                    <div>
                      <CardTitle className="font-display text-xl">{label}</CardTitle>
                      <p className="text-sm text-muted-foreground mt-1">
                        {pdfs.length - professional} Starter, {professional} Professional
                      </p>
                      {section && (
                        <p className="text-sm text-muted-foreground">
                          Section default: {LEVEL_LABEL[draftLevel(section, draft)]}
                          {isPending(section) && <Badge variant="secondary" className="ml-2">Unsaved</Badge>}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm text-muted-foreground">Set section to</span>
                      {LEVELS.map((level) => (
                        <Button
                          key={level}
                          variant="outline"
                          size="sm"
                          aria-label={`Set ${label} to ${LEVEL_LABEL[level]}`}
                          disabled={save.isPending || targets.every((t) => draftLevel(t, draft) === level)}
                          onClick={() => pick(targets, level)}
                        >
                          {LEVEL_LABEL[level]}
                        </Button>
                      ))}
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {shown.length === 0 && (
                      <p className="text-sm text-muted-foreground">
                        {pdfs.length === 0 ? "No PDFs in this section yet." : "No PDF changes in this section."}
                      </p>
                    )}
                    {shown.map((item) => (
                      <div
                        key={item.item_id}
                        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 p-3 rounded-lg border border-border bg-card"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <p className="font-medium text-foreground break-words">{item.item_label}</p>
                          {isPending(item) && <Badge variant="secondary">Unsaved</Badge>}
                        </div>
                        <ToggleGroup
                          type="single"
                          size="sm"
                          variant="outline"
                          aria-label={`Plan for ${item.item_label}`}
                          className="justify-start shrink-0"
                          disabled={save.isPending}
                          value={draftLevel(item, draft)}
                          onValueChange={(v) => v && pick([item], v as AccessLevel)}
                        >
                          {LEVELS.map((level) => (
                            <ToggleGroupItem key={level} value={level} className={TOGGLE_ON}>{LEVEL_LABEL[level]}</ToggleGroupItem>
                          ))}
                        </ToggleGroup>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        <Card className="mt-10">
          <CardHeader><CardTitle className="font-display text-xl">Recent Change History</CardTitle></CardHeader>
          <CardContent>
            {historyQuery.isLoading ? (
              <Spinner />
            ) : historyQuery.isError ? (
              <LoadError message="Couldn't load the history." onRetry={() => historyQuery.refetch()} />
            ) : !historyQuery.data?.length ? (
              <p className="text-sm text-muted-foreground">No changes yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-muted-foreground border-b">
                      <th className="py-2 pr-4">Date &amp; time</th>
                      <th className="py-2 pr-4">Item</th>
                      <th className="py-2 pr-4">Type</th>
                      <th className="py-2 pr-4">Change</th>
                      <th className="py-2">By</th>
                    </tr>
                  </thead>
                  <tbody>
                    {historyQuery.data.map((row) => (
                      <tr key={row.id} className="border-b last:border-0">
                        <td className="py-2 pr-4 whitespace-nowrap">{new Date(row.changed_at).toLocaleString()}</td>
                        <td className="py-2 pr-4">{row.item_label ?? row.item_id}</td>
                        <td className="py-2 pr-4">{row.item_type === "section" ? "Section default" : "PDF"}</td>
                        <td className="py-2 pr-4 whitespace-nowrap">{levelName(row.old_level)} → {levelName(row.new_level)}</td>
                        <td className="py-2 whitespace-nowrap">{row.admin_id === user.id ? "You" : "Another admin"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </main>
      <Footer />

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Save {changes.length} {changes.length === 1 ? "change" : "changes"}?</AlertDialogTitle>
            <AlertDialogDescription>
              Changes apply to members as soon as you save. Starter members can't open Professional PDFs.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <ul className="max-h-[45vh] overflow-y-auto divide-y divide-border text-sm">
            {changes.map((c) => (
              <li key={draftKey(c)} className="flex items-center justify-between gap-4 py-2">
                <span className="text-foreground">{changeName(c)}</span>
                <span className="whitespace-nowrap text-muted-foreground">{LEVEL_LABEL[c.old_level]} → {LEVEL_LABEL[c.new_level]}</span>
              </li>
            ))}
          </ul>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => save.mutate(changes)}>Confirm save</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default AdminPlanAccess;
