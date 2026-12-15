# 022: Keep waitlist signups in our database

Owner: Axel
Areas: api
Issue: #38

## Why
The waitlist form on the landing page (spec 018) saves signups in Tally. That's quick, but it leaves the list in a third-party tool, on a plan we don't control. If the test works, these people are our first users, so we want our own copy that survives leaving Tally.

## Goal
Every waitlist signup is also stored in our own database within minutes, exactly once, with no more personal data than the email.

## Out of scope
- Sending email to the waitlist (newsletter, launch mail). Its own spec when there's something to send.
- Automatic deletion after the retention period. Constitution §5 says retention gets its own spec; until then deletion is done by hand with the script below, and the privacy policy (spec 018) says how long we keep the list.
- Moving the waitlist off Tally. Tally stays the form and the first copy.

## Acceptance criteria
- **AC1**: Given a signed Tally `FORM_RESPONSE`, when it reaches `POST /api/waitlist/tally`, then one signup is saved with the email (trimmed, lower-case), the Tally response id, the submit time and the `utm_source`, `utm_medium` and `utm_content` hidden fields, and nothing else.
- **AC2**: A call without a valid `Tally-Signature`, or when `TALLY_SIGNING_SECRET` isn't set, saves nothing and answers 401 (or 503 when not configured).
- **AC3**: A retried delivery of the same response, or the same email signing up again, answers 200 and doesn't create a second row.
- **AC4**: A response without a valid email answers 422 and saves nothing.
- **AC5**: When the database fails, the answer is 500 with no internal details, so Tally retries (it retries five times over about 31 hours).
- **AC6**: A person can be deleted from the waitlist by email with `scripts/delete-waitlist-signup.js`.

## Data
- **Email address:** needed to tell people when they can try Qvitto. Legal basis: consent, given by signing up on the form under the privacy notice (spec 018).
- **Ad tags** (`utm_*`): which ad brought the signup. Not personal on their own.
- Not stored: name, IP address, Tally's respondent id, the page path.
- Where: the API's PostgreSQL database (Neon, EU) behind the API on Render (Frankfurt). Today that is the staging environment, so staging now holds real personal data. It must not be reset or re-seeded without exporting the waitlist first.

## Open questions
None. Retention and the controller's details are open questions of spec 018, because they go in the privacy policy.
