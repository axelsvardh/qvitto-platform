# 018: Plan

## Today
- The landing page is a design artifact only Axel can see. Nothing in the repo.
- `.github/workflows/deploy-staging.yml` publishes the customer app's web build to GitHub Pages at `/<repo>/`.

## Changes
1. **`apps/web/index.html`, `styles.css`**: the design as plain static HTML/CSS. The form is a Tally embed (`https://tally.so/widgets/embed.js`), with a consent line and policy link under it. Fonts are self-hosted in `apps/web/fonts/` (OFL), not loaded from Google. *(AC1, AC2, AC3, AC5)*
2. **`apps/web/integritet.html`**: the privacy policy in Swedish. *(AC4)*
3. **`apps/web/build.mjs`, `package.json`**: copies the public files to an output folder; `npm test` runs `node --test`. *(AC6)*
4. **`.github/workflows/deploy-staging.yml`**: builds the landing page into `site/`, the app with `EXPO_BASE_URL=/<repo>/app` into `site/app/`, and copies the app's `index.html` to `site/404.html` for deep links. *(AC6)*
5. **`.github/workflows/ci.yml`**: a `Web` job runs the page tests; `ready-for-review` waits for it.

## Tally form (Axel, in the Tally account)
- One question: email (type *Email*, required). Button text: "Ställ mig i kön". Thank-you text: "Du står i kön! Vi mejlar dig när Qvitto är redo att testa."
- Hidden fields, named exactly: `utm_source`, `utm_medium`, `utm_content`. The embed script forwards the page's query parameters into them ([Tally docs](https://developers.tally.so/widgets/embeds)).
- Webhook (spec 022): `https://<staging API>/api/waitlist/tally` with a signing secret.
- Settings: don't collect IP address or respondent tracking if Tally offers it.

## How the ACs are proven
- **AC1–AC5:** tests `AC1: ...` to `AC5: ...` in `apps/web/test/site.test.mjs`. AC5 checks the embed URL carries no query string of its own (which would replace the visitor's); the forwarding itself is Tally's and is checked by hand after deploy with `?utm_content=test`.
- **AC6:** test `AC6: the build copies exactly the public files`, plus the first `Deploy staging` run: `/` shows the landing page, `/app/` the customer app.

## Rollout and rollback
- Reaches GitHub Pages with the next green `main`. Before ads run: submit one test signup and check it in Tally and (with spec 022) in the database.
- The customer app's staging web URL moves from `/<repo>/` to `/<repo>/app/`.
- Rollback: revert the PR. The next deploy puts the app back at the root. Nothing else to undo.

## Risks
- The policy names processors and transfers; Axel confirms the Neon database region is in the EU before ads run.
- Tally can't be styled fully on the free plan, so the form looks a little different from the design.
- Unknown paths at the root load the customer app (the shared `404.html`), not a "not found" page. Acceptable for staging.
