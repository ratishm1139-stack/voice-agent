# Kural Cost Controls, Pricing & Evaluation Plan

## 1. Current Implemented Cost Controls & Limitations
Derived directly from [conversation.js](./conversation.js), [server.js](./server.js), [tts-cache.js](./tts-cache.js), and [public/index.html](./public/index.html):
- **Bounded LLM context & output**: `MAX_HISTORY_MESSAGES = 12` (6 turns) and `max_tokens: 220` in [conversation.js](./conversation.js).
- **In-memory short TTS cache**: `TtsCache` in [tts-cache.js](./tts-cache.js) (`maxEntries: 32`, `maxTextLength: 160`, keyed by `languageCode:speaker:text`). Reuses short repeated Simran replies in memory only; never persisted to disk.
- **Duplicate & size gating**: `isSending` guard and `30s` max recording timer in [public/index.html](./public/index.html); minimum payload-size checks (`1024` bytes client-side, `512` bytes server-side) and `5 MB` upload limit in [server.js](./server.js). **Limitation**: payload-size checks are **not** acoustic silence detection and do not prevent silent-but-encoded clips from being billed by STT.
- **Early config validation & no paid retries**: `loadLlmConfig()` is checked before calling Sarvam STT; upstream STT/LLM/TTS errors are returned without automatic paid retry loops.
- **No hard spend cap**: These controls reduce accidental and per-turn usage, but do not enforce a hard spending cap (provider-side billing/rate limits are required for a strict cap).
- **Manual voice observation**: Two live voice turns completed without visible errors, but playback audibility and cache hit rates remain unverified.

## 2. Official Sarvam Pricing Reference
Source: [Sarvam AI Pricing](https://docs.sarvam.ai/api/getting-started/pricing) (reviewed `2026-12-29`; excludes GST; rates may change—refresh before decisions).

| Service / Model | Unit | Rate (INR, excl. GST) | Notes |
| --- | --- | --- | --- |
| STT (`saaras:v4`) | Per minute (billed per second) | `Rs 0.49 / min` (`Rs 0.008167 / s`) | Current default in `server.js` |
| TTS Bulbul v3 (`simran`) | Per 1,000 characters | `Rs 3.00 / 1,000 chars` (`Rs 0.003 / char`) | Current default in `server.js` |
| TTS Bulbul v4 Flash & instant voice cloning | Per 1,000 characters | `Rs 2.00 / 1,000 chars` (`Rs 0.002 / char`) | Requires personas; reviewed catalog did not list Tamil for Simran—do not silently switch or claim equivalence |
| LLM 105B Conversations (introductory through end of 2026) | Per 1M tokens | Input `Rs 10`, Cached input `Rs 0.25`, Output `Rs 25` | `Rs 0.00001 / in`, `Rs 0.000025 / out` |

## 3. Per-Turn Cost Formula & Illustrative Estimate
Assuming **0% cache hits** (worst-case baseline, excludes GST):

```text
Turn Cost (Rs) = (audio_sec * 0.49 / 60)
               + (input_tokens * 10 / 1_000_000)
               + (output_tokens * 25 / 1_000_000)
               + (tts_chars * 3 / 1_000)
```

**Illustrative per-turn estimate** (10 s audio, 500 input tokens, 120 output tokens, 150 TTS chars, 0% cache hit):
- STT (`10 s`): `10 * 0.49 / 60 = Rs 0.0817`
- LLM input (`500` tokens): `500 * 10 / 1,000,000 = Rs 0.0050`
- LLM output (`120` tokens): `120 * 25 / 1,000,000 = Rs 0.0030`
- TTS Bulbul v3 (`150` chars): `150 * 3 / 1,000 = Rs 0.4500`
- **Total illustrative turn**: **`Rs 0.5397`** (~`Rs 0.54 / turn`, with ~83% from TTS).

## 4. Reproducible Local Model vs. Baseline Evaluation Plan
The user is open to a small local model **only** if it is worth it, fast, and better than the current system. Do not declare a winner without measured results.
- **Comparison**: Current baseline (Sarvam STT `saaras:v4` + Sarvam 105B Conversations + Bulbul v3 `simran`) vs. candidate small local LLM (keeping Sarvam STT/TTS and honest demo limits).
- **Metrics to record**:
  1. **Tamil / English / Tanglish quality**: Side-by-side blind scoring on naturalness, no numbered lists, off-topic redirection, and demo-honesty compliance.
  2. **Latency**: Time-to-first-token, total LLM turn latency, and end-to-end voice turn latency.
  3. **Hardware & RAM**: Peak RAM/VRAM usage and CPU/GPU utilization on target hardware.
  4. **Electricity & total cost**: Estimated Wh/turn and total cost/turn vs. `Rs 0.0080` LLM-only baseline (`Rs 0.54` full turn).
  5. **Fallback**: Automatic fallback to Sarvam 105B if local inference times out, errors, or exceeds RAM budget.
