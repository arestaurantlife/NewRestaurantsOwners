type Sub = { id: string; cancel_at_period_end: boolean; schedule?: string | { id: string } | null };

type StripeLike<T> = {
  subscriptions: { update: (id: string, params: { cancel_at_period_end: boolean }) => Promise<T> };
  subscriptionSchedules: { release: (id: string) => Promise<unknown> };
};

/**
 * Ends a subscription at the close of the paid period. A downgrade booked in the billing portal
 * attaches a schedule that blocks direct cancellation, so it is released (dropping the change) first.
 */
export async function cancelAtPeriodEnd<T extends Sub>(stripe: StripeLike<T>, sub: T): Promise<T> {
  if (sub.cancel_at_period_end) return sub;
  const schedule = typeof sub.schedule === "string" ? sub.schedule : sub.schedule?.id;
  if (schedule) await stripe.subscriptionSchedules.release(schedule);
  return stripe.subscriptions.update(sub.id, { cancel_at_period_end: true });
}
