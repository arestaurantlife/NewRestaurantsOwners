import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';
import { z } from 'zod';
import * as confirmToken from './confirm-token.ts';
import * as exclusiveCode from '../_shared/exclusive-code.ts';

const HOUR = 60 * 60 * 1000;
const owner = { email: 'TEST@example.com', email_confirmed_at: '2026-12-15' };

// Stands in for the managed email service: it delivers once per idempotency key.
function mailService() {
  const delivered: { template: string; to: string; data?: any; key: string }[] = [];
  return { delivered, send: (mail: (typeof delivered)[number]) => { if (!delivered.some(d => d.key === mail.key)) delivered.push(mail); } };
}

// Stands in for Stripe's HTTP API; the real _shared/exclusive-code.ts runs against it.
function stripeService(stored: 'active' | 'missing' | 'inactive' | 'other-coupon' | 'server-error' | 'bad-key' | 'network-error') {
  const posts: string[] = [], checks: string[] = [];
  const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
  const fetch = async (input: any, init?: any) => {
    const url = new URL(String(input));
    if (init?.method === 'POST') {
      const resource = url.pathname.split('/').pop()!;
      posts.push(resource);
      return reply(resource === 'customers' ? { id: 'cus_new' } : { id: 'promo_new', code: 'NRO30-NEWCODE2' });
    }
    if (url.pathname === '/v1/customers') return reply({ data: [] });
    checks.push(url.pathname.split('/').pop()!);
    if (stored === 'network-error') throw new Error('network down');
    if (stored === 'server-error') return reply({ error: { type: 'api_error' } }, 500);
    if (stored === 'bad-key') return reply({ error: { type: 'invalid_request_error' } }, 401);
    if (stored === 'missing') return reply({ error: { code: 'resource_missing' } }, 404);
    return reply({ id: 'promo_old', active: stored !== 'inactive', coupon: { id: stored === 'other-coupon' ? 'some_other_coupon' : exclusiveCode.EXCLUSIVE_COUPON_ID } });
  };
  return { posts, checks, fetch: fetch as unknown as typeof globalThis.fetch };
}

function fixture(options: { duplicate?: boolean; missingRow?: boolean; existingCode?: boolean; storedId?: null; stored?: Parameters<typeof stripeService>[0]; saveFails?: boolean; sendFails?: boolean; user?: { email: string; email_confirmed_at?: string }; invalidToken?: boolean; contact?: boolean; mail?: ReturnType<typeof mailService>; now?: number } = {}) {
  const stripe = stripeService(options.stored ?? 'active');
  const mail = options.mail ?? mailService();
  const clock = { now: options.now ?? Date.now() };
  class TestDate extends Date {
    constructor(value?: number | string) { super(value ?? clock.now); }
    static now() { return clock.now; }
  }
  const sends: { template: string; to: string; data?: any; key: string }[] = [];
  let handler: (req: Request) => Promise<Response>;
  const reads: string[] = [], deletes: string[] = [], links: string[] = [], updates: unknown[] = [], emails: string[] = [], issues: unknown[] = [], inserts: any[] = [], recipients: string[] = [], claims: string[] = [];
  const source = readFileSync(new URL(options.contact ? '../submit-contact/index.ts' : './index.ts', import.meta.url), 'utf8');
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  runInNewContext(code, {
    exports: {}, Response, console, crypto, TextEncoder, Date: TestDate,
    Deno: { env: { get: () => 'test-only' }, serve: (fn: typeof handler) => { handler = fn; } },
    require: (name: string) => {
      if (name.endsWith('/cors')) return { corsHeaders: {} };
      if (name.includes('zod')) return { z };
      if (name.includes('confirm-token')) return confirmToken;
      if (name.includes('public-request-limit')) return { createPublicRequestLimiter: () => () => false };
      if (name.includes('send-email')) return { sendTemplateEmail: async (template: string, to: string, opts?: { templateData?: any; idempotencyKey?: string }) => {
        if (options.sendFails) throw new Error('send failed');
        const sent = { template, to, data: opts?.templateData, key: opts?.idempotencyKey ?? '' };
        sends.push(sent); mail.send(sent); emails.push(template); recipients.push(to);
        if (opts?.templateData?.confirmUrl) links.push(opts.templateData.confirmUrl);
      } };
      if (name.includes('exclusive-code')) return {
        issueExclusiveCode: (key: string, signup: { id: string; email: string; name: string }) => { issues.push(signup); return exclusiveCode.issueExclusiveCode(key, signup, stripe.fetch); },
        isExclusiveCodeUsable: (key: string, id: string) => exclusiveCode.isExclusiveCodeUsable(key, id, stripe.fetch),
      };
      if (name.includes('supabase-js')) return { createClient: () => ({
        auth: { getUser: async () => ({ data: { user: options.user }, error: options.invalidToken ? new Error('invalid') : null }) },
        from: () => ({
          insert: (row: unknown) => { inserts.push(row); return { select: (columns: string) => { assert.equal(columns, 'id'); return { single: async () => ({ data: options.duplicate ? null : { id: 'new-row' }, error: options.duplicate ? { code: '23505' } : null }) }; } }; },
          select: (columns: string) => { assert.equal(columns, 'id,name,promo_code,stripe_promotion_code_id'); return { eq: (_column: string, email: string) => { reads.push(email); return { maybeSingle: async () => ({ data: options.missingRow ? null : { id: 'existing-row', name: 'Original', promo_code: options.existingCode === false ? null : 'NRO30-EXISTING', stripe_promotion_code_id: options.existingCode === false || options.storedId === null ? null : 'promo_old' } }) }; } }; },
          delete: () => ({ eq: async (_column: string, id: string) => { deletes.push(id); return { error: null }; } }),
          update: (value: unknown) => { updates.push(value); return { eq: (_column: string, match: string) => ({
            then: (resolve: (v: unknown) => void) => resolve({ error: options.saveFails ? new Error('save failed') : null }),
            is: () => { claims.push(match); return { select: async () => ({ data: [] }) }; },
          }) }; },
        }),
      }) };
      throw new Error(`Unexpected dependency ${name}`);
    },
  });
  const post = (body: unknown) => handler(new Request('https://example.com/signup', { method: 'POST', body: JSON.stringify(body) }));
  return { stripe, mail, sends, clock, reads, deletes, links, updates, emails, issues, inserts, recipients, claims, confirm: (token: string) => post({ confirmToken: token }), submit: async (token?: string) => handler(new Request('https://example.com/signup', {
    method: 'POST', headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: JSON.stringify(options.contact ? { name: 'Test', email: 'test@example.com', message: 'Security regression test' } : { name: 'Test', email: 'TEST@example.com', marketingConsent: true }),
  })) };
}

const tokenIn = (link: string) => new URL(link).searchParams.get('token')!;
const untouched = (f: ReturnType<typeof fixture>) => f.reads.length + f.updates.length + f.deletes.length + f.claims.length + f.issues.length + f.stripe.checks.length + f.stripe.posts.length;

test('new signup only saves the request and emails a neutral confirmation link: no code, no update, no private read', async () => {
  const f = fixture();
  assert.equal((await f.submit()).status, 200);
  assert.equal(f.inserts[0].email, 'test@example.com');
  assert.equal(untouched(f), 0);
  assert.deepEqual(f.emails, ['confirm-exclusive-code']);
  assert.deepEqual(f.recipients, ['test@example.com']);
  assert.deepEqual(Object.keys(f.sends[0].data), ['confirmUrl']);
  assert.match(f.sends[0].key, /^confirm-code-[0-9a-f]{64}-\d+$/);
});

test('the emailed confirmation link issues and sends the code to that address only', async () => {
  const signup = fixture();
  await signup.submit();
  const token = new URL(signup.links[0]).searchParams.get('token')!;
  assert.equal(new URL(signup.links[0]).origin + new URL(signup.links[0]).pathname, 'https://newrestaurantsowners.com/confirm-code');
  const f = fixture({ existingCode: false });
  assert.equal((await f.confirm(token)).status, 200);
  assert.deepEqual(f.reads, ['test@example.com']);
  assert.equal(JSON.stringify(f.issues), JSON.stringify([{ id: 'existing-row', email: 'test@example.com', name: 'Original' }]));
  assert.deepEqual(f.emails, ['exclusive-code', 'waitlist-notification']);
  assert.equal(f.recipients[0], 'test@example.com');
});

test('forged, altered and expired confirmation links do nothing', async () => {
  const good = await confirmToken.createConfirmToken('test-only', 'test@example.com');
  const [payload, expiry, signature] = good.split('.');
  const otherEmail = (await confirmToken.createConfirmToken('test-only', 'victim@example.com')).split('.')[0];
  const expired = await confirmToken.createConfirmToken('test-only', 'test@example.com', Date.now() - confirmToken.CONFIRM_TOKEN_TTL_MS - 1000);
  const wrongSecret = await confirmToken.createConfirmToken('another-secret', 'test@example.com');
  for (const token of ['nonsense', `${otherEmail}.${expiry}.${signature}`, `${payload}.${Number(expiry) + 1000}.${signature}`, expired, wrongSecret]) {
    const f = fixture({ existingCode: false });
    assert.equal((await f.confirm(token)).status, 400);
    assert.equal(f.reads.length + f.issues.length + f.emails.length + f.updates.length, 0);
  }
});

test('a valid link for a signup that no longer exists is rejected without issuing anything', async () => {
  const f = fixture({ missingRow: true });
  assert.equal((await f.confirm(await confirmToken.createConfirmToken('test-only', 'test@example.com'))).status, 400);
  assert.equal(f.issues.length + f.emails.length, 0);
});

test('repeat signup gets the same response and a fresh link to the submitted address, without touching the saved signup', async () => {
  const fresh = await fixture().submit();
  const f = fixture({ duplicate: true });
  const response = await f.submit();
  assert.equal(response.status, fresh.status);
  assert.equal(await response.text(), await fresh.text());
  assert.equal(untouched(f), 0);
  assert.deepEqual(f.emails, ['confirm-exclusive-code']);
  assert.deepEqual(f.recipients, ['test@example.com']);
  assert.deepEqual(Object.keys(f.sends[0].data), ['confirmUrl']);
  assert.equal(await confirmToken.readConfirmToken('test-only', tokenIn(f.links[0])), 'test@example.com');
});

test('at most one confirmation email per address per hour, whether the request is new or repeated', async () => {
  const mail = mailService();
  const start = Date.UTC(2026, 11, 30, 10, 0, 0);
  await fixture({ mail, now: start }).submit();
  const repeat = fixture({ mail, duplicate: true, now: start + HOUR - 1 });
  assert.deepEqual(await (await repeat.submit()).json(), { ok: true });
  assert.equal(mail.delivered.length, 1);
  // An exact replay, so the email service cannot reject it as a changed message.
  assert.equal(JSON.stringify(repeat.sends[0]), JSON.stringify(mail.delivered[0]));
  await fixture({ mail, duplicate: true, now: start + HOUR }).submit();
  assert.equal(mail.delivered.length, 2);
  assert.ok(!mail.delivered[0].key.includes('test@example.com'));
});

test('a repeat after the old link expired gets a new working 7-day link', async () => {
  const mail = mailService();
  const first = fixture({ mail });
  await first.submit();
  const later = first.clock.now + confirmToken.CONFIRM_TOKEN_TTL_MS + 2 * HOUR;
  const again = fixture({ mail, duplicate: true, now: later });
  await again.submit();
  assert.equal(mail.delivered.length, 2);
  assert.equal(await confirmToken.readConfirmToken('test-only', tokenIn(first.links[0]), later), null);
  assert.equal(await confirmToken.readConfirmToken('test-only', tokenIn(again.links[0]), later + confirmToken.CONFIRM_TOKEN_TTL_MS), 'test@example.com');
});

test('an email failure looks the same for new and repeat requests and removes nothing', async () => {
  const fresh = fixture({ sendFails: true }), repeat = fixture({ sendFails: true, duplicate: true });
  const a = await fresh.submit(), b = await repeat.submit();
  assert.equal(a.status, 503);
  assert.equal(b.status, a.status);
  assert.equal(await a.text(), await b.text());
  assert.equal(untouched(fresh) + untouched(repeat), 0);
});

for (const [label, options] of [
  ['invalid token', { invalidToken: true }],
  ['different email', { user: { email: 'other@example.com', email_confirmed_at: '2026-12-15' } }],
  ['unconfirmed email', { user: { email: 'test@example.com' } }],
] as const) test(`duplicate with ${label} only gets the confirmation link`, async () => {
  const f = fixture({ duplicate: true, ...options });
  assert.deepEqual(await (await f.submit('test-token')).json(), { ok: true });
  assert.equal(untouched(f), 0);
  assert.deepEqual(f.emails, ['confirm-exclusive-code']);
});

test('verified email owner can resend the existing code without issuing a new one', async () => {
  const f = fixture({ duplicate: true, user: { email: 'TEST@example.com', email_confirmed_at: '2026-12-15' } });
  assert.equal((await f.submit('test-token')).status, 200);
  assert.deepEqual(f.reads, ['test@example.com']);
  assert.deepEqual(f.emails, ['exclusive-code']);
  assert.equal(f.issues.length, 0);
  assert.equal(f.updates.length, 1);
});

const confirmAs = async (options: Parameters<typeof fixture>[0]) => {
  const f = fixture(options);
  const response = await f.confirm(await confirmToken.createConfirmToken('test-only', 'test@example.com'));
  return { f, response };
};

test('a stored code that is valid in Stripe is sent as it is', async () => {
  const { f, response } = await confirmAs({ stored: 'active' });
  assert.equal(response.status, 200);
  assert.deepEqual(f.stripe.checks, ['promo_old']);
  assert.deepEqual(f.stripe.posts, []);
  assert.equal(f.sends[0].data.code, 'NRO30-EXISTING');
});

for (const [label, options] of [
  ['is not found in this Stripe account', { stored: 'missing' }],
  ['is inactive', { stored: 'inactive' }],
  ['uses another coupon', { stored: 'other-coupon' }],
  ['has no Stripe id saved', { storedId: null }],
] as const) test(`a stored code that ${label} is replaced, saved and sent`, async () => {
  const { f, response } = await confirmAs(options);
  assert.equal(response.status, 200);
  assert.deepEqual(f.stripe.posts, ['customers', 'promotion_codes']);
  assert.equal(JSON.stringify(f.updates[0]), JSON.stringify({ promo_code: 'NRO30-NEWCODE2', stripe_promotion_code_id: 'promo_new' }));
  assert.equal(f.sends[0].data.code, 'NRO30-NEWCODE2');
  // A new key, so an email already sent today with the old code cannot swallow this one.
  assert.ok(f.sends[0].key.includes('promo_new'));
});

for (const stored of ['server-error', 'bad-key', 'network-error'] as const) test(`no code is sent or replaced when the Stripe check fails (${stored})`, async () => {
  const { f, response } = await confirmAs({ stored });
  assert.equal(response.status, 503);
  assert.equal(f.emails.length + f.updates.length + f.stripe.posts.length, 0);
});

test('a replacement code that cannot be saved is not sent', async () => {
  const { f, response } = await confirmAs({ stored: 'missing', saveFails: true });
  assert.equal(response.status, 503);
  assert.equal(f.emails.length, 0);
});

test('a signed-in owner also gets a replacement for an unusable stored code', async () => {
  const f = fixture({ duplicate: true, stored: 'missing', user: owner });
  assert.equal((await f.submit('test-token')).status, 200);
  assert.equal(f.sends[0].data.code, 'NRO30-NEWCODE2');
});

test('verified earlier member can receive their first code at their own address', async () => {
  const f = fixture({ duplicate: true, existingCode: false, user: { email: 'TEST@example.com', email_confirmed_at: '2026-12-15' } });
  assert.equal((await f.submit('test-token')).status, 200);
  assert.deepEqual(f.reads, ['test@example.com']);
  assert.equal(JSON.stringify(f.issues), JSON.stringify([{ id: 'existing-row', email: 'test@example.com', name: 'Original' }]));
  assert.deepEqual(f.emails, ['exclusive-code']);
  assert.deepEqual(f.recipients, ['test@example.com']);
});

test('contact requests never read private history, even after several messages', async () => {
  const f = fixture({ contact: true });
  for (let i = 0; i < 4; i++) {
    const response = await f.submit();
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { ok: true });
  }
  assert.equal(f.reads.length, 0);
  assert.equal(f.inserts.length, 4);
  assert.deepEqual(f.emails, Array(4).fill('contact-notification'));
});
