# 016: Plan

## Today
- `services/api` has Vitest tests but no lint.
- `schema.prisma` and the migrations have drifted: the `Receipt.transactionId` foreign key is `ON DELETE RESTRICT` in the database (from the init migration), but the schema's optional relation defaults to `SET NULL`. The next `prisma migrate dev` would quietly add a migration that changes delete behaviour.
- There is no `.github/dependabot.yml`.

## Changes
1. **`services/api/eslint.config.js`**: ESLint 10 flat config, `@eslint/js` recommended, Node globals. `no-irregular-whitespace` skips comments and template strings, because Swedish text uses a narrow no-break space before "SEK". *(AC1)*
2. **`services/api/package.json`**: `lint` script, and `eslint`, `@eslint/js`, `globals` as dev dependencies. *(AC1)*
3. **Lint fixes**: two useless `= null` initialisations in `src/api/matchingService.js`. No behaviour change. *(AC1)*
4. **Drift fix**: `onDelete: Restrict` on `Receipt.transaction` in `schema.prisma`, so the schema says what the database already does. No migration and no behaviour change. Whether deleting a transaction should unlink its receipt is a product decision for a later spec. *(AC3)*
5. **`.github/workflows/ci.yml`**: a lint step in `api`. A new `migrations` job with a `postgres:16` service that runs `prisma migrate deploy` and then `prisma migrate diff --from-migrations ... --to-schema-datamodel ... --exit-code` against a shadow database. `ready-for-review` needs it. *(AC1–AC4, AC6)*
6. **`.github/dependabot.yml`**: npm (root, covers the workspaces) and github-actions, weekly on Monday, Stockholm time, minor and patch grouped. *(AC5)*

## How the ACs are proven
- **AC1:** this PR's `API` run shows the lint step. Locally, the lint found 9 errors before the fixes.
- **AC2, AC3:** this PR's `Migrations` run is green. Locally, against Postgres 16, the diff found the drift above (exit 2), and after the schema fix it reports "No difference detected".
- **AC4, AC6:** read `ci.yml`.
- **AC5:** the first Dependabot PRs after merge.

## Rollout and rollback
- After merge, Axel adds `Migrations` as a required check in the `Protect main` ruleset.
- Rollback: revert the PR. Nothing in the database changes.

## Risks
- **Dependabot noise.** At most 5 open npm PRs, and minor and patch come as one PR. If it's still too much, switch to monthly.
- **Expo pins.** Dependabot may suggest versions that Expo 54 doesn't support. Close those; `npx expo install --fix` is the source of truth for the customer app.
