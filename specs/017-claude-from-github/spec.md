# 017: Start Claude from GitHub

Owner: Axel
Areas: infra
Issue: #24

## Why
Starting the next ticket means opening Claude Code on a computer. Axel reviews PRs on his phone through the GitHub app, but can't say "go" from there. The board and spec flow are ready for it; only the trigger is missing.

## Goal
Axel writes `@claude` in an issue or PR comment, from the phone or the web, and Claude works on it in GitHub Actions under the same rules as `CLAUDE.md`: implement the spec, run the tests, push a branch, and answer in the thread.

## Out of scope
- Automatic runs without a mention (no auto-review of every PR, no scheduled runs).
- A separate bot account for PR reviews (see issue #17).
- Letting Claude merge or deploy. It can't, and the workflow doesn't give it permission to.

## Acceptance criteria
- **AC1**: Given Axel comments `@claude ...` on an issue, PR or PR review, then a `Claude` workflow runs Claude Code on it and Claude answers in the thread.
- **AC2**: Given anyone other than the repo owner writes `@claude`, then the workflow doesn't run Claude (the repo is public, so strangers must not be able to spend the API budget or push branches).
- **AC3**: Given an issue is opened or assigned without `@claude`, then nothing runs.
- **AC4**: The job's token has only what it needs (contents, issues and pull requests write, actions read for CI logs, id-token for the app). No `workflows` permission, so Claude can't change CI.
- **AC5**: Claude's credential is a repo secret (`CLAUDE_CODE_OAUTH_TOKEN` or `ANTHROPIC_API_KEY`), never in the repo. If neither is set, the job fails with a message that says which to add.
- **AC6**: One run per issue or PR at a time, and a run stops after 60 minutes.

## Data
Issue and PR text is sent to Anthropic's API, as it already is when Claude works locally. No customer data is in issues.

## Open questions
None.
