# NNN: <Spec title>

Owner: Axel
Areas: <customer | business | web | api | infra>
Issue: #N

<!-- Status lives on the board, not here. Copy this folder to specs/NNN-short-name/ and fill it in. -->

## Why
What's wrong today, and who feels it. Link the screen, ticket or incident if there is one.

## Goal
One or two sentences: what is true when this is done.

## Out of scope
- What this spec deliberately does not do, and where it goes instead (another spec, later).

## Acceptance criteria
Each AC is one observable behaviour. Each becomes at least one test named `ACn: ...`.
If an AC can't be a test (infra, a manual check), say how it's proven in `plan.md`.

- **AC1**: Given <state>, when <action>, then <result>.
- **AC2**: ...

## Data
Which personal data this touches, and why it's needed (constitution §5). "None" is a valid answer.

## Open questions
Numbered. The spec can't move to **Ready** while any are open.
