# 018: Waitlist landing page goes live

Owner: Axel
Areas: web, infra
Issue: #32

## Why
Before building more of the consumer app, we test demand (spec 019): ads send people to a landing page with a waitlist. The page exists only as a design. Its form saves nothing, and the price line and privacy-policy link are placeholders. Because it collects email addresses, it needs a GDPR-sound privacy policy before any ad runs.

## Goal
A public landing page where a visitor can join the waitlist, read what it costs, and read a privacy policy that covers everything we do with their email.

## Out of scope
- Storing signups in our own database: spec 022.
- The ads and the survey: spec 019.
- Analytics, a tracking pixel or a cookie banner. Ad results are counted with `utm_*` tags saved with each signup, so no cookies are needed.
- A custom domain (open question 2 decides whether it comes now).

## Acceptance criteria
- **AC1**: The waitlist form is the Tally form embedded on the page, and visitors without JavaScript get a link to it.
- **AC2**: The page loads nothing from third parties except Tally: fonts are self-hosted, and there are no trackers.
- **AC3**: No placeholder is left. The price answer says it's free during the test and that the price is announced before anything costs money.
- **AC4**: The privacy policy names the controller and a contact address, and covers purpose, legal basis, retention, processors, transfers outside the EU, cookies, the visitor's rights and the right to complain to IMY. It's linked next to the form and in the footer.
- **AC5**: A visitor's `utm_source`, `utm_medium` and `utm_content` reach the form's hidden fields.
- **AC6**: The staging deploy publishes the landing page at the site root and moves the customer app's web build to `/app/`.

## Data
- Email address and `utm_*` tags, collected by the Tally form (stored by Tally in the EU, and copied to our database by spec 022). Purpose, basis and retention are in the privacy policy.
- The page itself sets no cookies. GitHub Pages logs visitors' IP addresses as any web host does.

## Open questions
1. **Controller and contact.** Who is the data controller: Axel as a private person, or a company (name and org number)? Which contact email goes in the policy? The repo is public, so a role address is better than a personal one.
2. **Where the page lives.** GitHub Pages at `axelsvardh.github.io/qvitto-platform/`, or a domain Axel owns (e.g. qvitto.se) pointed at it?
3. **Tally form id.** Axel creates the form in his Tally account (see plan), and its id goes into `index.html`.
4. **Retention.** The draft policy says: until launch and your invite, at most 12 months after signing up, and deletion within 30 days on request. OK?
