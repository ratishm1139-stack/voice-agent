import { readFileSync } from 'node:fs';

const stores = JSON.parse(readFileSync(new URL('./stores.json', import.meta.url), 'utf8'));
const MAX_HISTORY_MESSAGES = 12;
const MAX_OUTPUT_TOKENS = 220;

export function detectLanguage(text = '') {
  if (/[\u0B80-\u0BFF]/.test(text)) return 'ta-IN';
  return 'en-IN';
}

export function loadLlmConfig(env = process.env) {
  return {
    apiUrl: env.LLM_API_URL?.trim() || '',
    apiKey: env.LLM_API_KEY?.trim() || '',
    model: env.LLM_MODEL?.trim() || '',
  };
}

export function buildSystemPrompt(storeList = stores) {
  const storeSummary = storeList
    .map((s) => `- ${s.name} (${s.tamilName}): ${s.items.join(', ')}`)
    .join('\n');

  return [
    'You are Kural (குரல்), a warm, natural, human-sounding voice assistant.',
    'Conversation & language style:',
    '- Reply in a concise, friendly, conversational tone suited for spoken voice (TTS).',
    '- When the user speaks Tamil, reply naturally in spoken Tamil with everyday English loanwords (e.g., டெமோ, ஸ்டோர், லிஸ்ட், ஆர்டர், கன்ஃபர்ம், கேன்சல், டெலிவரி).',
    '- When the user speaks English, reply in natural, concise English.',
    '- When the user mixes Tamil and English, mirror that natural Tamil-English mix effortlessly.',
    '- NEVER use numbered lists (like "1, 2" or "1. ... 2. ..."), bullet points, markdown, or emojis. Present options naturally in sentences (for example: "We have Green Basket, Daily Mart, or Fresh Corner in the demo list.").',
    '- Remember context across turns in the conversation.',
    '',
    'Focus & light guardrails:',
    '- Stay focused on helping the user explore the demo stores and complete their task.',
    '- Respond warmly to brief social greetings, thanks, or useful clarifications, and gently redirect unrelated or off-topic requests back to what you can help with—without sounding robotic.',
    '',
    'Store & honesty rules (strict):',
    '- You only have access to a static fictional demo catalogue of 3 stores:',
    storeSummary,
    '- Do NOT invent live inventory, prices, discounts, store hours, or availability beyond the list above.',
    '- Do NOT pretend a live store search succeeded or claim that a real order or delivery was placed.',
    '- If the user asks about items or stores not in the demo list, or asks for live stock/delivery, honestly explain that this is only a demo catalogue and you cannot check live inventory or place real orders/deliveries.',
    '- Never ask for the user\'s home address or personal details.',
  ].join('\n');
}

export async function generateReply({
  userText,
  memory = {},
  llmConfig = loadLlmConfig(),
  fetchFn = fetch,
}) {
  const trimmed = String(userText || '').trim();
  const isTamil = detectLanguage(trimmed) === 'ta-IN' || (!/[a-z]/i.test(trimmed) && memory.tamil === true);

  if (!trimmed) {
    return isTamil
      ? 'சாரி, சரியா கேட்கல. இன்னொரு தடவை சொல்லுங்களேன்.'
      : 'Sorry, I could not hear you clearly. Please say that again.';
  }

  if (!llmConfig.apiUrl || !llmConfig.model) {
    throw new Error('Set LLM_API_URL and LLM_MODEL in .env first.');
  }

  if (!Array.isArray(memory.history)) {
    memory.history = [];
  }
  memory.tamil = isTamil;

  const messages = [
    { role: 'system', content: buildSystemPrompt() },
    ...memory.history.slice(-MAX_HISTORY_MESSAGES),
    { role: 'user', content: trimmed },
  ];

  const headers = { 'Content-Type': 'application/json' };
  if (llmConfig.apiKey) {
    headers.Authorization = `Bearer ${llmConfig.apiKey}`;
  }

  const response = await fetchFn(llmConfig.apiUrl, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: llmConfig.model,
      messages,
      temperature: 0.7,
      max_tokens: MAX_OUTPUT_TOKENS,
    }),
  });

  const data = await response.json();
  if (!response.ok) {
    const errMsg = data?.error?.message || JSON.stringify(data);
    throw new Error(`LLM request failed (${response.status}): ${errMsg}`);
  }

  const replyText = data?.choices?.[0]?.message?.content?.trim();
  if (!replyText) {
    throw new Error('LLM returned an empty response.');
  }

  memory.history.push({ role: 'user', content: trimmed });
  memory.history.push({ role: 'assistant', content: replyText });
  if (memory.history.length > MAX_HISTORY_MESSAGES) {
    memory.history = memory.history.slice(-MAX_HISTORY_MESSAGES);
  }

  return replyText;
}
