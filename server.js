import { generateReply, detectLanguage, loadLlmConfig } from './conversation.js';
import { TtsCache } from './tts-cache.js';
import 'dotenv/config';
import express from 'express';
import multer from 'multer';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MIN_AUDIO_BYTES = 512;

export function createApp({
  fetchFn = fetch,
  env = process.env,
  ttsCache = new TtsCache({ maxEntries: 32, maxTextLength: 160 }),
  tmpDir = path.join(__dirname, 'tmp'),
} = {}) {
  const app = express();
  const upload = multer({
    dest: tmpDir,
    limits: { fileSize: 5 * 1024 * 1024 },
  });
  const sessions = new Map();

  app.use(express.json({ limit: '1mb' }));
  app.use(express.static(path.join(__dirname, 'public')));

  function requireKey(res) {
    if (!env.SARVAM_API_KEY) {
      res.status(500).json({ error: 'Set SARVAM_API_KEY in .env first.' });
      return false;
    }
    return true;
  }

  app.post('/api/voice-turn', upload.single('audio'), async (req, res) => {
    try {
      if (!requireKey(res)) return;
      if (!req.file) return res.status(400).json({ error: 'Audio is required.' });
      if (req.file.size < MIN_AUDIO_BYTES) {
        return res.status(400).json({ error: 'Recording too short.' });
      }

      const llmConfig = loadLlmConfig(env);
      if (!llmConfig.apiUrl || !llmConfig.model) {
        return res.status(500).json({ error: 'Set LLM_API_URL and LLM_MODEL in .env first.' });
      }

      const form = new FormData();
      form.append('file', new Blob([await fs.readFile(req.file.path)], { type: req.file.mimetype || 'audio/webm' }), req.file.originalname || 'voice.webm');
      form.append('model', 'saaras:v4');
      form.append('language_code', 'ta-IN');
      form.append('mode', 'transcribe');

      const sttResponse = await fetchFn('https://api.sarvam.ai/speech-to-text', {
        method: 'POST', headers: { 'api-subscription-key': env.SARVAM_API_KEY }, body: form
      });
      const stt = await sttResponse.json();
      if (!sttResponse.ok) return res.status(sttResponse.status).json({ error: stt });

      const userText = stt.transcript || stt.text || '';
      const sessionId = req.body.sessionId || 'default';
      const memory = sessions.get(sessionId) || {};
      const replyText = await generateReply({
        userText,
        memory,
        llmConfig,
        fetchFn,
      });
      sessions.set(sessionId, memory);

      const ttsLang = detectLanguage(replyText);
      const ttsSpeaker = 'simran';
      let audio = ttsCache.get(ttsLang, ttsSpeaker, replyText);

      if (!audio) {
        const ttsResponse = await fetchFn('https://api.sarvam.ai/text-to-speech', {
          method: 'POST',
          headers: { 'api-subscription-key': env.SARVAM_API_KEY, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: replyText.slice(0, 1000),
            language_code: ttsLang,
            model: 'bulbul:v3',
            speaker: ttsSpeaker,
          }),
        });
        const tts = await ttsResponse.json();
        if (!ttsResponse.ok) return res.status(ttsResponse.status).json({ error: tts });
        audio = tts.audio_b64 || tts.audio || tts.audios?.[0] || null;
        ttsCache.set(ttsLang, ttsSpeaker, replyText, audio);
      }

      res.json({ transcript: userText, reply: replyText, audio });
    } catch (error) {
      res.status(500).json({ error: error.message });
    } finally {
      if (req.file?.path) {
        await fs.unlink(req.file.path).catch(() => {});
      }
    }
  });

  return app;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const app = createApp();
  app.listen(process.env.PORT || 3000, () => console.log(`Kural voice agent: http://localhost:${process.env.PORT || 3000}`));
}