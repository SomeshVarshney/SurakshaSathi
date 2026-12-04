import { Request, Response, Router } from 'express';
import { z } from 'zod';
import { validateBody } from '../middleware/validateRequest';
import { LanguageSchema } from '../schemas/apiSchemas';
import { getEdgeVoiceForLanguage, synthesizeWithEdgeTTS } from '../services/ttsService';

const router = Router();

const TtsRequestSchema = z.object({
  text: z.string().trim().min(1).max(2000),
  language: LanguageSchema.default('hi-IN'),
});

router.post('/tts', validateBody(TtsRequestSchema), async (req: Request, res: Response) => {
  const { text, language } = req.body as z.infer<typeof TtsRequestSchema>;
  try {
    const { audioBuffer, voice } = await synthesizeWithEdgeTTS(text, language);
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('X-TTS-Voice', voice);
    res.setHeader('Cache-Control', 'no-store');
    res.send(audioBuffer);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Edge TTS failed';
    console.error('[EdgeTTS] Synthesis failed:', message);
    res.status(503).json({
      available: false,
      preferredVoice: getEdgeVoiceForLanguage(language),
      error: 'Edge TTS is temporarily unavailable; use browser speech synthesis fallback.',
    });
  }
});

const TranscribeRequestSchema = z.object({
  audioBase64: z.string().min(10).max(5_000_000),
  mimeType: z.string().default('audio/webm'),
  language: LanguageSchema.default('hi-IN'),
});

router.post('/transcribe', validateBody(TranscribeRequestSchema), async (req: Request, res: Response) => {
  const groqKey = (process.env.GROQ_API_KEY || process.env.GROK_API_KEY)?.trim();
  if (!groqKey) {
    res.status(503).json({
      available: false,
      error: 'Audio transcription API is not configured. Please type your message instead.',
    });
    return;
  }

  try {
    const { audioBase64, mimeType, language } = req.body as z.infer<typeof TranscribeRequestSchema>;
    const buffer = Buffer.from(audioBase64, 'base64');
    const ext = mimeType.includes('mp4') ? 'm4a' : mimeType.includes('ogg') ? 'ogg' : 'webm';

    const formData = new FormData();
    const blob = new Blob([buffer], { type: mimeType });
    formData.append('file', blob, `recording.${ext}`);
    formData.append('model', process.env.GROQ_WHISPER_MODEL || 'whisper-large-v3-turbo');
    formData.append('language', language === 'en-IN' ? 'en' : 'hi');

    const baseUrl = (process.env.GROQ_API_BASE_URL || 'https://api.groq.com/openai/v1').replace(/\/+$/, '');
    const groqRes = await fetch(`${baseUrl}/audio/transcriptions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${groqKey}`,
      },
      body: formData,
    });

    if (!groqRes.ok) {
      const errText = await groqRes.text().catch(() => '');
      throw new Error(`HTTP ${groqRes.status} ${errText.slice(0, 200)}`);
    }

    const data = (await groqRes.json()) as { text?: string };
    const transcript = (data.text || '').trim();
    if (!transcript) {
      res.status(422).json({
        available: true,
        error: 'Could not hear any clear words in the recording. Please try again.',
      });
      return;
    }

    res.json({ available: true, transcript });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Transcription failed';
    console.error('[VoiceTranscribe] Failed:', message);
    res.status(502).json({
      available: false,
      error: 'Audio transcription failed. Please retry or type your message.',
    });
  }
});

export default router;
