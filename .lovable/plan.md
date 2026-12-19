# Restore Exclusive Code confirmation recovery safely

## Confirmed issue

The current `submit-waitlist` handler sends a confirmation link only after a fresh signup insert. Anonymous duplicate submissions return the same success without sending anything. The existing 13 signup tests pass and explicitly confirm this behavior. The offer dialog and expired-link page direct earlier signups to sign in instead.

This matches the reported recovery gap. It is also an intentional safeguard in AGENTS.md from the earlier security fixes: public duplicates must not email existing signups. Simply removing that safeguard could let strangers repeatedly send email to someone else's address. No application code or live records have been changed; the monitoring finding remains open.

## Proposed behavior

Allow anyone to request an email-ownership confirmation link for the address they enter, whether the signup is new or earlier. Only clicking the signed, unexpired link may issue or deliver an Exclusive Code. A public request must never expose signup status, reveal stored signup details, or create Stripe customers or promotions.

This deliberately changes the previous no-email-on-duplicate rule for confirmation emails only. Existing restrictions on direct code delivery remain.

## Implementation order

1. Verify the managed email service's idempotency and abuse protections before enabling repeat confirmation sends. Confirm how long duplicate send keys are retained and whether a later request can receive a genuinely fresh link. Do not assume the current permanent-looking `confirm-code-${row.id}` key supports recovery. If the available protections cannot safely support recovery, stop and present the remaining choice rather than opening unrestricted sending.
2. Refactor public signup handling so successful inserts and unique-email conflicts share the confirmation-email path. Build the link solely from the submitted normalized email, not a private-row lookup. Use neutral email wording rather than exposing a stored name. Preserve saved names, consent and existing codes on repeats.
3. Use an appropriately time-scoped, non-revealing send key based on the normalized address, applying the same policy to new and repeat requests. Ensure confirmation tokens remain valid for the verified delivery window, and later requests can obtain a fresh seven-day link.
4. Return equivalent public outcomes for new and repeat requests, including email-service failures. Do not delete existing signups or disclose whether an address already exists. Preserve verified-session direct delivery and existing single-code issuance.
5. Update the offer confirmation and expired-link instructions: visitors can return to the offer and request another confirmation email without creating an account. Keep the checklist funnel, pricing and checkout untouched.
6. Update AGENTS.md to permit public confirmation-link recovery while retaining the ban on unverified code issuance and private signup lookups.

## Verification

- Add tests for fresh and duplicate requests sending only a confirmation link, with identical public outcomes and no private reads, existing-row changes or Stripe issuance.
- Test earlier signups with and without a code, invalid or mismatched sessions, email-service failures, and fresh recovery tokens after the previous link expires.
- Retain tests rejecting forged, altered and expired tokens and verifying that confirmation delivers only to the proven address.
- Check actual managed-email deduplication semantics rather than relying solely on a mocked email sender.
- Run the signup suite and existing project tests; check the latest build result.
- Check the offer dialog and expired-link recovery navigation in the browser without submitting real addresses.
- Deploy the changed function after checks. Mark monitoring finding `cc6cefa6-1b61-5f19-a5b0-b2f033528390` fixed only after the recovery behavior is verified. Real inbox delivery requires a user-approved test address; do not create real signups or discounts without permission.

## Scope and trade-off

Only the Exclusive Code recovery flow and its supporting tests and architecture rule change. No other security findings are fixed or ignored.

Recovery by email inherently permits someone to request a confirmation message to an address they do not own. Ownership proof still prevents assigning discounts or accessing existing signup data. Safe repeat-email controls must be verified before this change goes live; identical on-screen responses alone do not solve unwanted-email abuse.
