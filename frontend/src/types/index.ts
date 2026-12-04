export type SupportedLanguage = 'hi-IN' | 'en-IN' | 'hinglish';

export type ScamClassification = 'SCAM' | 'LOOKS_SAFE' | 'NOT_SURE';

export type ConversationState =
  | 'ready'
  | 'listening'
  | 'processing'
  | 'thinking'
  | 'speaking'
  | 'interrupted'
  | 'error';

export interface ConversationTurn {
  role: 'user' | 'assistant';
  text: string;
  language?: SupportedLanguage;
}

export interface FollowUpAnswer {
  question: string;
  answer: string;
}

export interface ScamAnalyzeResponse {
  classification: ScamClassification;
  reason: string;
  nextAction: string;
  spokenResponse: string;
  speechText?: string;
  detectedLanguage?: SupportedLanguage;
  voiceName?: 'hi-IN-SwaraNeural' | 'en-IN-NeerjaNeural';
  languageSwitched?: boolean;
  followUpQuestion: string | null;
  aiAvailable: boolean;
  safetyNotice?: string;
}

export interface BilingualSummaryResponse {
  summary: {
    english: string;
    hindi: string;
  };
  classification: ScamClassification;
  warning_signs: {
    english: string[];
    hindi: string[];
  };
  recommended_actions: {
    english: string[];
    hindi: string[];
  };
  confirmed_facts: string[];
  unknown_information: string[];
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
  detectedLanguage?: SupportedLanguage;
  incidentData: Record<string, string>;
  completed: boolean;
  safetyNotice?: string;
}

export interface EmergencySummaryResponse {
  summary: string;
  spokenSummary: string;
  missingFields: string[];
  fields: Record<string, string>;
  bilingualSummary?: BilingualSummaryResponse;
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
