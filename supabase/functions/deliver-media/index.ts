import Stripe from "https://esm.sh/stripe@14.21.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { qualifies, paidBook, visible, pdfEligible, safePath, boundedRange } from "../_shared/media-policy.ts";
import { productTiers } from "../_shared/prices.ts";

const headers = { ...corsHeaders, "Access-Control-Allow-Headers": `${corsHeaders["Access-Control-Allow-Headers"]}, range`,
  "Access-Control-Expose-Headers": "Content-Range, Accept-Ranges, Content-Length, Content-Disposition",
  "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
const fail = (status: number) => new Response("File unavailable", { status, headers });
Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response(null, { headers });
  if (req.method !== "GET" && req.method !== "HEAD") return fail(405);
  try {
    const base = Deno.env.get("SUPABASE_URL");
    const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!base || !key) return fail(503);
    const admin = createClient(base, key, { auth: { persistSession: false } });
    const token = req.headers.get("Authorization")?.replace(/^Bearer /, "");
    let user: { id: string; email?: string } | null = null;
    if (token) {
      const { data, error } = await admin.auth.getUser(token);
      if (error || !data.user) return fail(401);
      user = data.user;
    }
    let isAdmin = false;
    if (user) {
      const { data, error } = await admin.from("user_roles").select("role").eq("user_id", user.id).eq("role", "admin").maybeSingle();
      if (error) return fail(503);
      isAdmin = !!data;
    }
    const query = new URL(req.url).searchParams;
    const kind = query.get("kind");
    const id = query.get("id") ?? "";
    const ref = query.get("ref") ?? "";
    const slug = query.get("slug") ?? "";
    let bucket = "";
    let path = "";
    let title = "file";
    let downloadable = false;
    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    const subscriptions = async () => {
      if (!user?.email || !stripeKey) return { subs: [], sessions: async () => [] };
      const stripe = new Stripe(stripeKey, { apiVersion: "2023-10-16" });
      const customers = await stripe.customers.list({ email: user.email, limit: 1 });
      const customer = customers.data[0];
      if (!customer) return { subs: [], sessions: async () => [] };
      const subs = await stripe.subscriptions.list({ customer: customer.id, status: "all", limit: 100 });
      return { subs: subs.data, sessions: async () => (await stripe.checkout.sessions.list({ customer: customer.id, limit: 100 })).data };
    };
    if (kind === "content") {
      if (!slug || slug.length > 200) return fail(400);
      const { data: item, error } = await admin.from("content_items").select("storage_path,published,access,min_tier,title").eq("slug", slug).maybeSingle();
      if (error) return fail(503);
      if (!item || !visible(item.published, isAdmin) || !item.storage_path) return fail(404);
      if (item.access === "subscriber" && !isAdmin) {
        if (!user) return fail(401);
        if (!qualifies((await subscriptions()).subs, item.min_tier, true, await productTiers())) return fail(403);
      }
      bucket = "content-media"; path = item.storage_path; title = item.title;
    } else if (kind === "thumbnail") {
      if (!ref.startsWith("content:") || ref.length > 500) return fail(400);
      if (!isAdmin) {
        const { data, error } = await admin.from("content_items").select("thumbnail").eq("thumbnail", ref).eq("published", true).limit(1);
        if (error) return fail(503);
        if (!data?.length) return fail(404);
      }
      bucket = "content-media"; path = ref.slice("content:".length);
    } else if (kind === "cover" || kind === "ebook") {
      if (!/^[0-9a-f-]{36}$/i.test(id)) return fail(400);
      const { data: book, error } = await admin.from("ebooks").select("id,slug,title,published,cover_path,storage_path,min_tier").eq("id", id).maybeSingle();
      if (error) return fail(503);
      if (!book || !visible(book.published, isAdmin)) return fail(404);
      if (kind === "ebook" && !isAdmin) {
        if (!user) return fail(401);
        const access = await subscriptions();
        if (!qualifies(access.subs, book.min_tier, false, await productTiers()) && !paidBook(await access.sessions(), book)) return fail(403);
      }
      bucket = "ebooks"; path = book.cover_path; title = book.title; downloadable = kind === "ebook";
      if (kind === "ebook") {
        // The real file location is kept out of the publicly readable ebooks table.
        const { data: file, error: fileError } = await admin.from("ebook_files").select("storage_path").eq("ebook_id", book.id).maybeSingle();
        if (fileError) return fail(503);
        path = file?.storage_path ?? "";
      }
    } else if (kind === "pdf") {
      if (!/^[0-9a-f-]{36}$/i.test(id)) return fail(400);
      if (!user) return fail(401);
      const { data: pdf, error } = await admin.from("feature_pdfs").select("storage_path,title,access_level").eq("id", id).maybeSingle();
      if (error) return fail(503);
      if (!pdf) return fail(404);
      if (!isAdmin && !pdfEligible((await subscriptions()).subs, pdf.access_level, await productTiers())) return fail(403);
      bucket = "feature-pdfs"; path = pdf.storage_path; title = pdf.title; downloadable = true;
    } else if (kind === "site") {
      const prefix = "media:site-media/";
      if (!ref.startsWith(prefix)) return fail(400);
      path = ref.slice(prefix.length); bucket = "site-media";
      if (!isAdmin) {
        const [{ data: layouts, error: le }, { data: themes, error: te }] = await Promise.all([
          admin.from("page_layouts").select("blocks").eq("status", "published"),
          admin.from("site_theme").select("tokens").eq("status", "published"),
        ]);
        if (le || te) return fail(503);
        if (![...(layouts ?? []).map(r => r.blocks), ...(themes ?? []).map(r => r.tokens)].some(value => JSON.stringify(value).includes(ref))) return fail(404);
      }
    } else return fail(400);
    if (!path || !safePath(path)) return fail(404);
    const range = req.headers.get("Range");
    if (range && !/^bytes=(\d+-\d*|-\d+)$/.test(range)) return fail(416);
    const upstreamRange = boundedRange(range, path);
    const upstream = await fetch(`${base}/storage/v1/object/authenticated/${bucket}/${path.split("/").map(encodeURIComponent).join("/")}`, {
      method: req.method, headers: { Authorization: `Bearer ${key}`, apikey: key, ...(upstreamRange ? { Range: upstreamRange } : {}) }, redirect: "error", signal: req.signal,
    });
    if (!upstream.ok && upstream.status !== 416) { await upstream.body?.cancel(); return fail(upstream.status === 404 ? 404 : 502); }
    const result = new Headers(headers);
    for (const name of ["Content-Type", "Content-Length", "Content-Range", "Accept-Ranges"]) {
      const value = upstream.headers.get(name); if (value) result.set(name, value);
    }
    if (downloadable && (kind === "ebook" || query.get("download") === "1")) {
      const filename = `${title.replace(/[^a-zA-Z0-9 ._-]/g, "_").slice(0, 100)}.${path.split(".").pop()?.replace(/[^a-zA-Z0-9]/g, "") || "pdf"}`;
      result.set("Content-Disposition", `attachment; filename="${filename}"`);
    }
    return new Response(req.method === "HEAD" ? null : upstream.body, { status: upstream.status, headers: result });
  } catch { return fail(503); }
});
