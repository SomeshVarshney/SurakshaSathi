export type SupportedLanguage = 'hi-IN' | 'en-IN' | 'hinglish';

export type ScamClassification = 'SCAM' | 'LOOKS_SAFE' | 'NOT_SURE';

export interface FollowUpAnswer {
  question: string;
  answer: string;
}

export interface ScamAnalyzeResponse {
  classification: ScamClassification;
  reason: string;
  nextAction: string;
  spokenResponse: string;
  followUpQuestion: string | null;
  aiAvailable: boolean;
  safetyNotice?: string;
}

export interface SyntheticScamExample {
  id: string;
  title: string;
  category: string;
  message: string;
  expectedClassification: ScamClassification;
}

export interface EmergencyStartResponse {
  sessionId: string;
  urgentMessage: string;
  helpline: string;
  portal: string;
  firstQuestion: string;
}

export interface EmergencyCollectResponse {
  nextQuestion: string | null;
  incidentData: Record<string, string>;
  completed: boolean;
  safetyNotice?: string;
}

export interface EmergencySummaryResponse {
  summary: string;
  spokenSummary: string;
  missingFields: string[];
  fields: Record<string, string>;
}

export type DrillScenarioId = 'fake_kyc' | 'fake_courier' | 'digital_arrest';

export interface DrillStartResponse {
  scenarioId: string;
  callerMessage: string;
}

export interface DrillRespondResponse {
  callerResponse: string;
  isComplete: boolean;
  safetyWarning: string | null;
}

export interface DrillEvaluateResponse {
  score: number;
  recognizedWarnings: string[];
  missedWarnings: string[];
  feedback: string;
  recommendedResponse: string;
}
