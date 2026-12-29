# Kural voice agent

A Tamil and English voice-assistant prototype. This snapshot includes an experimental generative conversation path from the Antigravity working copy. It is not a verified production release.

## Setup
- Use Node.js with built-in fetch, Blob and the test runner (tested with Node 24).
- Run `npm ci`. Copy `.env.example` to `.env` and fill `SARVAM_API_KEY`, `LLM_API_URL` (an OpenAI-compatible chat-completions URL), `LLM_MODEL` and, if needed, `LLM_API_KEY` locally. Never commit `.env`.
- Run `npm start` and open `http://localhost:3000`. The browser needs microphone permission.
- Audio is sent to Sarvam for transcription; transcript and conversation context are sent to the configured LLM; replies are sent to Sarvam TTS. Use only services and data you are authorized to share.

## Verify
Run `node --test conversation.test.js`. Six mocked tests passed on Node 24 in the initial snapshot. Live STT, LLM, Simran playback and multi-turn voice flows have not been verified end to end. Check `claude/CURRENT.md` for the verification queue.

## Map and limits
- `public/index.html`: browser UI; `server.js`: speech pipeline and sessions.
- `conversation.js`: LLM prompt, bounded history and API call; `conversation.test.js`: mocked tests.
- `stores.json`: fictional demo catalog. `store-assistant.js` is retained from the earlier scripted flow; the current server uses `conversation.js`.
- No real store search, stock, order or delivery integration is established. Do not present demo data as live. Session history is in memory and not durable.
- Do not expose this prototype publicly without a separate security and privacy review.

## AI handoff
Read `AGENTS.md` and the role folders: `chatgpt/` plans, `antigravity/` implements, `claude/` verifies. `CURRENT.md` in each folder is the handoff, not an automatic trigger. Pulling alone does not make an assistant read or act; open the repo in the relevant tool and direct it to its file.
