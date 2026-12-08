# Tasks

The owner and Claude (on claude.ai) plan the work here. Claude Code carries it out. Same agreement as the backend repository.

- **A task** is `docs/tasks/NNN-slug.md`, or, inside a run, a step of `docs/BUILD_PLAN.md` together with the run file that names it.
- **A report** is `docs/reports/NNN-slug.md`, written by Claude Code at the end of the task.

## Index

| #   | Task                                                                   | Status      | PR  |
| --- | ---------------------------------------------------------------------- | ----------- | --- |
| 001 | W1 Foundation (BUILD_PLAN W1, [run](RUN-001-008.md))                   | done        | #1  |
| 002 | W2 Sign-in and account (BUILD_PLAN W2, [run](RUN-001-008.md))          | done        | #2  |
| 003 | W3 Browse and search (BUILD_PLAN W3, [run](RUN-001-008.md))            | done        | #3  |
| 004 | W4 Publishing (BUILD_PLAN W4, [run](RUN-001-008.md))                   | done        | #4  |
| 005 | W5 Requests (BUILD_PLAN W5, [run](RUN-001-008.md))                     | done        | #5  |
| 006 | W6 Bookings, urgent and reviews (BUILD_PLAN W6, [run](RUN-001-008.md)) | done        | #6  |
| 007 | W7 Notifications and PWA polish (BUILD_PLAN W7, [run](RUN-001-008.md)) | done        | #7  |
| 008 | W8 Release (BUILD_PLAN W8, [run](RUN-001-008.md))                      | done        | #8  |
| 009 | W9 Launch switches (BUILD_PLAN W9, [brief](009-launch-switches.md))    | review      |     |

Statuses: `planned`, `ready`, `in progress`, `review` (PR open, report written), `done` (merged), `dropped`.

## Doing a task

1. Read the brief (or the run file and the build plan step) and this file. If it depends on an unmerged task, stop and say so.
2. `git fetch origin`, then `git worktree add .worktrees/NNN-slug -b task/NNN-slug origin/main`. Work only there. Add `.worktrees/` to `.gitignore` if missing.
3. Expand the build plan step into **Acceptance** and **Verify** lines; set the task's row to `in progress`.
4. Do the work under `CLAUDE.md`.
5. Open the PR (title ending `(task NNN)`), wait for CI, fix what fails.
6. Write the report, set the row to `review` with the PR number.
7. End with three lines: the PR link, CI's state, the report's path.

**Backend changes** a task needs are made in the backend repository (`../awez-eh`) by that repository's rules (its own worktree, tests, PR), linked from the report and listed in `docs/BACKEND_REQUESTS.md`.

## Report template

```markdown
# Report NNN: <title>

- PR: #<n> (<link>). CI: green / red (why).
- Branch: task/NNN-slug. Commit: <sha>.

## What changed

Short bullets in the owner's terms: what a resident, a craftsman or an admin can now do.

## Screens

Screenshots at 390 px and 1280 px, Arabic.

## Decisions for the owner

Numbered: the choice, what was done meanwhile, the cost of each way. "None" if none.

## Backend changes

PRs opened in `awez-eh`, or "None".

## Verification

Tests added and their counts, `pnpm check`, the real run against the local backend, accessibility and performance numbers.

## Not done and follow-ups
```
