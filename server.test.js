import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createApp } from './server.js';

async function withServer(options, fn) {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'kural-test-'));
  const app = createApp({ ...options, tmpDir });
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  try {
    await fn({ baseUrl, tmpDir });
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
}

function makeAudioForm(size = 600) {
  const fd = new FormData();
  fd.append('audio', new Blob([new Uint8Array(size)], { type: 'audio/webm' }), 'voice.webm');
  fd.append('sessionId', 'test-session');
  return fd;
}

test('POST /api/voice-turn returns 400 when audio is missing', async () => {
  await withServer(
    { env: { SARVAM_API_KEY: 'k', LLM_API_URL: 'https://mock.local/v1/chat/completions', LLM_MODEL: 'm' } },
    async ({ baseUrl }) => {
      const res = await fetch(`${baseUrl}/api/voice-turn`, { method: 'POST', body: new FormData() });
      assert.equal(res.status, 400);
      const data = await res.json();
      assert.match(data.error, /Audio is required/i);
    }
  );
});

test('POST /api/voice-turn returns 400 for short audio and cleans up temp file', async () => {
  await withServer(
    { env: { SARVAM_API_KEY: 'k', LLM_API_URL: 'https://mock.local/v1/chat/completions', LLM_MODEL: 'm' } },
    async ({ baseUrl, tmpDir }) => {
      const res = await fetch(`${baseUrl}/api/voice-turn`, { method: 'POST', body: makeAudioForm(100) });
      assert.equal(res.status, 400);
      const files = await fs.readdir(tmpDir);
      assert.equal(files.length, 0);
    }
  );
});

test('POST /api/voice-turn returns 500 when SARVAM_API_KEY is missing and cleans up temp file', async () => {
  await withServer({ env: {} }, async ({ baseUrl, tmpDir }) => {
    const res = await fetch(`${baseUrl}/api/voice-turn`, { method: 'POST', body: makeAudioForm(600) });
    assert.equal(res.status, 500);
    const data = await res.json();
    assert.match(data.error, /SARVAM_API_KEY/);
    const files = await fs.readdir(tmpDir);
    assert.equal(files.length, 0);
  });
});

test('POST /api/voice-turn returns 500 when LLM config is missing without calling STT', async () => {
  let sttCalled = false;
  await withServer(
    {
      env: { SARVAM_API_KEY: 'k' },
      fetchFn: async () => {
        sttCalled = true;
        throw new Error('Should not be called');
      },
    },
    async ({ baseUrl, tmpDir }) => {
      const res = await fetch(`${baseUrl}/api/voice-turn`, { method: 'POST', body: makeAudioForm(600) });
      assert.equal(res.status, 500);
      assert.equal(sttCalled, false);
      const files = await fs.readdir(tmpDir);
      assert.equal(files.length, 0);
    }
  );
});

test('POST /api/voice-turn forwards STT failure and cleans up temp file', async () => {
  await withServer(
    {
      env: { SARVAM_API_KEY: 'k', LLM_API_URL: 'https://mock.local/v1/chat/completions', LLM_MODEL: 'm' },
      fetchFn: async () => ({
        ok: false,
        status: 502,
        json: async () => ({ message: 'STT upstream error' }),
      }),
    },
    async ({ baseUrl, tmpDir }) => {
      const res = await fetch(`${baseUrl}/api/voice-turn`, { method: 'POST', body: makeAudioForm(600) });
      assert.equal(res.status, 502);
      const files = await fs.readdir(tmpDir);
      assert.equal(files.length, 0);
    }
  );
});

test('POST /api/voice-turn forwards TTS failure and cleans up temp file', async () => {
  await withServer(
    {
      env: { SARVAM_API_KEY: 'k', LLM_API_URL: 'https://mock.local/v1/chat/completions', LLM_MODEL: 'm' },
      fetchFn: async (url) => {
        if (url.includes('speech-to-text')) {
          return { ok: true, status: 200, json: async () => ({ transcript: 'Hello' }) };
        }
        if (url.includes('chat/completions')) {
          return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: 'Hi!' } }] }) };
        }
        return { ok: false, status: 429, json: async () => ({ message: 'Rate limited' }) };
      },
    },
    async ({ baseUrl, tmpDir }) => {
      const res = await fetch(`${baseUrl}/api/voice-turn`, { method: 'POST', body: makeAudioForm(600) });
      assert.equal(res.status, 429);
      const files = await fs.readdir(tmpDir);
      assert.equal(files.length, 0);
    }
  );
});

test('POST /api/voice-turn caches repeated short TTS replies (miss then hit)', async () => {
  let ttsCalls = 0;
  await withServer(
    {
      env: { SARVAM_API_KEY: 'k', LLM_API_URL: 'https://mock.local/v1/chat/completions', LLM_MODEL: 'm' },
      fetchFn: async (url) => {
        if (url.includes('speech-to-text')) {
          return { ok: true, status: 200, json: async () => ({ transcript: 'Hi' }) };
        }
        if (url.includes('chat/completions')) {
          return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: 'Welcome to Kural!' } }] }) };
        }
        ttsCalls += 1;
        return { ok: true, status: 200, json: async () => ({ audios: ['cached-audio-b64'] }) };
      },
    },
    async ({ baseUrl, tmpDir }) => {
      const res1 = await fetch(`${baseUrl}/api/voice-turn`, { method: 'POST', body: makeAudioForm(600) });
      assert.equal(res1.status, 200);
      const d1 = await res1.json();
      assert.deepEqual(d1, { transcript: 'Hi', reply: 'Welcome to Kural!', audio: 'cached-audio-b64' });
      assert.equal(ttsCalls, 1);

      const res2 = await fetch(`${baseUrl}/api/voice-turn`, { method: 'POST', body: makeAudioForm(600) });
      assert.equal(res2.status, 200);
      const d2 = await res2.json();
      assert.deepEqual(d2, { transcript: 'Hi', reply: 'Welcome to Kural!', audio: 'cached-audio-b64' });
      assert.equal(ttsCalls, 1);

      const files = await fs.readdir(tmpDir);
      assert.equal(files.length, 0);
    }
  );
});
