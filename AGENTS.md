# Kural collaboration

Every AI working on Kural follows this shared workflow, subject to explicit user instructions and applicable safety/approval rules (which always take precedence). Not all tools will automatically obey or have git/network access.

## 1. Sync safely before starting
1. Inspect `git status -sb`, current branch, and `git remote -v`.
2. Run `git fetch --prune`. If the worktree is clean, fast-forward with `git pull --ff-only` to the shared branch (`main`).
3. Preserve unrelated local changes; never overwrite, reset, or discard them.
4. Read `README.md`, all role `CURRENT.md` files (`chatgpt/CURRENT.md`, `antigravity/CURRENT.md`, `claude/CURRENT.md`, and `shared/CURRENT.md`), and relevant code so plan, implementation, and review stay aligned.

## 2. Roles
- **ChatGPT**: plan in `chatgpt/CURRENT.md` with scope, acceptance criteria, risks, and next handoff.
- **Antigravity**: implement the agreed scope; report files changed, checks, failures, and gaps in `antigravity/CURRENT.md`.
- **Claude**: independently review and verify; record evidence, severity, reproduction, and untested items in `claude/CURRENT.md`. Do not silently mark a failure as passed.
- **Other AIs**: record status, checks, limitations, and next handoff in `shared/CURRENT.md`.

## 3. Complete, verify, and share work
1. Test what you change and review your diff.
2. Update only your role's `CURRENT.md` (or `shared/CURRENT.md` for other AIs) with date, revision/branch, concise status, checks run, limitations/untested items, and next handoff. Do not claim work was done merely because it is listed.
3. Stage only the task's intended files (`git add <files>`). Check for secrets, `.env`, recordings, logs, private user data, or dependencies—never commit or push them.
4. Commit and push completed, shareable work to the existing shared branch (`main`) so other agents can pull and continue (unless the user asked to keep changes local or approval rules require asking first).

## 4. Blockers and safety
- On merge conflict, dirty worktree, failed checks, non-fast-forward, missing access, or ambiguous changes: preserve work and report the blocker rather than force-pushing, resetting, or claiming success. Retry safely (e.g., `git pull --rebase` when clean) if possible.
- Keep demo catalog and delivery claims honest. Do not deploy, change permissions, install tools, or send data externally without appropriate authorization. Resolve disagreements with the user rather than guessing.
