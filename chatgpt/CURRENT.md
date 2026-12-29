# ChatGPT - current plan
Updated 2026-12-29 | Initial snapshot | Status: proposed, awaiting verification

Goal: make Kural a conversational Tamil/English voice demo while keeping Simran, context and honest demo boundaries.
1. Claude: review the experimental generative path and run the verification checklist in claude/CURRENT.md; report reproducible issues and gaps.
2. Antigravity: fix confirmed issues within the user-approved scope and add regression tests; record the diff and checks.
3. Claude: independently recheck fixes; ChatGPT updates this plan based on evidence and the next user request.

Acceptance: multi-turn context works for Tamil and English; speech pipeline handles failures clearly; spoken output uses Simran; demo catalog is not described as live stock or a real order. Tests and manual voice evidence must be recorded separately. No real ordering or deployment is in scope.

Baseline: six mocked conversation tests passed on Node 24. Live speech, LLM and browser playback are unverified. Risk: STT is currently configured for ta-IN; English speech needs explicit verification. Handoff: Claude for review.
