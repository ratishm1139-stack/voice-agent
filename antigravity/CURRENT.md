# Antigravity - implementation
Updated 2026-12-30 | Status: implemented, awaiting Claude verification

## Completed
- Cost controls: [tts-cache.js](../tts-cache.js) (`TtsCache`), [conversation.js](../conversation.js) (`MAX_HISTORY_MESSAGES = 12`, `max_tokens = 220`), [server.js](../server.js) (`createApp`, `5 MB` upload cap, `512`-byte min audio check, early `loadLlmConfig()`, `TtsCache` integration, `finally` cleanup), [public/index.html](../public/index.html) (`isSending` guard, `30s` max recording, `1024`-byte min payload check).
- Tests: [server.test.js](../server.test.js) (7 mocked HTTP route tests) + [conversation.test.js](../conversation.test.js) (11 mocked tests) — 18/18 passed on Node `v24.14.0`.
- Docs: [COST_AND_EVAL.md](../COST_AND_EVAL.md) and [README.md](../README.md).
- Prior work: Refined [conversation.js](../conversation.js) prompt/guardrails (natural Tamil/English/Tanglish, no numbered lists, off-topic redirection) and documented shared git workflow in [AGENTS.md](../AGENTS.md).
- Untested: Live STT/LLM/TTS calls, browser mic/playback audibility (two live voice turns completed without visible errors, but audibility and cache hit rates remain unverified).

## Assigned Task (Next)
- **Deliverables**: Investigate and implement measured cost savings (e.g., conservative acoustic silence/VAD gating if safe, or prompt-token trimming) with mock-only unit/HTTP tests, and address open findings from [claude/CURRENT.md](../claude/CURRENT.md).
- **Dependencies**: ChatGPT's evaluation criteria and updated pricing check; Claude's review of current cost controls.
- **Acceptance criteria**: All mocked tests pass; Simran (`bulbul:v3`), STT (`saaras:v4`), and honest demo limits preserved; no `.env` or live API calls in tests.
