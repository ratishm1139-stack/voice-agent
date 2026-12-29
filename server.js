import { generateReply, detectLanguage, loadLlmConfig } from './conversation.js';
import 'dotenv/config';
import express from 'express';
import multer from 'multer';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const upload = multer({ dest: path.join(__dirname, 'tmp') });
const sessions = new Map();

app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public')));

function requireKey(res) {
  if (!process.env.SARVAM_API_KEY) {
    res.status(500).json({ error: 'Set SARVAM_API_KEY in .env first.' });
    return false;
  }
  return true;
}

app.post('/api/voice-turn', upload.single('audio'), async (req, res) => {
  if (!requireKey(res)) return;
  if (!req.file) return res.status(400).json({ error: 'Audio is required.' });

  try {
    const form = new FormData();
    form.append('file', new Blob([await fs.readFile(req.file.path)], { type: req.file.mimetype || 'audio/webm' }), req.file.originalname || 'voice.webm');
    form.append('model', 'saaras:v4');
    form.append('language_code', 'ta-IN');
    form.append('mode', 'transcribe');

    const sttResponse = await fetch('https://api.sarvam.ai/speech-to-text', {
      method: 'POST', headers: { 'api-subscription-key': process.env.SARVAM_API_KEY }, body: form
    });
    const stt = await sttResponse.json();
    if (!sttResponse.ok) return res.status(sttResponse.status).json({ error: stt });

    const userText = stt.transcript || stt.text || '';
    const sessionId = req.body.sessionId || 'default';
    const memory = sessions.get(sessionId) || {};
    const replyText = await generateReply({
      userText,
      memory,
      llmConfig: loadLlmConfig(),
    });
    sessions.set(sessionId, memory);
    const ttsResponse = await fetch('https://api.sarvam.ai/text-to-speech', {
      method: 'POST',
      headers: { 'api-subscription-key': process.env.SARVAM_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: replyText.slice(0, 1000),
        language_code: detectLanguage(replyText),
        model: 'bulbul:v3',
        speaker: 'simran',
      }),
    });
        const tts = await ttsResponse.json();
    if (!ttsResponse.ok) return res.status(ttsResponse.status).json({ error: tts });

    res.json({ transcript: userText, reply: replyText, audio: tts.audio_b64 || tts.audio || tts.audios?.[0] || null });
  } catch (error) {
    res.status(500).json({ error: error.message });
  } finally {
    await fs.unlink(req.file.path).catch(() => {});
  }
});

app.listen(process.env.PORT || 3000, () => console.log(`Kural voice agent: http://localhost:${process.env.PORT || 3000}`));