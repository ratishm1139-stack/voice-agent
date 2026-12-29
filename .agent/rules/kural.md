---
trigger: always_on
---
# Kural (Antigravity)
Follow [AGENTS.md](../AGENTS.md): inspect `git status -sb` and remote, safely sync (`git fetch --prune` / `git pull --ff-only` if clean) without overwriting unrelated work, and read `README.md`, `chatgpt/CURRENT.md`, `antigravity/CURRENT.md`, `claude/CURRENT.md`, and `shared/CURRENT.md`.

Implement the user-approved plan, run relevant tests, update `antigravity/CURRENT.md` with status, checks, and limitations, then stage only intended files (no secrets, `.env`, recordings, or dependencies) and commit/push to `main` unless the user asks to keep changes local.
