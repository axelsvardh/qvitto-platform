# 021: Plan

## Today
- `services/api/src/api/stripeWebhook.js` and `braintreeWebhook.js`: create the transaction, then call `attemptMatchForTransaction`. A `P2002` (duplicate `paymentReferenceId`) answers 200 `duplicate: true` and stops. Any other error answers 500 with `err.message`.
- `stripeWebhook.js`: a failed `paymentMethods.retrieve` is logged and swallowed, then the metadata fallback is tried.
- `zettleWebhook.js`: one nested write creates transaction and receipt together, so it's already atomic. It answers 500 with `err.message`.
- `matchingService.js`: `prisma.receipt.update` sets `transactionId`, which is `@unique`, then `notifyMatch` sends the push. Both errors bubble up.

## Changes
1. **`matchingService.js`**: the update only attaches a receipt whose `transactionId` is still null (`updateMany` with that condition), and a `P2002` or zero updated rows means another request won, so it returns null. `notifyMatch` failures are logged, not thrown. *(AC4, AC5)*
2. **`stripeWebhook.js`, `braintreeWebhook.js`**: on `P2002`, load the existing transaction by `paymentReferenceId` with its receipt. If it has no receipt, run matching again. Answer 200 `duplicate: true`. *(AC1, AC2)*
3. **`stripeWebhook.js`**: a failed card lookup answers 503 before anything is saved. *(AC3)*
4. **All three webhook handlers**: the catch-all logs the error with the provider's event or payment id and answers 500 `{ error: "Internal error" }`. *(AC6)*

## How the ACs are proven
- Tests in `services/api/test/webhooks.test.js`, one per AC, named `AC1: ...` to `AC6: ...`. Prisma, Stripe, Braintree and the push call are faked, like `hardening.test.js` does, so no database or provider account is needed.

## Rollout and rollback
- No migration, no new env vars. Reaches staging with the next green `main`.
- Rollback: revert the PR. Nothing else to undo.

## Risks
- AC3 makes a Stripe API outage delay transactions instead of dropping or misattributing them. Stripe retries for up to three days, so that's the safer failure.
- Re-running matching on a duplicate can match a receipt that arrived after the first attempt. That's the correct result, just later.
