# 021: Safe webhook retries

Owner: Axel
Areas: api
Issue: #35

## Why
Stripe, Braintree and Zettle deliver webhooks at least once and retry when we answer with an error. Our handlers already ignore a second copy of the same payment (the unique `paymentReferenceId`), but a retry can still lose data:
- The Stripe and Braintree handlers save the transaction first and match it afterwards. If matching fails, we answer 500, the provider retries, the retry hits the duplicate check and answers 200 without matching. The receipt never reaches the customer.
- If Stripe's card lookup fails for a moment, the Stripe handler carries on as if the card isn't linked. Without the metadata fallback it answers 200 and the purchase is dropped for good, when a retry would have worked.
- A failed push notification fails the whole request, although the match is already saved.
- Two deliveries racing each other can both try to attach the same receipt, and the loser crashes with a unique-constraint error.
- A 500 answer echoes the internal error message to an unauthenticated caller.

The strategy work says this is worth doing whatever the product direction ends up being, because every direction depends on payments and receipts arriving reliably.

## Goal
A webhook can be delivered any number of times, and fail at any step, without losing or duplicating a transaction or a match.

## Out of scope
- Storing every raw webhook event in its own table (an inbox/outbox). Worth it at scale, not for the pilot.
- Retrying push notifications. A missed push is logged; the receipt is still in the app.
- Real Zettle signature verification (still a known gap, see `zettleWebhook.js`).
- Amounts in öre: spec 020.

## Acceptance criteria
- **AC1**: Given a Stripe or Braintree payment whose transaction was saved but not matched (an earlier attempt failed), when the same webhook is delivered again, then matching runs again and the answer is 200 with `duplicate: true`. No second transaction is created.
- **AC2**: Given a duplicate delivery of a payment that is already matched, when it arrives, then nothing changes and the answer is 200 with `duplicate: true`.
- **AC3**: Given Stripe's card lookup fails with an error, when a `payment_intent.succeeded` webhook arrives, then no transaction is saved and the answer is 503, so Stripe retries.
- **AC4**: Given the push notification fails after a match is saved, when the webhook is handled, then the answer is still 200 and the match stays saved.
- **AC5**: Given the receipt or transaction was matched by another request in the meantime, when matching tries to attach it, then it gives up quietly (no match, no error) instead of crashing.
- **AC6**: When any webhook handler fails unexpectedly, then it answers 500 with a generic error and no internal error message.

## Data
No new personal data. The same transactions and receipts as today.

## Open questions
None.
