import { createClient } from 'npm:@supabase/supabase-js@2'
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { z } from 'npm:zod@3.23.8'
import { sendTemplateEmail } from '../_shared/transactional-email-templates/send-email.ts'
import { createPublicRequestLimiter } from '../_shared/public-request-limit.ts'
import { issueExclusiveCode } from '../_shared/exclusive-code.ts'
import { createConfirmToken, readConfirmToken } from './confirm-token.ts'

const SITE = 'https://newrestaurantsowners.com'

// Count only requests for the same email and network in this function instance.
// Never query private signups to decide whether a caller is rate limited.
const waitlistLimited = createPublicRequestLimiter(3, 600_000)

const schema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().email().max(255).transform(s => s.toLowerCase()),
  marketingConsent: z.literal(true),
  website: z.string().max(0).optional(),
})
const confirmSchema = z.object({ confirmToken: z.string().min(1).max(700) }).strict()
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
    const confirmation = confirmSchema.safeParse(body)
    const parsed = schema.safeParse(body)
    if (!confirmation.success && !parsed.success) return json({ error: 'Please provide your name, valid email and permission to receive the launch offer.' }, 400)
    const url = Deno.env.get('SUPABASE_URL')
    const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    if (!url || !key) return json({ error: 'Signup is temporarily unavailable.' }, 503)
    const admin = createClient(url, key)
    // Rightmost forwarded hop is added by the platform proxy; leftmost values are caller-controlled.
    const ip = req.headers.get('x-forwarded-for')?.split(',').map(s => s.trim()).filter(Boolean).pop() || req.headers.get('x-real-ip') || 'unknown'
    type Signup = { id: string; name: string; promo_code: string | null }
    // Issues the code if the signup has none, then emails it to the signup's own address.
    // Only call this for an address whose owner has been verified (confirmation link or signed-in session).
    const deliverCode = async (signup: Signup, email: string): Promise<boolean> => {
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
    const codeUnavailable = () => json({ error: 'We could not send your code just now. Please try again in a moment.' }, 503)

    // Step 2: the link from the confirmation email proves the visitor controls the address.
    if (confirmation.success) {
      const email = await readConfirmToken(key, confirmation.data.confirmToken)
      const badLink = () => json({ error: 'This confirmation link is invalid or has expired. Please request your code again.' }, 400)
      if (!email) return badLink()
      if (waitlistLimited(`${ip}:${email}`)) return json({ error: 'Too many requests. Please try again later.' }, 429)
      const { data: signup } = await admin.from('waitlist_submissions').select('id,name,promo_code').eq('email', email).maybeSingle()
      if (!signup) return badLink()
      if (!(await deliverCode(signup, email))) return codeUnavailable()
      try {
        await sendTemplateEmail('waitlist-notification', 'support@newrestaurantsowners.com', { templateData: { name: signup.name, email }, idempotencyKey: `waitlist-notify-${signup.id}` })
      } catch {
        console.error('Exclusive Code owner notification failed; signup remains saved.')
      }
      return json({ ok: true })
    }

    // Step 1: save the request and email a confirmation link. No code, discount or
    // payment-provider record is created for an address nobody has verified.
    const { name, email } = parsed.data!
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${key}:${ip}`))
    const ipHash = Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('')
    if (waitlistLimited(`${ip}:${email}`)) return json({ error: 'Too many signups. Please try again later.' }, 429)
    const { data: row, error } = await admin.from('waitlist_submissions').insert({ name, email, marketing_consent: true, consent_text: consentText, ip_hash: ipHash }).select('id').single()
    if (error && error.code !== '23505') return json({ error: 'Could not save your signup. Please try again.' }, 500)
    if (error?.code === '23505') {
      // A signed-in owner of this confirmed email may have the code sent or re-sent (once a day).
      const token = req.headers.get('Authorization')?.match(/^Bearer\s+(.+)$/i)?.[1]
      const { data: auth, error: authError } = token ? await admin.auth.getUser(token) : { data: { user: null }, error: null }
      if (!authError && auth.user?.email_confirmed_at && auth.user.email?.trim().toLowerCase() === email) {
        const { data: ownSignup } = await admin.from('waitlist_submissions').select('id,name,promo_code').eq('email', email).maybeSingle()
        if (!ownSignup) return json({ error: 'Could not save your signup. Please try again.' }, 500)
        return (await deliverCode(ownSignup, email)) ? json({ ok: true }) : codeUnavailable()
      }
      // Unverified duplicates never read, update or email an existing signup.
      return json({ ok: true })
    }
    if (!row) return json({ error: 'Could not save your signup. Please try again.' }, 500)
    try {
      const confirmUrl = `${SITE}/confirm-code?token=${encodeURIComponent(await createConfirmToken(key, email))}`
      await sendTemplateEmail('confirm-exclusive-code', email, { templateData: { name, confirmUrl }, idempotencyKey: `confirm-code-${row.id}` })
    } catch {
      console.error('Exclusive Code confirmation email failed.')
      // Remove the request made in this call so the visitor can simply try again.
      await admin.from('waitlist_submissions').delete().eq('id', row.id)
      return json({ error: 'We could not send your confirmation email just now. Please submit the form again in a moment.' }, 503)
    }
    return json({ ok: true })
  } catch {
    return json({ error: 'Signup is temporarily unavailable. Please try again.' }, 500)
  }
})