import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app';
import { aiService } from '../services/aiService';
import { detectUserLanguage } from '../services/languageDetectionService';
import { getEdgeVoiceForLanguage } from '../services/ttsService';

const app = createApp();

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Automatic Language Detection (Test B)', () => {
  it('detects Hindi (Devanagari) even when UI preference is English', () => {
    const res = detectUserLanguage('मुझे एक मैसेज आया है कि मेरा बैंक अकाउंट बंद हो जाएगा।', null, 'en-IN');
    expect(res.detectedLanguage).toBe('hi-IN');
  });

  it('detects English even when UI preference is Hindi', () => {
    const res = detectUserLanguage('My bank account is going to be blocked. I received a suspicious message.', null, 'hi-IN');
    expect(res.detectedLanguage).toBe('en-IN');
  });

  it('detects Hinglish regardless of UI preference', () => {
    const res1 = detectUserLanguage('Mujhe ek message aaya hai ki mera KYC expire ho gaya hai.', null, 'en-IN');
    const res2 = detectUserLanguage('Mujhe ek message aaya hai ki mera KYC expire ho gaya hai.', null, 'hi-IN');
    expect(res1.detectedLanguage).toBe('hinglish');
    expect(res2.detectedLanguage).toBe('hinglish');
  });

  it('does not switch language for single technical words like OTP, UPI, PIN, KYC', () => {
    const resHi = detectUserLanguage('OTP KYC', 'hi-IN', 'hi-IN');
    expect(resHi.detectedLanguage).toBe('hi-IN');

    const resEn = detectUserLanguage('UPI PIN', 'en-IN', 'en-IN');
    expect(resEn.detectedLanguage).toBe('en-IN');
  });

  it('detects mid-conversation language switch', () => {
    const res = detectUserLanguage('Actually please explain in English what I should do.', 'hi-IN', 'hi-IN');
    expect(res.detectedLanguage).toBe('en-IN');
    expect(res.switchedFrom).toBe('hi-IN');
  });
});

describe('Edge TTS Female Voice Mapping', () => {
  it('maps Hindi and Hinglish to hi-IN-SwaraNeural and English to en-IN-NeerjaNeural', () => {
    expect(getEdgeVoiceForLanguage('hi-IN')).toBe('hi-IN-SwaraNeural');
    expect(getEdgeVoiceForLanguage('hinglish')).toBe('hi-IN-SwaraNeural');
    expect(getEdgeVoiceForLanguage('en-IN')).toBe('en-IN-NeerjaNeural');
  });

  it('POST /api/voice/tts returns MP3 audio with X-TTS-Voice header', async () => {
    const res = await request(app).post('/api/voice/tts').send({
      text: 'नमस्ते, मैं आपकी मदद करूंगी।',
      language: 'hi-IN',
    });
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('audio/mpeg');
    expect(res.headers['x-tts-voice']).toBe('hi-IN-SwaraNeural');
    expect(res.body.length).toBeGreaterThan(1000);
  });
});

describe('Bilingual Conversation Summary & Money-Lost Safety', () => {
  it('POST /api/scam/summary returns structured Hindi + English summary without inventing facts', async () => {
    vi.spyOn(aiService, 'generateJSON').mockResolvedValue({
      ok: false,
      aiAvailable: false,
      error: 'Fallback test',
    });

    const res = await request(app).post('/api/scam/summary').send({
      conversationHistory: [
        { role: 'user', text: 'Someone asked for my OTP to unblock my KYC.', language: 'en-IN' },
        { role: 'assistant', text: 'This looks like a scam. Do not share OTP.', language: 'en-IN' },
      ],
      classification: 'SCAM',
      preferredLanguage: 'en-IN',
    });

    expect(res.status).toBe(200);
    expect(res.body.classification).toBe('SCAM');
    expect(res.body.summary.english).toBeTruthy();
    expect(res.body.summary.hindi).toBeTruthy();
    expect(res.body.warning_signs.english.length).toBeGreaterThan(0);
    expect(res.body.warning_signs.hindi.length).toBeGreaterThan(0);
    expect(res.body.recommended_actions.english.length).toBeGreaterThan(0);
    expect(res.body.recommended_actions.hindi.length).toBeGreaterThan(0);
    expect(res.body.confirmed_facts.length).toBeGreaterThan(0);
    expect(res.body.unknown_information.length).toBeGreaterThan(0);
  });

  it('immediately includes 1930 instruction when user reports money lost even if AI fails', async () => {
    vi.spyOn(aiService, 'generateJSON').mockResolvedValue({
      ok: false,
      aiAvailable: false,
      error: 'Offline',
    });

    const res = await request(app).post('/api/scam/analyze').send({
      message: 'Mere paise chale gaye hain, kisi ne OTP lekar paise nikal liye.',
      language: 'en-IN',
    });

    expect(res.status).toBe(200);
    expect(res.body.detectedLanguage).toBe('hinglish');
    expect(res.body.spokenResponse).toContain('1930');
    expect(res.body.nextAction).toContain('1930');
  });

  it('POST /api/emergency/collect switches question language to Hindi when user answers in Hindi', async () => {
    const startRes = await request(app).post('/api/emergency/start').send({ language: 'en-IN' });
    expect(startRes.status).toBe(200);

    const collectRes = await request(app).post('/api/emergency/collect').send({
      sessionId: startRes.body.sessionId,
      answer: 'हाँ मेरे पैसे चले गए हैं।',
      language: 'en-IN',
    });

    expect(collectRes.status).toBe(200);
    expect(collectRes.body.detectedLanguage).toBe('hi-IN');
    expect(collectRes.body.nextQuestion).toContain('कब हुई');
  });
});
