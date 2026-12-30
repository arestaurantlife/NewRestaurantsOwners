// Exclusive Code: one personal, single-use Stripe promotion code per signup email.
// The coupon "30% off NRO" (30% off the first month, Starter and Professional only)
// lives in Stripe; each code is locked to the Stripe customer for the signup email.
export const EXCLUSIVE_COUPON_ID = 'nro_first_month_30'
const STRIPE_VERSION = '2023-10-16'
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' // no 0/O/1/I

export function newExclusiveCode(bytes: Uint8Array = crypto.getRandomValues(new Uint8Array(8))): string {
  return 'NRO30-' + Array.from(bytes, b => ALPHABET[b % ALPHABET.length]).join('')
}

/** The rules Stripe enforces for every issued code. */
export function promotionCodeParams(code: string, customerId: string, signupId: string): URLSearchParams {
  return new URLSearchParams({
    coupon: EXCLUSIVE_COUPON_ID,
    code,
    customer: customerId, // only the signup email's customer can redeem it
    max_redemptions: '1', // one use, ever
    'restrictions[first_time_transaction]': 'true', // new subscribers only
    'metadata[signup_id]': signupId,
    'metadata[source]': 'exclusive-code-signup',
  })
}

type Fetch = typeof fetch

async function stripe(fetchFn: Fetch, key: string, method: 'GET' | 'POST', path: string, params?: URLSearchParams) {
  const res = await fetchFn(`https://api.stripe.com/v1/${path}${method === 'GET' && params ? `?${params}` : ''}`, {
    method,
    headers: { Authorization: `Bearer ${key}`, 'Stripe-Version': STRIPE_VERSION, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: method === 'POST' ? params : undefined,
  })
  const body = await res.json()
  if (!res.ok) throw new Error(`Stripe ${path} failed: ${body?.error?.code || res.status}`)
  return body
}

/**
 * Whether a stored promotion code can still be sent: it exists in the account of the current key,
 * is active and belongs to the shared coupon. Throws when Stripe cannot answer, so that callers
 * never treat an unchecked code as good or as replaceable.
 */
export async function isExclusiveCodeUsable(key: string, promotionCodeId: string, fetchFn: Fetch = fetch): Promise<boolean> {
  const res = await fetchFn(`https://api.stripe.com/v1/promotion_codes/${encodeURIComponent(promotionCodeId)}`, {
    method: 'GET',
    headers: { Authorization: `Bearer ${key}`, 'Stripe-Version': STRIPE_VERSION },
  })
  const body = await res.json()
  // A code created in test mode, or in another account, does not exist for this key.
  if (res.status === 404 && body?.error?.code === 'resource_missing') return false
  if (!res.ok) throw new Error(`Stripe promotion code check failed: ${body?.error?.code || res.status}`)
  return body.active === true && body.coupon?.id === EXCLUSIVE_COUPON_ID
}

export async function issueExclusiveCode(
  key: string,
  signup: { id: string; email: string; name: string },
  fetchFn: Fetch = fetch,
): Promise<{ code: string; promotionCodeId: string }> {
  const found = await stripe(fetchFn, key, 'GET', 'customers', new URLSearchParams({ email: signup.email, limit: '1' }))
  const customerId: string = found.data?.[0]?.id ?? (await stripe(fetchFn, key, 'POST', 'customers', new URLSearchParams({
    email: signup.email, name: signup.name, 'metadata[source]': 'exclusive-code-signup',
  }))).id
  const code = newExclusiveCode()
  const promo = await stripe(fetchFn, key, 'POST', 'promotion_codes', promotionCodeParams(code, customerId, signup.id))
  return { code: promo.code, promotionCodeId: promo.id }
}
