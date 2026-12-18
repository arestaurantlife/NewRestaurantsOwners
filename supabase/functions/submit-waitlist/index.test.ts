import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';
import { z } from 'zod';
import * as confirmToken from './confirm-token.ts';

function fixture(options: { duplicate?: boolean; missingRow?: boolean; existingCode?: boolean; sendFails?: boolean; user?: { email: string; email_confirmed_at?: string }; invalidToken?: boolean; contact?: boolean } = {}) {
  let handler: (req: Request) => Promise<Response>;
  const reads: string[] = [], deletes: string[] = [], links: string[] = [], updates: unknown[] = [], emails: string[] = [], issues: unknown[] = [], inserts: any[] = [], recipients: string[] = [], claims: string[] = [];
  const source = readFileSync(new URL(options.contact ? '../submit-contact/index.ts' : './index.ts', import.meta.url), 'utf8');
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  runInNewContext(code, {
    exports: {}, Response, console, crypto, TextEncoder,
    Deno: { env: { get: () => 'test-only' }, serve: (fn: typeof handler) => { handler = fn; } },
    require: (name: string) => {
      if (name.endsWith('/cors')) return { corsHeaders: {} };
      if (name.includes('zod')) return { z };
      if (name.includes('confirm-token')) return confirmToken;
      if (name.includes('public-request-limit')) return { createPublicRequestLimiter: () => () => false };
      if (name.includes('send-email')) return { sendTemplateEmail: async (template: string, to: string, opts?: { templateData?: { confirmUrl?: string } }) => { if (options.sendFails) throw new Error('send failed'); emails.push(template); recipients.push(to); if (opts?.templateData?.confirmUrl) links.push(opts.templateData.confirmUrl); } };
      if (name.includes('exclusive-code')) return { issueExclusiveCode: async (_key: string, signup: unknown) => { issues.push(signup); return { code: 'NRO30-ABCDEFGH', promotionCodeId: 'promo-test' }; } };
      if (name.includes('supabase-js')) return { createClient: () => ({
        auth: { getUser: async () => ({ data: { user: options.user }, error: options.invalidToken ? new Error('invalid') : null }) },
        from: () => ({
          insert: (row: unknown) => { inserts.push(row); return { select: (columns: string) => { assert.equal(columns, 'id'); return { single: async () => ({ data: options.duplicate ? null : { id: 'new-row' }, error: options.duplicate ? { code: '23505' } : null }) }; } }; },
          select: (columns: string) => { assert.equal(columns, 'id,name,promo_code'); return { eq: (_column: string, email: string) => { reads.push(email); return { maybeSingle: async () => ({ data: options.missingRow ? null : { id: 'existing-row', name: 'Original', promo_code: options.existingCode === false ? null : 'NRO30-EXISTING' } }) }; } }; },
          delete: () => ({ eq: async (_column: string, id: string) => { deletes.push(id); return { error: null }; } }),
          update: (value: unknown) => { updates.push(value); return { eq: (_column: string, match: string) => ({
            then: (resolve: (v: unknown) => void) => resolve({ error: null }),
            is: () => { claims.push(match); return { select: async () => ({ data: [] }) }; },
          }) }; },
        }),
      }) };
      throw new Error(`Unexpected dependency ${name}`);
    },
  });
  const post = (body: unknown) => handler(new Request('https://example.com/signup', { method: 'POST', body: JSON.stringify(body) }));
  return { reads, deletes, links, updates, emails, issues, inserts, recipients, claims, confirm: (token: string) => post({ confirmToken: token }), submit: async (token?: string) => handler(new Request('https://example.com/signup', {
    method: 'POST', headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: JSON.stringify(options.contact ? { name: 'Test', email: 'test@example.com', message: 'Security regression test' } : { name: 'Test', email: 'TEST@example.com', marketingConsent: true }),
  })) };
}

test('new signup only saves the request and emails a confirmation link: no code, no update, no private read', async () => {
  const f = fixture();
  assert.equal((await f.submit()).status, 200);
  assert.equal(f.inserts[0].email, 'test@example.com');
  assert.equal(f.reads.length + f.issues.length + f.updates.length, 0);
  assert.deepEqual(f.emails, ['confirm-exclusive-code']);
  assert.deepEqual(f.recipients, ['test@example.com']);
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

test('when the confirmation email cannot be sent, the new request is removed so the visitor can retry', async () => {
  const f = fixture({ sendFails: true });
  assert.equal((await f.submit()).status, 503);
  assert.deepEqual(f.deletes, ['new-row']);
  assert.equal(f.issues.length, 0);
});

test('duplicate whose code was already emailed gets identical success with no read, update, issuance or email', async () => {
  const fresh = await fixture().submit();
  const f = fixture({ duplicate: true });
  const response = await f.submit();
  assert.equal(response.status, fresh.status);
  assert.equal(await response.text(), await fresh.text());
  assert.equal(f.claims.length + f.reads.length + f.issues.length + f.emails.length, 0);
});

test('anonymous repeat cannot trigger a first code email to an earlier signup', async () => {
  const fresh = await fixture().submit();
  const f = fixture({ duplicate: true, existingCode: false });
  const response = await f.submit();
  assert.equal(response.status, fresh.status);
  assert.equal(await response.text(), await fresh.text());
  assert.equal(f.claims.length + f.reads.length + f.issues.length + f.emails.length, 0);
});

for (const [label, options] of [
  ['invalid token', { invalidToken: true }],
  ['different email', { user: { email: 'other@example.com', email_confirmed_at: '2026-12-15' } }],
  ['unconfirmed email', { user: { email: 'test@example.com' } }],
] as const) test(`duplicate with ${label} is treated like an anonymous one`, async () => {
  const f = fixture({ duplicate: true, ...options });
  assert.deepEqual(await (await f.submit('test-token')).json(), { ok: true });
  assert.equal(f.claims.length + f.reads.length + f.issues.length + f.emails.length, 0);
});

test('verified email owner can resend the existing code without issuing a new one', async () => {
  const f = fixture({ duplicate: true, user: { email: 'TEST@example.com', email_confirmed_at: '2026-12-15' } });
  assert.equal((await f.submit('test-token')).status, 200);
  assert.deepEqual(f.reads, ['test@example.com']);
  assert.deepEqual(f.emails, ['exclusive-code']);
  assert.equal(f.issues.length, 0);
  assert.equal(f.updates.length, 1);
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
