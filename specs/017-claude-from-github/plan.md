# 017: Plan

## Today
- Claude only runs from Claude Code (local or cloud). `CLAUDE.md` already has every rule it needs.
- The Claude GitHub App is installed on the repo (2026-12-15).

## Changes
1. **`.github/workflows/claude.yml`**, based on the official `anthropics/claude-code-action@v1` example:
   - **Triggers:** `issue_comment`, `pull_request_review_comment`, `pull_request_review` (submitted) and `issues` (opened, assigned). *(AC1)*
   - **Guard:** the job runs only when the text contains `@claude` **and** `github.actor == github.repository_owner`. *(AC2, AC3)*
   - **Permissions:** `contents: write`, `pull-requests: write`, `issues: write`, `actions: read`, `id-token: write`. Nothing else. *(AC4)*
   - **Credential check:** a first step fails with "Add the CLAUDE_CODE_OAUTH_TOKEN or ANTHROPIC_API_KEY secret" when both are empty. *(AC5)*
   - **Concurrency:** group per issue or PR number, no cancel (don't kill a run halfway through a push). `timeout-minutes: 60`. *(AC6)*
2. **`docs/factory.md`**: add the phone trigger to the loop.

## How the ACs are proven
- **AC1:** after merge, Axel comments `@claude summarise this issue` on a test issue and Claude answers.
- **AC2:** the `if:` guard in `claude.yml`. A comment from another account shows the run as skipped.
- **AC3–AC6:** read `claude.yml`.

## Rollout and rollback
- Axel adds one secret (Settings → Secrets and variables → Actions):
  - `CLAUDE_CODE_OAUTH_TOKEN` from `claude setup-token` (uses a Claude subscription), or
  - `ANTHROPIC_API_KEY` from the Anthropic Console (pay per use).
- Rollback: revert the PR, or delete the secret to switch it off at once.

## Risks
- **Cost.** Every mention is a full Claude run. Only the owner can trigger it, and there's a 60-minute cap.
- **Prompt injection from issue text.** Only the owner can trigger it, and Claude can't change workflows or merge, so the worst case is a bad branch that CI and review catch.
