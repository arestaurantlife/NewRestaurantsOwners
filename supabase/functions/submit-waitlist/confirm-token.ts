// Signed, expiring proof that the holder received the confirmation email for an address.
// Stateless: nothing is stored, and a token cannot be made or altered without the server secret.
const encoder = new TextEncoder()
const hex = (bytes: ArrayBuffer | Uint8Array) => Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('')
export const CONFIRM_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000

async function sign(secret: string, payload: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', encoder.encode(`waitlist-confirm:${secret}`), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return hex(await crypto.subtle.sign('HMAC', key, encoder.encode(payload)))
}

export async function createConfirmToken(secret: string, email: string, now = Date.now()): Promise<string> {
  const payload = `${hex(encoder.encode(email))}.${now + CONFIRM_TOKEN_TTL_MS}`
  return `${payload}.${await sign(secret, payload)}`
}

/** Returns the confirmed email, or null when the token is malformed, altered or expired. */
export async function readConfirmToken(secret: string, token: string, now = Date.now()): Promise<string | null> {
  const match = /^((?:[0-9a-f]{2}){3,255})\.(\d{13})\.([0-9a-f]{64})$/.exec(token)
  if (!match || Number(match[2]) < now) return null
  if ((await sign(secret, `${match[1]}.${match[2]}`)) !== match[3]) return null
  return new TextDecoder().decode(Uint8Array.from(match[1].match(/../g)!, pair => parseInt(pair, 16)))
}
