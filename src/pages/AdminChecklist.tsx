import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { ArrowLeft, Download, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { useIsAdmin } from "@/hooks/useIsAdmin";

interface Signup { id: string; first_name: string; email: string; marketing_consent: boolean; created_at: string }
const cell = (value: string) => `"${(/^[=+\-@]/.test(value) ? `'${value}` : value).replace(/"/g, '""')}"`;

export default function AdminChecklist() {
  const { isAdmin, loading } = useIsAdmin();
  const [rows, setRows] = useState<Signup[]>([]);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  useEffect(() => {
    if (!isAdmin) return;
    supabase.from("lead_magnet_signups").select("id,first_name,email,marketing_consent,created_at").order("created_at", { ascending: false }).then(({ data, error }) => {
      if (error) setError("Could not load checklist signups."); else setRows(data ?? []);
      setBusy(false);
    });
  }, [isAdmin]);
  const filtered = rows.filter(row => `${row.first_name} ${row.email}`.toLowerCase().includes(query.trim().toLowerCase()));
  function exportCsv() {
    const csv = [["First name", "Email", "Launch-email consent", "Signed up"].join(","), ...filtered.map(row => [cell(row.first_name), cell(row.email), row.marketing_consent ? "Yes" : "No", cell(row.created_at)].join(","))].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a"); a.href = url; a.download = `nro-checklist-signups-${new Date().toISOString().slice(0, 10)}.csv`; a.click(); URL.revokeObjectURL(url);
  }
  return <main className="min-h-screen bg-background px-5 py-10">
    <Helmet><title>Checklist signups | New Restaurants Owners</title><meta name="robots" content="noindex" /></Helmet>
    <div className="mx-auto max-w-5xl">
      <Button asChild variant="ghost" className="mb-5"><Link to="/dashboard"><ArrowLeft />Dashboard</Link></Button>
      <h1 className="font-display text-3xl text-primary mb-6">Checklist signups</h1>
      {loading ? <Loader2 className="animate-spin" /> : !isAdmin ? <p>Admins only. <Link className="underline text-primary" to="/auth">Sign in</Link></p> : <>
        <div className="flex flex-wrap gap-3 mb-6"><Input aria-label="Search checklist signups" placeholder="Search name or email" className="max-w-sm" value={query} onChange={e => setQuery(e.target.value)} /><Button onClick={exportCsv} disabled={!filtered.length}><Download />Export CSV</Button></div>
        {busy ? <Loader2 className="animate-spin" /> : error ? <p role="alert">{error}</p> : !filtered.length ? <p>No signups found.</p> : <div className="overflow-x-auto"><table className="w-full text-sm text-left"><thead className="border-b text-muted-foreground"><tr><th className="py-3 pr-4">First name</th><th className="pr-4">Email</th><th className="pr-4">Launch-email consent</th><th>Signed up</th></tr></thead><tbody>{filtered.map(row => <tr key={row.id} className="border-b"><td className="py-3 pr-4">{row.first_name}</td><td className="pr-4">{row.email}</td><td className="pr-4">{row.marketing_consent ? "Yes" : "No"}</td><td className="whitespace-nowrap">{new Date(row.created_at).toLocaleString()}</td></tr>)}</tbody></table></div>}
      </>}
    </div>
  </main>;
}