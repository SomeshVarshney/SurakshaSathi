import {
  DrillEvaluateResponse,
  DrillRespondResponse,
  DrillScenarioId,
  DrillStartResponse,
  EmergencyCollectResponse,
  EmergencyStartResponse,
  EmergencySummaryResponse,
  FollowUpAnswer,
  ScamAnalyzeResponse,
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
    followUpAnswers: FollowUpAnswer[] = []
  ): Promise<ScamAnalyzeResponse> {
    return postJson<ScamAnalyzeResponse>('/scam/analyze', {
      message,
      language,
      followUpAnswers,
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
};
