# 022: Plan

## Today
No waitlist anywhere in the API. Tally (spec 018) can POST each response to a webhook URL, signed with a secret we choose: a base64 HMAC-SHA256 of the JSON body in the `Tally-Signature` header ([Tally docs](https://tally.so/help/webhooks)). Tally needs a 2xx within 10 seconds, otherwise it retries after 5 min, 30 min, 1 h, 6 h and 1 day, then emails the form owner.

## Changes
1. **`prisma/schema.prisma` + migration `20261215010000_waitlist_signups`**: new `WaitlistSignup` table, unique on `email` and on `tallyResponseId`. Additive only. *(AC1, AC3)*
2. **`src/api/waitlist.js`** (new): signature check (constant time; accepts the raw body or `JSON.stringify` of it, because Tally's own example signs the latter), `signupFromTally` keeps only email + utm tags, the handler, and `deleteWaitlistSignup`. *(AC1–AC6)*
3. **`src/app.js`**: `POST /api/waitlist/tally`, public by design (the signature is the authentication, constitution §3), with a raw body parser. *(AC1, AC2)*
4. **`scripts/delete-waitlist-signup.js`**: erasure on request. *(AC6)*
5. **`README.md`**: `TALLY_SIGNING_SECRET` in the env template.

## How the ACs are proven
- **AC1–AC6:** tests `AC1: ...` to `AC6: ...` in `services/api/test/waitlist.test.js`.
- Also checked by hand on Postgres 16: migrations apply to an empty database with no schema drift; a signed request saved one row, the same request again answered 200 `duplicate`, and the delete script removed it.

## Rollout and rollback
Steps for Axel after merge (nothing here can be done from a PR):
1. In Render, add `TALLY_SIGNING_SECRET` (generate with `openssl rand -hex 32`).
2. In the Tally form: Integrations → Webhooks → URL `https://<staging API>/api/waitlist/tally`, and the same signing secret.
3. Submit one test signup and check the webhook's event log in Tally shows 201. The first call may take longer than 10 s while the free Render instance wakes up; Tally's retry 5 minutes later covers that.

Rollback: revert the PR. The migration only adds a table, so the old code runs with it in place. To remove the data too, drop the table in a follow-up migration (export it first).

**Deleting a person** (when someone asks): run `DATABASE_URL=... node scripts/delete-waitlist-signup.js <email>` against staging, and delete their response in Tally under the form's Submissions.

## Risks
- Real emails on the staging database: anyone with staging DB access can read them, and a reset would lose them. Mitigation: Tally keeps the first copy, and resetting staging needs an export first (Data section of the spec).
- Signature format unconfirmed against a live delivery. Step 3 of the rollout checks it; if it fails, the 401s show in Tally's event log and Tally keeps the data.
