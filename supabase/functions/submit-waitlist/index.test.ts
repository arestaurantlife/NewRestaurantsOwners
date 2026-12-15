import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';
import { z } from 'zod';

function fixture(options: { duplicate?: boolean; pending?: boolean; sendFails?: boolean; user?: { email: string; email_confirmed_at?: string }; invalidToken?: boolean; contact?: boolean } = {}) {
  let handler: (req: Request) => Promise<Response>;
  const reads: string[] = [], updates: unknown[] = [], emails: string[] = [], issues: unknown[] = [], inserts: any[] = [], recipients: string[] = [], claims: string[] = [];
  const source = readFileSync(new URL(options.contact ? '../submit-contact/index.ts' : './index.ts', import.meta.url), 'utf8');
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  runInNewContext(code, {
    exports: {}, Response, console, crypto, TextEncoder,
    Deno: { env: { get: () => 'test-only' }, serve: (fn: typeof handler) => { handler = fn; } },
    require: (name: string) => {
      if (name.endsWith('/cors')) return { corsHeaders: {} };
      if (name.includes('zod')) return { z };
      if (name.includes('public-request-limit')) return { createPublicRequestLimiter: () => () => false };
      if (name.includes('send-email')) return { sendTemplateEmail: async (template: string, to: string) => { if (options.sendFails) throw new Error('send failed'); emails.push(template); recipients.push(to); } };
      if (name.includes('exclusive-code')) return { issueExclusiveCode: async (_key: string, signup: unknown) => { issues.push(signup); return { code: 'NRO30-ABCDEFGH', promotionCodeId: 'promo-test' }; } };
      if (name.includes('supabase-js')) return { createClient: () => ({
        auth: { getUser: async () => ({ data: { user: options.user }, error: options.invalidToken ? new Error('invalid') : null }) },
        from: () => ({
          insert: (row: unknown) => { inserts.push(row); return { select: (columns: string) => { assert.equal(columns, 'id'); return { single: async () => ({ data: options.duplicate ? null : { id: 'new-row' }, error: options.duplicate ? { code: '23505' } : null }) }; } }; },
          select: (columns: string) => { assert.equal(columns, 'id,name,promo_code'); return { eq: (_column: string, email: string) => { reads.push(email); return { maybeSingle: async () => ({ data: { id: 'existing-row', name: 'Original', promo_code: 'NRO30-EXISTING' } }) }; } }; },
          update: (value: unknown) => { updates.push(value); return { eq: (_column: string, match: string) => ({
            then: (resolve: (v: unknown) => void) => resolve({ error: null }),
            is: (column: string, expected: null) => { assert.equal(column, 'promo_code_sent_at'); assert.equal(expected, null); claims.push(match); return { select: async (columns: string) => { assert.equal(columns, 'id,name,promo_code'); return { data: options.pending ? [{ id: 'earlier-row', name: 'Earlier', promo_code: null }] : [] }; } }; },
          }) }; },
        }),
      }) };
      throw new Error(`Unexpected dependency ${name}`);
    },
  });
  return { reads, updates, emails, issues, inserts, recipients, claims, submit: async (token?: string) => handler(new Request('https://example.com/signup', {
    method: 'POST', headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: JSON.stringify(options.contact ? { name: 'Test', email: 'test@example.com', message: 'Security regression test' } : { name: 'Test', email: 'TEST@example.com', marketingConsent: true }),
  })) };
}

test('new code signup issues and emails one code without looking up private rows', async () => {
  const f = fixture();
  assert.equal((await f.submit()).status, 200);
  assert.equal(f.inserts[0].email, 'test@example.com');
  assert.equal(f.reads.length, 0);
  assert.equal(f.issues.length, 1);
  assert.deepEqual(f.emails, ['exclusive-code', 'waitlist-notification']);
});

test('duplicate whose code was already emailed gets identical success with no read, issuance or email', async () => {
  const fresh = await fixture().submit();
  const f = fixture({ duplicate: true });
  const response = await f.submit();
  assert.equal(response.status, fresh.status);
  assert.equal(await response.text(), await fresh.text());
  assert.deepEqual(f.claims, ['test@example.com']);
  assert.equal(f.reads.length + f.issues.length + f.emails.length, 0);
});

test('earlier signup without a code is issued one and emailed at its own address, with the same response', async () => {
  const fresh = await fixture().submit();
  const f = fixture({ duplicate: true, pending: true });
  const response = await f.submit();
  assert.equal(response.status, fresh.status);
  assert.equal(await response.text(), await fresh.text());
  assert.equal(f.reads.length, 0);
  assert.equal(JSON.stringify(f.issues), JSON.stringify([{ id: 'earlier-row', email: 'test@example.com', name: 'Earlier' }]));
  assert.deepEqual(f.emails, ['exclusive-code']); // no owner notification for a repeat
  assert.deepEqual(f.recipients, ['test@example.com']);
});

test('a failed email to an earlier signup releases the claim and still answers the same', async () => {
  const f = fixture({ duplicate: true, pending: true, sendFails: true });
  assert.deepEqual(await (await f.submit()).json(), { ok: true });
  assert.equal(JSON.stringify(f.updates.at(-1)), JSON.stringify({ promo_code_sent_at: null }));
});

for (const [label, options] of [
  ['invalid token', { invalidToken: true }],
  ['different email', { user: { email: 'other@example.com', email_confirmed_at: '2026-12-15' } }],
  ['unconfirmed email', { user: { email: 'test@example.com' } }],
] as const) test(`duplicate with ${label} is treated like an anonymous one`, async () => {
  const f = fixture({ duplicate: true, ...options });
  assert.deepEqual(await (await f.submit('test-token')).json(), { ok: true });
  assert.equal(f.reads.length + f.issues.length + f.emails.length, 0);
});

test('verified email owner can resend the existing code without issuing a new one', async () => {
  const f = fixture({ duplicate: true, user: { email: 'TEST@example.com', email_confirmed_at: '2026-12-15' } });
  assert.equal((await f.submit('test-token')).status, 200);
  assert.deepEqual(f.reads, ['test@example.com']);
  assert.deepEqual(f.emails, ['exclusive-code']);
  assert.equal(f.issues.length, 0);
  assert.equal(f.updates.length, 1);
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
