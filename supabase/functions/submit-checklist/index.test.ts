import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';
import { z } from 'zod';

// Execute the real handler with an insert-only database double. Any attempt
// to select/filter a pre-existing row fails, rather than silently passing.
function handlerFixture(error: { code: string } | null = null) {
  const inserts: Record<string, unknown>[] = [];
  const notifications: unknown[][] = [];
  let handler: ((request: Request) => Promise<Response>) | undefined;
  const source = readFileSync(new URL('./index.ts', import.meta.url), 'utf8');
  const code = ts.transpileModule(source, { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
  } }).outputText;
  runInNewContext(code, {
    exports: {}, Response, console,
    Deno: {
      env: { get: () => 'test-only' },
      serve: (callback: typeof handler) => { handler = callback; },
    },
    require: (name: string) => {
      if (name.endsWith('/cors')) return { corsHeaders: {} };
      if (name.includes('supabase-js')) return { createClient: () => ({
        from: (table: string) => {
          assert.equal(table, 'lead_magnet_signups');
          return { insert: (row: Record<string, unknown>) => {
            inserts.push(row);
            return { select: (columns: string) => {
              assert.equal(columns, 'id');
              return { single: async () => ({ data: error ? null : { id: 'new-row' }, error }) };
            } };
          } };
        },
      }) };
      if (name.includes('zod')) return { z };
      if (name.includes('send-email')) return { sendTemplateEmail: async (...args: unknown[]) => { notifications.push(args); } };
      if (name.includes('public-request-limit')) return { createPublicRequestLimiter: () => () => false };
      throw new Error(`Unexpected dependency: ${name}`);
    },
  });
  return { inserts, notifications, submit: async () => {
    assert.ok(handler);
    return handler(new Request('https://example.com/submit-checklist', {
      method: 'POST', body: JSON.stringify({ firstName: 'Test', email: 'TEST@example.com', marketingConsent: false }),
    }));
  } };
}

test('new checklist capture inserts normalized email without a prior-row read', async () => {
  const fixture = handlerFixture();
  const response = await fixture.submit();
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true });
  assert.equal(fixture.inserts.length, 1);
  assert.equal(fixture.inserts[0].email, 'test@example.com');
  assert.equal(fixture.notifications.length, 1);
});

test('duplicate email has identical success without reading, updating or notifying again', async () => {
  const fresh = await handlerFixture().submit();
  const duplicate = handlerFixture({ code: '23505' });
  const response = await duplicate.submit();
  assert.equal(response.status, fresh.status);
  assert.equal(await response.text(), await fresh.text());
  assert.equal(duplicate.inserts.length, 1);
  assert.equal(duplicate.notifications.length, 0);
});

test('other insert errors do not masquerade as a saved signup', async () => {
  const fixture = handlerFixture({ code: '08006' });
  const response = await fixture.submit();
  assert.equal(response.status, 500);
  assert.equal(fixture.notifications.length, 0);
  assert.deepEqual(await response.json(), { error: 'Could not save your request. Please try again.' });
});