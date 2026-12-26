import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cancelAtPeriodEnd } from './cancel.ts';

test('a member with a booked downgrade can still cancel', async () => {
  let scheduled = true;
  const stripe = {
    subscriptionSchedules: { release: async (id: string) => { assert.equal(id, 'sched_1'); scheduled = false; } },
    subscriptions: {
      // Stripe refuses to change cancellation while a schedule manages the subscription.
      update: async (id: string, params: { cancel_at_period_end: boolean }) => {
        if (scheduled) throw new Error('subscription is managed by a schedule');
        return { id, schedule: null, ...params };
      },
    },
  };
  const updated = await cancelAtPeriodEnd(stripe, { id: 'sub_1', cancel_at_period_end: false, schedule: 'sched_1' });
  assert.equal(updated.cancel_at_period_end, true);
});
