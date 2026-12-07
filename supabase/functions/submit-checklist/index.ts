import { createClient } from 'npm:@supabase/supabase-js@2'
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { z } from 'npm:zod@3.23.8'
import { sendTemplateEmail } from '../_shared/transactional-email-templates/send-email.ts'
import { createPublicRequestLimiter } from '../_shared/public-request-limit.ts'

// Apply the same request-only limit before looking up an email, so duplicate
// and new addresses have identical behavior and private signup counts stay hidden.
const checklistLimited = createPublicRequestLimiter(30, 60_000)

const schema = z.object({
  firstName: z.string().trim().min(1).max(100),
  email: z.string().trim().email().max(255).transform(s => s.toLowerCase()),
  marketingConsent: z.boolean().default(false),
  website: z.string().max(0).optional(),
})
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)
  try {
    const raw = await req.text()
    if (raw.length > 4096) return json({ error: 'Request too large' }, 413)
    let body: unknown
    try { body = JSON.parse(raw) } catch { return json({ error: 'Invalid request' }, 400) }
    const parsed = schema.safeParse(body)
    if (!parsed.success) return json({ error: 'Please enter your first name and a valid email address.' }, 400)
    const url = Deno.env.get('SUPABASE_URL')
    const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    if (!url || !key) return json({ error: 'Please try again shortly.' }, 503)
    const admin = createClient(url, key)
    const { firstName, email, marketingConsent } = parsed.data
    const ip = req.headers.get('x-forwarded-for')?.split(',').map(s => s.trim()).filter(Boolean).pop() || req.headers.get('x-real-ip') || 'unknown'
    if (checklistLimited(`${ip}:${email}`)) return json({ error: 'Please try again in a minute.' }, 429)
    const { data: existing, error: lookupError } = await admin.from('lead_magnet_signups').select('id').eq('email', email).maybeSingle()
    if (lookupError) return json({ error: 'Please try again shortly.' }, 503)
    // Return the same success state for duplicates without exposing any stored details.
    if (existing) return json({ ok: true })
    const { data: row, error } = await admin.from('lead_magnet_signups').insert({ first_name: firstName, email, marketing_consent: marketingConsent, source: 'break-even-checklist' }).select('id').single()
    if (error?.code === '23505') return json({ ok: true })
    if (error || !row) return json({ error: 'Could not save your request. Please try again.' }, 500)
    try {
      await sendTemplateEmail('checklist-notification', 'support@newrestaurantsowners.com', { templateData: { name: firstName, email, consent: marketingConsent }, idempotencyKey: `checklist-notify-${row.id}` })
    } catch {
      console.error('Checklist notification failed; signup remains saved.')
    }
    return json({ ok: true })
  } catch {
    return json({ error: 'Please try again shortly.' }, 500)
  }
})