import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app';
import { aiService } from '../services/aiService';

const app = createApp();

afterEach(() => {
  vi.restoreAllMocks();
});

describe('SurakshaSathi Backend APIs', () => {
  it('GET /api/health returns service status', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  describe('Module A - Scam Detection', () => {
    it('returns NOT_SURE safely when AI is unavailable', async () => {
      vi.spyOn(aiService, 'generateJSON').mockResolvedValue({
        ok: false,
        aiAvailable: false,
        error: 'Not configured',
      });

      const res = await request(app).post('/api/scam/analyze').send({
        message: 'Your bank account will be blocked today. Share your OTP immediately.',
        language: 'en-IN',
        followUpAnswers: [],
      });

      expect(res.status).toBe(200);
      expect(res.body.classification).toBe('NOT_SURE');
      expect(res.body.aiAvailable).toBe(false);
      expect(res.body.followUpQuestion).toBeNull();
    });

    it('returns SCAM classification when AI detects fake KYC', async () => {
      vi.spyOn(aiService, 'generateJSON').mockResolvedValue({
        ok: true,
        aiAvailable: true,
        data: {
          classification: 'SCAM',
          reason: 'The message asks you to disclose your OTP.',
          nextAction: 'Do not share it. Contact your bank through its official number.',
          spokenResponse: 'This looks like a scam. Do not share your OTP.',
          followUpQuestion: null,
        },
      });

      const res = await request(app).post('/api/scam/analyze').send({
        message: 'Your bank account will be blocked today. Share your OTP immediately to complete KYC.',
        language: 'en-IN',
        followUpAnswers: [],
      });

      expect(res.status).toBe(200);
      expect(res.body.classification).toBe('SCAM');
      expect(res.body.aiAvailable).toBe(true);
    });

    it('enforces maximum of 2 follow-up questions', async () => {
      vi.spyOn(aiService, 'generateJSON').mockResolvedValue({
        ok: true,
        aiAvailable: true,
        data: {
          classification: 'NOT_SURE',
          reason: 'Need more details.',
          nextAction: 'Wait before acting.',
          spokenResponse: 'Please wait before taking any action.',
          followUpQuestion: 'Third question that must be suppressed?',
        },
      });

      const res = await request(app).post('/api/scam/analyze').send({
        message: 'Someone called me about a parcel.',
        language: 'en-IN',
        followUpAnswers: [
          { question: 'Q1', answer: 'Yes' },
          { question: 'Q2', answer: 'No' },
        ],
      });

      expect(res.status).toBe(200);
      expect(res.body.followUpQuestion).toBeNull();
    });

    it('returns synthetic scam examples', async () => {
      const res = await request(app).get('/api/scam/examples');
      expect(res.status).toBe(200);
      expect(res.body.examples.length).toBeGreaterThanOrEqual(3);
    });
  });

  describe('Module B - Emergency Response', () => {
    it('starts emergency immediately without AI and returns 1930 + portal', async () => {
      const startRes = await request(app).post('/api/emergency/start').send({ language: 'hi-IN' });
      expect(startRes.status).toBe(200);
      expect(startRes.body.helpline).toBe('1930');
      expect(startRes.body.portal).toBe('https://cybercrime.gov.in/');
      expect(startRes.body.urgentMessage).toContain('1930');
      expect(startRes.body.sessionId).toBeTruthy();

      const sessionId = startRes.body.sessionId;

      const collect1 = await request(app).post('/api/emergency/collect').send({
        sessionId,
        answer: 'Haan paise chale gaye',
        language: 'hi-IN',
      });
      expect(collect1.status).toBe(200);
      expect(collect1.body.completed).toBe(false);
      expect(collect1.body.nextQuestion).toBeTruthy();

      const skipRes = await request(app).post('/api/emergency/collect').send({
        sessionId,
        answer: '',
        language: 'hi-IN',
        skip: true,
      });
      expect(skipRes.status).toBe(200);

      const summaryRes = await request(app).post('/api/emergency/summary').send({
        sessionId,
        language: 'hi-IN',
      });
      expect(summaryRes.status).toBe(200);
      expect(summaryRes.body.summary).toContain('Not provided');
      expect(summaryRes.body.spokenSummary).toContain('1930');
    });
  });

  describe('Module C - Scam Drill', () => {
    it('runs a drill scenario, interrupts if OTP is shared, and evaluates', async () => {
      vi.spyOn(aiService, 'generateJSON').mockResolvedValue({
        ok: false,
        aiAvailable: false,
        error: 'Use deterministic drill fallback in unit test',
      });
      const startRes = await request(app).post('/api/drill/start').send({
        scenario: 'digital_arrest',
        language: 'en-IN',
      });
      expect(startRes.status).toBe(200);
      expect(startRes.body.scenarioId).toBeTruthy();
      expect(startRes.body.callerMessage).toContain('government department');

      const scenarioId = startRes.body.scenarioId;

      const turn1 = await request(app).post('/api/drill/respond').send({
        scenarioId,
        response: 'No, I will not send money. I will verify at my local police station.',
        turn: 1,
      });
      expect(turn1.status).toBe(200);
      expect(turn1.body.isComplete).toBe(false);

      const evalRes = await request(app).post('/api/drill/evaluate').send({ scenarioId });
      expect(evalRes.status).toBe(200);
      expect(evalRes.body.score).toBeGreaterThanOrEqual(70);
      expect(evalRes.body.recognizedWarnings.length).toBeGreaterThan(0);
    });

    it('interrupts drill if user shares an OTP', async () => {
      const startRes = await request(app).post('/api/drill/start').send({
        scenario: 'fake_kyc',
        language: 'en-IN',
      });
      const turn1 = await request(app).post('/api/drill/respond').send({
        scenarioId: startRes.body.scenarioId,
        response: 'My OTP is 654321',
        turn: 1,
      });
      expect(turn1.status).toBe(200);
      expect(turn1.body.isComplete).toBe(true);
      expect(turn1.body.safetyWarning).toBeTruthy();
    });
  });

  describe('Shared Voice Transcription Fallback', () => {
    it('returns 503 when transcription key is not configured', async () => {
      const origGroq = process.env.GROQ_API_KEY;
      const origGrok = process.env.GROK_API_KEY;
      delete process.env.GROQ_API_KEY;
      delete process.env.GROK_API_KEY;

      const res = await request(app).post('/api/voice/transcribe').send({
        audioBase64: 'SGVsbG8gd29ybGQ=',
        mimeType: 'audio/webm',
        language: 'en-IN',
      });

      if (origGroq) process.env.GROQ_API_KEY = origGroq;
      if (origGrok) process.env.GROK_API_KEY = origGrok;

      expect(res.status).toBe(503);
      expect(res.body.available).toBe(false);
    });
  });
});
