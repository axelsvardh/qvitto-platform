# How a feature gets built

Every change goes through the same stations, in the same order. Each station has one owner and one thing that must be true before the work moves on. CI checks what it can, so the rules don't depend on anyone remembering them.

```
Idea ─▶ Spec draft ─▶ Ready ─▶ In progress ─▶ In review ─▶ Done ─▶ Staging
 Axel    Claude+Axel   Axel      Claude         Axel        merge    automatic
```

| Station (board column) | Who | What happens | Gate to move on |
|---|---|---|---|
| **Idea** | Axel | Open a "New spec" issue (or a one-liner on the board). | Worth doing soon. |
| **Spec draft** | Claude, Axel answers | Copy `specs/_template/` to `specs/NNN-name/`, fill in `spec.md`, `plan.md`, `tasks.md`. Add a row to `specs/BACKLOG.md`. | No open questions. Axel moves the card to **Ready**. |
| **Ready** | Axel | Order by `Priority`, then card order. | Claude takes the top card. |
| **In progress** | Claude | Branch `spec/NNN-name`. Work through `tasks.md` in order, one small commit per task, tick it off. Every AC gets a test named `ACn: ...`. | Lint and tests pass locally. |
| **In review** | Axel | PR `NNN: <title>` with `Closes #N`, using the PR template. CI and the Spec gate run; when CI is green, Axel gets a push on his phone. | Axel approves. Only Axel merges. |
| **Done** | automatic | The issue closes, the card moves. | — |
| **Staging** | automatic | `Deploy staging` runs after green CI on `main`: API to Render, web build to GitHub Pages. | `/health` reports the new commit. |

## Starting work from your phone
Write `@claude ...` in a comment on an issue or PR, in the GitHub app or on the web. For example, on a card in **Ready**: `@claude implement this spec`. Claude runs in GitHub Actions (`.github/workflows/claude.yml`), follows `CLAUDE.md`, pushes a branch and answers in the thread. Only the repo owner can trigger it.

## What CI checks on every PR
- **Customer app:** lint and tests (`.github/workflows/ci.yml`).
- **API:** tests.
- **Spec gate:** title is `NNN: ...`, `specs/NNN-*/` has `spec.md`, `plan.md` and `tasks.md`, the body says `Closes #N`, and it warns about ACs that no changed test names (`.github/workflows/spec-gate.yml`, logic in `tools/spec-gate/`).
- `main` only takes PRs that pass the required checks (the `Protect main` ruleset).

## Rules that keep it working
- **No spec, no PR.** A typo fix still needs a spec. For small housekeeping, add a tiny spec instead of a bypass.
- **One PR per spec, small commits.** Big specs get split into several specs, not one huge PR.
- **The spec wins.** If code and spec disagree, stop and ask, or change the spec in the same PR and say why.
- **Status lives on the board only.** Specs don't carry a `Status:` line, so it can't go stale.
- **Rollback is always open.** A `Revert "..."` PR and Dependabot PRs skip the spec rules. Every plan says what a revert doesn't undo.
- **Claude never merges, never touches production settings, and never commits secrets.**

## Where things live
- Rules for Claude: `CLAUDE.md`. Rules for the product: `specs/constitution.md`. Words: `specs/glossary.md`.
- Spec numbers and issues: `specs/BACKLOG.md`. Status and priority: the [Qvitto board](https://github.com/users/axelsvardh/projects/1).
