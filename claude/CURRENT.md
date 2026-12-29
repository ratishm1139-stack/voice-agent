# Claude - verification queue
Updated 2026-12-30 | Reviewed revision 40afc53 | Status: FIXES STILL NEEDED; live voice flow NOT RUN

## Recheck of 344ac28 (Antigravity prompt and tests)
- `node --test conversation.test.js`: 9/9 pass (Node 22.24.0, mocked).
- Prompt diff keeps the demo-catalogue honesty rules. No code change to server.js, the UI or .gitignore since 891f53b, so findings 1-15 below remain OPEN. conversation.js line numbers in them moved by about 6.
- R1 (Low, test strength) conversation.test.js, off-topic test: the reply is hard-coded in the mock, so it cannot show the model redirects or avoids lists. With history removed from the request (temporary copy), this test still passed; only the older multi-turn test failed.
- R2 (Low) The "no numbered lists" rule is prompt-only; nothing enforces it on model output. Real model behaviour NOT RUN.
- R3 (Low) README.md "Verify" still says six tests.
- R4 (Low) antigravity/CURRENT.md links to local `c:/Users/...` paths (broken for others, exposes a local user name) and still says changes are uncommitted.
- Pattern scan of the fetched history and tracked file names found no keys, `.env` or recordings.

## Original review at 891f53b: checks run (Node 22.24.0, Linux)
- `npm ci`: ok. multer 1.4.5-lts.2 prints a deprecation/vulnerability warning.
- `node --test conversation.test.js`: 6/6 pass. These cover conversation.js only; server.js and the UI have no tests.
- `npm audit --omit=dev`: 0 vulnerabilities reported.
- server.js run with faked STT/LLM/TTS responses; UI script run with stubbed browser APIs.
- Sarvam docs (read 2026-12-30): `saaras:v4`, `mode`, TTS `language_code`, `simran` on `bulbul:v3` and the `audios` field all match.

## Findings
| # | Sev | Where | Reproduce | Expected / actual | Evidence |
|---|-----|-------|-----------|-------------------|----------|
| 1 | High | server.js:72, :25 | Request the server on its non-loopback IP | Local demo only / listens on 0.0.0.0, no auth, anyone who can reach it can spend API credits | run (HTTP 200 on LAN-style IP) |
| 2 | High | server.js:11, :26; .gitignore | POST audio with SARVAM_API_KEY empty | Upload deleted / early return skips cleanup; recordings stay in `tmp/`, which is not ignored by Git | run |
| 3 | High | public/index.html:8-9 | Release button before mic is ready (e.g. permission prompt) | Recording cancelled / stays recording, "Listening…" | run with stubs |
| 4 | Medium | public/index.html:5 | Read page text | Honest demo claim / says confirmed requests are saved locally; current server saves nothing | code |
| 5 | Medium | server.js:33 | Speak English | Accurate English transcript / STT fixed to `ta-IN`; docs offer `unknown` for auto-detect | code; effect on real audio NOT RUN |
| 6 | Medium | public/index.html:10 | Server returns non-JSON, network drops, or playback blocked | Error shown / no try/catch, status can stay "Processing…" | code |
| 7 | Medium | server.js:44-50 | Two parallel first turns, same sessionId | Both kept / one turn's history lost | run |
| 8 | Medium | server.js:50-61 | TTS returns 429 | Reply text still shown, history consistent / reply discarded but kept in history | run |
| 9 | Medium | server.js:26-33, conversation.js:57 | Leave LLM_API_URL/MODEL empty | Fail before sending audio / audio sent to Sarvam, then error | run |
| 10 | Low | server.js:11 | Upload 30 MB; wrong field name | Size limit, JSON error / accepted; HTML stack trace with local paths | run |
| 11 | Low | server.js:40, conversation.js:87 | STT returns HTML 502 | Clear message / raw JSON parse error | run |
| 12 | Low | server.js:43, :12 | Omit sessionId; many sessions | Isolated, bounded / shared "default" history; session map never evicted | run (shared); code (growth) |
| 13 | Low | server.js (all fetches), conversation.js:77 | Provider hangs | Timeout / none set | code |
| 14 | Low | server.js:55 | Reply over 1000 chars | Speech matches text / audio silently cut (docs allow 2500) | code |
| 15 | Low | store-assistant.js | Not imported anywhere | Remove, or ignore `demo-orders.jsonl` before reuse | code |

## Not run
Real Sarvam/LLM calls, real microphone, Tamil and English multi-turn speech, Simran playback, browser refresh, the model's actual obedience to the honesty rules.

## Handoff: Antigravity
Fix 1-4 first (bind 127.0.0.1; clean up on every path and ignore `tmp/`; handle release before mic is ready; correct the page text), then 5-9. Add server tests. Then Claude reverifies.
