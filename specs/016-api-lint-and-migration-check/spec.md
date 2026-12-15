# 016: API lint, migration check and Dependabot

Owner: Axel
Areas: api, infra
Issue: #22

## Why
CI lints the customer app but not the API, so dead code and typos in the API only show up in review, if at all. Nothing checks the Prisma migrations before staging runs `prisma migrate deploy`, so a broken migration is found by a failed deploy. And nobody watches the dependencies: a security fix in Express or Prisma only lands when someone happens to update.

## Goal
Every PR lints the API, proves the migrations apply to an empty database and match `schema.prisma`, and dependency updates arrive as small weekly PRs that go through the same CI.

## Out of scope
- TypeScript for the API (constitution §7 says new code, not a rewrite).
- Formatting (Prettier). Lint finds bugs; formatting is taste and can come later.
- Auto-merging Dependabot PRs. Axel still merges.
- Testing migrations against a copy of staging data.

## Acceptance criteria
- **AC1**: Given a PR, then the `API` job runs `npm run lint` in `services/api` before the tests, and a lint error turns it red.
- **AC2**: Given a PR, then a `Migrations` job applies every migration to an empty Postgres with `prisma migrate deploy`, and a migration that fails turns it red.
- **AC3**: Given a PR where `schema.prisma` and the migrations disagree (drift), then the `Migrations` job is red and says how to fix it.
- **AC4**: `ready-for-review` waits for `Migrations` too.
- **AC5**: Dependabot opens weekly PRs for npm and GitHub Actions, with minor and patch updates grouped per ecosystem.
- **AC6**: The `Migrations` job uses only a throwaway database inside the job. No secrets are added.

## Data
None. The CI database is empty and thrown away.

## Open questions
None.
