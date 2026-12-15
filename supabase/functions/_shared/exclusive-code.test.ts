import { test } from 'node:test';
import assert from 'node:assert/strict';
import { issueExclusiveCode, newExclusiveCode, promotionCodeParams } from './exclusive-code.ts';

test('every Exclusive Code is single-use, for new subscribers only, and locked to the signup email', () => {
  const p = promotionCodeParams('NRO30-ABCDEFGH', 'cus_123', 'signup-1');
  assert.equal(p.get('coupon'), 'nro_first_month_30');
  assert.equal(p.get('max_redemptions'), '1');
  assert.equal(p.get('restrictions[first_time_transaction]'), 'true');
  assert.equal(p.get('customer'), 'cus_123');
});

test('codes are unique per signup and easy to type', () => {
  const a = newExclusiveCode(), b = newExclusiveCode();
  assert.match(a, /^NRO30-[A-HJ-NP-Z2-9]{8}$/);
  assert.notEqual(a, b);
});

test('the code is issued to the existing Stripe customer for that email, or a new one', async () => {
  for (const existing of [true, false]) {
    const calls: string[] = [];
    const fake = (async (url: string, init: RequestInit) => {
      calls.push(`${init.method} ${new URL(url).pathname}`);
      const body = init.method === 'GET' ? { data: existing ? [{ id: 'cus_old' }] : [] }
        : url.endsWith('/customers') ? { id: 'cus_new' }
        : { id: 'promo_1', code: (init.body as URLSearchParams).get('code'), customer: (init.body as URLSearchParams).get('customer') };
      return new Response(JSON.stringify(body));
    }) as unknown as typeof fetch;
    const out = await issueExclusiveCode('sk_test', { id: 's1', email: 'a@b.co', name: 'A' }, fake);
    assert.equal(out.promotionCodeId, 'promo_1');
    assert.equal(calls.includes('POST /v1/customers'), !existing);
  }
});
