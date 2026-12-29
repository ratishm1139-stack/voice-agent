import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSystemPrompt, detectLanguage, generateReply } from './conversation.js';
import { TtsCache } from './tts-cache.js';

test('detectLanguage detects Tamil script and defaults to English', () => {
  assert.equal(detectLanguage('வணக்கம், பால் வேணும்'), 'ta-IN');
  assert.equal(detectLanguage('Hello, I need milk'), 'en-IN');
});

test('buildSystemPrompt includes demo stores and honesty rules', () => {
  const prompt = buildSystemPrompt();
  assert.match(prompt, /Green Basket/);
  assert.match(prompt, /Daily Mart/);
  assert.match(prompt, /Fresh Corner/);
  assert.match(prompt, /Do NOT invent live inventory/i);
  assert.match(prompt, /Do NOT pretend a live store search succeeded/i);
});

test('generateReply remembers context across turns using mocked fetch', async () => {
  const calls = [];
  const mockFetch = async (url, options) => {
    calls.push({ url, options, body: JSON.parse(options.body) });
    const turn = calls.length;
    return {
      ok: true,
      status: 200,
      json: async () => ({
        choices: [
          {
            message: {
              content:
                turn === 1
                  ? 'ஹாய்! டெமோ லிஸ்ட்ல பால் இருக்கு. எந்த ஸ்டோர் வேணும்?'
                  : 'சரி, Green Basket டெமோ ஸ்டோர்ல பால் லிஸ்ட்ல இருக்கு.',
            },
          },
        ],
      }),
    };
  };

  const memory = {};
  const llmConfig = {
    apiUrl: 'https://mock-llm.local/v1/chat/completions',
    apiKey: 'test-key',
    model: 'test-model',
  };

  const reply1 = await generateReply({
    userText: 'பால் வேணும்',
    memory,
    llmConfig,
    fetchFn: mockFetch,
  });
  assert.match(reply1, /பால்/);
  assert.equal(calls[0].options.headers.Authorization, 'Bearer test-key');
  assert.equal(calls[0].body.messages.length, 2); // system + user

  const reply2 = await generateReply({
    userText: 'Green Basket',
    memory,
    llmConfig,
    fetchFn: mockFetch,
  });
  assert.match(reply2, /Green Basket/);
  assert.equal(calls[1].body.messages.length, 4); // system + turn1 user + turn1 assistant + turn2 user
  assert.equal(memory.history.length, 4);
});

test('generateReply handles empty input without calling LLM', async () => {
  let called = false;
  const reply = await generateReply({
    userText: '   ',
    memory: { tamil: true },
    llmConfig: { apiUrl: 'https://mock-llm.local/v1/chat/completions', model: 'test-model' },
    fetchFn: async () => {
      called = true;
      throw new Error('Should not be called');
    },
  });
  assert.equal(called, false);
  assert.match(reply, /சாரி/);
});

test('generateReply throws when LLM config is missing', async () => {
  await assert.rejects(
    () =>
      generateReply({
        userText: 'Hello',
        memory: {},
        llmConfig: { apiUrl: '', apiKey: '', model: '' },
      }),
    /Set LLM_API_URL and LLM_MODEL/
  );
});

test('generateReply surfaces LLM HTTP errors', async () => {
  const mockFetch = async () => ({
    ok: false,
    status: 401,
    json: async () => ({ error: { message: 'Invalid API key' } }),
  });

  await assert.rejects(
    () =>
      generateReply({
        userText: 'Hello',
        memory: {},
        llmConfig: { apiUrl: 'https://mock-llm.local/v1/chat/completions', apiKey: 'bad', model: 'm' },
        fetchFn: mockFetch,
      }),
    /LLM request failed \(401\): Invalid API key/
  );
});

test('buildSystemPrompt enforces natural spoken choices without numbered lists and light guardrails', () => {
  const prompt = buildSystemPrompt();
  assert.match(prompt, /NEVER use numbered lists/i);
  assert.match(prompt, /Present options naturally in sentences/i);
  assert.match(prompt, /mixes Tamil and English/i);
  assert.match(prompt, /gently redirect unrelated or off-topic/i);
  assert.match(prompt, /brief social greetings/i);
});

test('generateReply handles off-topic redirection while preserving multi-turn context', async () => {
  const mockFetch = async (_url, options) => {
    const body = JSON.parse(options.body);
    assert.match(body.messages[0].content, /gently redirect unrelated or off-topic/i);
    return {
      ok: true,
      status: 200,
      json: async () => ({
        choices: [
          {
            message: {
              content:
                'Haha, I wish I knew! By the way, I can help you check our demo stores like Green Basket, Daily Mart, or Fresh Corner.',
            },
          },
        ],
      }),
    };
  };

  const memory = { history: [{ role: 'user', content: 'Hi' }, { role: 'assistant', content: 'Hey! How can I help?' }] };
  const reply = await generateReply({
    userText: 'Who won the cricket match yesterday?',
    memory,
    llmConfig: { apiUrl: 'https://mock-llm.local/v1/chat/completions', model: 'test-model' },
    fetchFn: mockFetch,
  });

  assert.match(reply, /Green Basket, Daily Mart, or Fresh Corner/);
  assert.doesNotMatch(reply, /(?:^|\n)\s*(?:\d+[.)]|[-*•])\s+/);
  assert.equal(memory.history.length, 4);
});

test('generateReply throws when LLM returns an empty response', async () => {
  const mockFetch = async () => ({
    ok: true,
    status: 200,
    json: async () => ({ choices: [{ message: { content: '   ' } }] }),
  });

  await assert.rejects(
    () =>
      generateReply({
        userText: 'Hello',
        memory: {},
        llmConfig: { apiUrl: 'https://mock-llm.local/v1/chat/completions', model: 'm' },
        fetchFn: mockFetch,
      }),
    /LLM returned an empty response/
  );
});

test('generateReply sets max_tokens and bounds history to 12 messages', async () => {
  const bodies = [];
  const mockFetch = async (_url, options) => {
    bodies.push(JSON.parse(options.body));
    return {
      ok: true,
      status: 200,
      json: async () => ({ choices: [{ message: { content: 'Sure, Green Basket has milk.' } }] }),
    };
  };

  const memory = {
    history: Array.from({ length: 14 }, (_, i) => ({
      role: i % 2 === 0 ? 'user' : 'assistant',
      content: `msg-${i}`,
    })),
  };

  await generateReply({
    userText: 'Check milk',
    memory,
    llmConfig: { apiUrl: 'https://mock-llm.local/v1/chat/completions', model: 'sarvam-105b' },
    fetchFn: mockFetch,
  });

  assert.equal(bodies[0].max_tokens, 220);
  assert.equal(bodies[0].messages.length, 14); // 1 system + 12 history + 1 user
  assert.equal(memory.history.length, 12);
});

test('TtsCache reuses short replies, skips long text, and evicts oldest', () => {
  const cache = new TtsCache({ maxEntries: 2, maxTextLength: 20 });
  cache.set('en-IN', 'simran', 'Hi there', 'b64-1');
  cache.set('en-IN', 'simran', 'Welcome', 'b64-2');
  assert.equal(cache.get('en-IN', 'simran', 'Hi there'), 'b64-1');

  // Adding a third entry evicts 'Welcome' because 'Hi there' was just accessed
  cache.set('en-IN', 'simran', 'Bye', 'b64-3');
  assert.equal(cache.get('en-IN', 'simran', 'Welcome'), null);
  assert.equal(cache.get('en-IN', 'simran', 'Hi there'), 'b64-1');
  assert.equal(cache.get('en-IN', 'simran', 'Bye'), 'b64-3');

  // Long text is not cached
  cache.set('en-IN', 'simran', 'This text is definitely longer than twenty chars', 'b64-long');
  assert.equal(cache.get('en-IN', 'simran', 'This text is definitely longer than twenty chars'), null);
});
