import {
  BilingualSummaryResponse,
  ConversationTurn,
  DrillEvaluateResponse,
  DrillRespondResponse,
  DrillScenarioId,
  DrillStartResponse,
  EmergencyCollectResponse,
  EmergencyStartResponse,
  EmergencySummaryResponse,
  FollowUpAnswer,
  ScamAnalyzeResponse,
  ScamClassification,
  SupportedLanguage,
  SyntheticScamExample,
} from '../types';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

async function postJson<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.error || `Request failed with status ${res.status}`);
  }

  return res.json() as Promise<T>;
}

export const apiService = {
  async analyzeScam(
    message: string,
    language: SupportedLanguage,
    followUpAnswers: FollowUpAnswer[] = [],
    options?: {
      recentLanguage?: SupportedLanguage;
      conversationHistory?: ConversationTurn[];
    }
  ): Promise<ScamAnalyzeResponse> {
    return postJson<ScamAnalyzeResponse>('/scam/analyze', {
      message,
      language,
      followUpAnswers,
      recentLanguage: options?.recentLanguage,
      conversationHistory: options?.conversationHistory || [],
      voiceConfig: { preferEdgeTts: true, femaleVoiceOnly: true },
    });
  },

  async getScamSummary(
    conversationHistory: ConversationTurn[],
    classification: ScamClassification,
    preferredLanguage: SupportedLanguage
  ): Promise<BilingualSummaryResponse> {
    return postJson<BilingualSummaryResponse>('/scam/summary', {
      conversationHistory,
      classification,
      preferredLanguage,
    });
  },

  async getScamExamples(): Promise<SyntheticScamExample[]> {
    const res = await fetch(`${API_BASE}/scam/examples`);
    if (!res.ok) return [];
    const data = (await res.json()) as { examples: SyntheticScamExample[] };
    return data.examples;
  },

  async startEmergency(language: SupportedLanguage): Promise<EmergencyStartResponse> {
    return postJson<EmergencyStartResponse>('/emergency/start', { language });
  },

  async collectEmergency(
    sessionId: string,
    answer: string,
    language: SupportedLanguage,
    skip = false
  ): Promise<EmergencyCollectResponse> {
    return postJson<EmergencyCollectResponse>('/emergency/collect', {
      sessionId,
      answer,
      language,
      skip,
    });
  },

  async getEmergencySummary(
    sessionId: string,
    language: SupportedLanguage
  ): Promise<EmergencySummaryResponse> {
    return postJson<EmergencySummaryResponse>('/emergency/summary', {
      sessionId,
      language,
    });
  },

  async startDrill(
    scenario: DrillScenarioId,
    language: SupportedLanguage
  ): Promise<DrillStartResponse> {
    return postJson<DrillStartResponse>('/drill/start', { scenario, language });
  },

  async respondDrill(
    scenarioId: string,
    response: string,
    turn: number
  ): Promise<DrillRespondResponse> {
    return postJson<DrillRespondResponse>('/drill/respond', {
      scenarioId,
      response,
      turn,
    });
  },

  async evaluateDrill(scenarioId: string): Promise<DrillEvaluateResponse> {
    return postJson<DrillEvaluateResponse>('/drill/evaluate', { scenarioId });
  },

  async transcribeAudio(
    audioBase64: string,
    mimeType: string,
    language: SupportedLanguage
  ): Promise<{ available: boolean; transcript?: string; error?: string }> {
    return postJson<{ available: boolean; transcript?: string; error?: string }>('/voice/transcribe', {
      audioBase64,
      mimeType,
      language,
    });
  },

  async synthesizeEdgeTts(text: string, language: SupportedLanguage): Promise<string | null> {
    try {
      const res = await fetch(`${API_BASE}/voice/tts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, language }),
      });
      if (!res.ok) return null;
      const blob = await res.blob();
      return URL.createObjectURL(blob);
    } catch {
      return null;
    }
  },
};
