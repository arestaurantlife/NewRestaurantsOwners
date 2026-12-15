import { createClient } from 'npm:@supabase/supabase-js@2'
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { z } from 'npm:zod@3.23.8'
import { sendTemplateEmail } from '../_shared/transactional-email-templates/send-email.ts'
import { createPublicRequestLimiter } from '../_shared/public-request-limit.ts'
import { issueExclusiveCode } from '../_shared/exclusive-code.ts'

// Count only requests for the same email and network in this function instance.
// Never query private signups to decide whether a caller is rate limited.
const waitlistLimited = createPublicRequestLimiter(3, 600_000)

const schema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().email().max(255).transform(s => s.toLowerCase()),
  marketingConsent: z.literal(true),
  website: z.string().max(0).optional(),
})
const consentText = 'I agree to receive the launch announcement and first-month promotional offer from NewRestaurantsOwners.com by email. I can unsubscribe at any time.'
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)
  try {
    if (Number(req.headers.get('content-length') || 0) > 4096) return json({ error: 'Request too large' }, 413)
    const raw = await req.text()
    if (raw.length > 4096) return json({ error: 'Request too large' }, 413)
    let body: unknown
    try { body = JSON.parse(raw) } catch { return json({ error: 'Invalid request' }, 400) }
    const parsed = schema.safeParse(body)
    if (!parsed.success) return json({ error: 'Please provide your name, valid email and permission to receive the launch offer.' }, 400)
    const url = Deno.env.get('SUPABASE_URL')
    const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    if (!url || !key) return json({ error: 'Signup is temporarily unavailable.' }, 503)
    const admin = createClient(url, key)
    // Rightmost forwarded hop is added by the platform proxy; leftmost values are caller-controlled.
    const ip = req.headers.get('x-forwarded-for')?.split(',').map(s => s.trim()).filter(Boolean).pop() || req.headers.get('x-real-ip') || 'unknown'
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${key}:${ip}`))
    const ipHash = Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('')
    const { name, email } = parsed.data
    if (waitlistLimited(`${ip}:${email}`)) return json({ error: 'Too many signups. Please try again later.' }, 429)
    const { data: row, error } = await admin.from('waitlist_submissions').insert({ name, email, marketing_consent: true, consent_text: consentText, ip_hash: ipHash }).select('id').single()
    if (error && error.code !== '23505') return json({ error: 'Could not save your signup. Please try again.' }, 500)
    type Signup = { id: string; name: string; promo_code: string | null }
    // Issues the code if the signup has none, then emails it to the signup's own address.
    const deliverCode = async (signup: Signup): Promise<boolean> => {
      let code = signup.promo_code
      if (!code) {
        const stripeKey = Deno.env.get('STRIPE_SECRET_KEY')
        if (!stripeKey) return false
        try {
          const issued = await issueExclusiveCode(stripeKey, { id: signup.id, email, name: signup.name })
          code = issued.code
          await admin.from('waitlist_submissions').update({ promo_code: code, stripe_promotion_code_id: issued.promotionCodeId }).eq('id', signup.id)
        } catch (e) {
          console.error('Exclusive Code could not be issued:', e instanceof Error ? e.message : 'unknown error')
          return false
        }
      }
      try {
        // One email per signup per day, whatever triggers it.
        await sendTemplateEmail('exclusive-code', email, { templateData: { name: signup.name, code }, idempotencyKey: `exclusive-code-${signup.id}-${new Date().toISOString().slice(0, 10)}` })
        await admin.from('waitlist_submissions').update({ promo_code_sent_at: new Date().toISOString() }).eq('id', signup.id)
        return true
      } catch {
        console.error('Exclusive Code email failed.')
        return false
      }
    }
    const codeUnavailable = () => json({ error: 'We could not send your code just now. Please submit the form again in a moment.' }, 503)
    if (error?.code === '23505') {
      // A verified owner of this email may have the code re-sent (once a day).
      const token = req.headers.get('Authorization')?.match(/^Bearer\s+(.+)$/i)?.[1]
      const { data: auth, error: authError } = token ? await admin.auth.getUser(token) : { data: { user: null }, error: null }
      if (!authError && auth.user?.email_confirmed_at && auth.user.email?.trim().toLowerCase() === email) {
        const { data: ownSignup } = await admin.from('waitlist_submissions').select('id,name,promo_code').eq('email', email).maybeSingle()
        if (!ownSignup) return json({ error: 'Could not save your signup. Please try again.' }, 500)
        return (await deliverCode(ownSignup)) ? json({ ok: true }) : codeUnavailable()
      }
      // Anyone else: a signup whose code was never emailed gets it once, at its own
      // address. The atomic claim makes that one email ever; nothing about the row
      // reaches the caller, and the work runs after the identical response is sent.
      const { data: claimed } = await admin.from('waitlist_submissions').update({ promo_code_sent_at: new Date().toISOString() })
        .eq('email', email).is('promo_code_sent_at', null).select('id,name,promo_code')
      const pending = (claimed as Signup[] | null)?.[0]
      if (pending) {
        const work = deliverCode(pending).then(async sent => {
          // Release the claim so a later submission can try again.
          if (!sent) await admin.from('waitlist_submissions').update({ promo_code_sent_at: null }).eq('id', pending.id)
        }).catch(() => console.error('Exclusive Code delivery for an earlier signup failed.'))
        const runtime = (globalThis as { EdgeRuntime?: { waitUntil?: (p: Promise<unknown>) => void } }).EdgeRuntime
        if (runtime?.waitUntil) runtime.waitUntil(work)
        else await work
      }
      return json({ ok: true })
    }
    if (!row) return json({ error: 'Could not save your signup. Please try again.' }, 500)
    if (!(await deliverCode({ id: row.id, name, promo_code: null }))) return codeUnavailable()
    if (row) {
      try {
        await sendTemplateEmail('waitlist-notification', 'support@newrestaurantsowners.com', { templateData: { name, email }, idempotencyKey: `waitlist-notify-${row.id}` })
      } catch {
        console.error('Exclusive Code owner notification failed; signup remains saved.')
      }
    }
    return json({ ok: true })
  } catch {
    return json({ error: 'Signup is temporarily unavailable. Please try again.' }, 500)
  }
})