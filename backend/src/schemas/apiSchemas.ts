import { z } from 'zod';

export const LanguageSchema = z.enum(['hi-IN', 'en-IN', 'hinglish']);
export type SupportedLanguage = z.infer<typeof LanguageSchema>;

export const ScamClassificationSchema = z.enum(['SCAM', 'LOOKS_SAFE', 'NOT_SURE']);
export type ScamClassification = z.infer<typeof ScamClassificationSchema>;

export const ConversationTurnSchema = z.object({
  role: z.enum(['user', 'assistant']),
  text: z.string().max(1500),
  language: LanguageSchema.optional(),
});

export const ScamAnalyzeRequestSchema = z.object({
  message: z.string().trim().min(1, 'Message is required').max(3000),
  language: LanguageSchema.default('hi-IN'),
  recentLanguage: LanguageSchema.optional(),
  conversationHistory: z.array(ConversationTurnSchema).max(20).optional().default([]),
  voiceConfig: z
    .object({
      preferEdgeTts: z.boolean().optional().default(true),
      femaleVoiceOnly: z.boolean().optional().default(true),
    })
    .optional(),
  followUpAnswers: z
    .array(
      z.object({
        question: z.string().max(300),
        answer: z.string().max(500),
      })
    )
    .max(2)
    .default([]),
});

export const ScamAnalyzeResponseSchema = z.object({
  classification: ScamClassificationSchema,
  reason: z.string().min(1),
  nextAction: z.string().min(1),
  spokenResponse: z.string().min(1),
  speechText: z.string().min(1).optional(),
  detectedLanguage: LanguageSchema.optional(),
  voiceName: z.enum(['hi-IN-SwaraNeural', 'en-IN-NeerjaNeural']).optional(),
  languageSwitched: z.boolean().optional(),
  followUpQuestion: z.string().nullable(),
  aiAvailable: z.boolean(),
  safetyNotice: z.string().optional(),
});

export const ScamSummaryRequestSchema = z.object({
  conversationHistory: z.array(ConversationTurnSchema).min(1).max(30),
  classification: ScamClassificationSchema.default('NOT_SURE'),
  preferredLanguage: LanguageSchema.default('hi-IN'),
});

export const EmergencyStartRequestSchema = z.object({
  language: LanguageSchema.default('hi-IN'),
});

export const EmergencyCollectRequestSchema = z.object({
  sessionId: z.string().trim().min(1).max(100),
  answer: z.string().trim().max(1000),
  language: LanguageSchema.default('hi-IN'),
  skip: z.boolean().optional().default(false),
});

export const EmergencySummaryRequestSchema = z.object({
  sessionId: z.string().trim().min(1).max(100),
  language: LanguageSchema.default('hi-IN'),
});

export const DrillScenarioIdSchema = z.enum(['fake_kyc', 'fake_courier', 'digital_arrest']);
export type DrillScenarioId = z.infer<typeof DrillScenarioIdSchema>;

export const DrillStartRequestSchema = z.object({
  scenario: DrillScenarioIdSchema,
  language: LanguageSchema.default('hi-IN'),
});

export const DrillRespondRequestSchema = z.object({
  scenarioId: z.string().trim().min(1).max(100),
  response: z.string().trim().min(1).max(1000),
  turn: z.number().int().min(1).max(10).default(1),
  language: LanguageSchema.optional(),
});

export const DrillEvaluateRequestSchema = z.object({
  scenarioId: z.string().trim().min(1).max(100),
  language: LanguageSchema.optional(),
});

export type ScamAnalyzeRequest = z.infer<typeof ScamAnalyzeRequestSchema>;
export type ScamAnalyzeResponse = z.infer<typeof ScamAnalyzeResponseSchema>;
export type EmergencyCollectRequest = z.infer<typeof EmergencyCollectRequestSchema>;
export type EmergencySummaryRequest = z.infer<typeof EmergencySummaryRequestSchema>;
export type DrillStartRequest = z.infer<typeof DrillStartRequestSchema>;
export type DrillRespondRequest = z.infer<typeof DrillRespondRequestSchema>;
export type DrillEvaluateRequest = z.infer<typeof DrillEvaluateRequestSchema>;
