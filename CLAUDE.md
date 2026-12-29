# Kural (Claude)
Follow [AGENTS.md](./AGENTS.md): inspect `git status -sb` and remote, safely sync (`git fetch --prune` / `git pull --ff-only` if clean) without overwriting unrelated work, and read `README.md`, `chatgpt/CURRENT.md`, `antigravity/CURRENT.md`, `claude/CURRENT.md`, and `shared/CURRENT.md`.

Independently review and verify changes, record evidence, severity, reproduction, and untested items in `claude/CURRENT.md`, then stage only intended files (no secrets, `.env`, recordings, or dependencies) and commit/push to `main` unless the user asks to keep changes local.
