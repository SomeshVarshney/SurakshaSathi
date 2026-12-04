import { buildScamAnalysisSystemPrompt } from '../prompts/scamAnalysis';
import {
  ScamAnalyzeRequest,
  ScamAnalyzeResponse,
  ScamClassification,
  SupportedLanguage,
} from '../schemas/apiSchemas';
import { aiService } from './aiService';
import { isValidClassification, sanitizeUserInput, validateModelOutput } from './safetyService';

interface AIScamRawResponse {
  classification?: unknown;
  reason?: unknown;
  nextAction?: unknown;
  spokenResponse?: unknown;
  followUpQuestion?: unknown;
}

const MAX_FOLLOW_UPS = 2;

function getLocalizedUnavailableResponse(
  language: SupportedLanguage,
  safetyNotice?: string
): ScamAnalyzeResponse {
  if (language === 'hi-IN') {
    return {
      classification: 'NOT_SURE',
      reason: 'AI vishleshan abhi uplabdh nahi hai, isliye hum pakka faisla nahi de sakte.',
      nextAction: 'Kisi ko OTP, PIN ya paise mat bhejiye. Bank ke official number par khud sampark karein.',
      spokenResponse:
        'Abhi AI jaanch uplabdh nahi hai, isliye main pakka nahi keh sakta. Kripaya OTP, PIN ya paise kisi ko mat dijiye. Apne bank ke official number par khud call karke verify karein.',
      followUpQuestion: null,
      aiAvailable: false,
      ...(safetyNotice ? { safetyNotice } : {}),
    };
  }
  if (language === 'hinglish') {
    return {
      classification: 'NOT_SURE',
      reason: 'AI analysis abhi available nahi hai, isliye sure classification nahi de sakte.',
      nextAction: 'OTP, PIN ya money transfer mat karein. Bank ke official number par khud call karein.',
      spokenResponse:
        'AI analysis abhi temporarily unavailable hai, isliye main sure nahi keh sakta. Please OTP, PIN ya paise kisi ko mat bhejein. Apne bank ke official number par khud verify karein.',
      followUpQuestion: null,
      aiAvailable: false,
      ...(safetyNotice ? { safetyNotice } : {}),
    };
  }
  return {
    classification: 'NOT_SURE',
    reason: 'AI analysis is temporarily unavailable, so a definitive check could not be completed.',
    nextAction: 'Do not share OTP, PIN, or send money. Verify directly using your bank official number.',
    spokenResponse:
      'AI analysis is temporarily unavailable, so I am not sure right now. Please do not share any OTP, PIN, or send money. Verify directly using your bank official number.',
    followUpQuestion: null,
    aiAvailable: false,
    ...(safetyNotice ? { safetyNotice } : {}),
  };
}

export async function analyzeScamReport(input: ScamAnalyzeRequest): Promise<ScamAnalyzeResponse> {
  const { message, language, followUpAnswers } = input;

  // 1. Pre-AI sanitization: redact any credentials before logging or sending to AI
  const sanitizedMain = sanitizeUserInput(message, language);
  const sanitizedFollowUps = followUpAnswers.map((item) => ({
    question: item.question,
    answer: sanitizeUserInput(item.answer, language),
  }));

  const anySensitive =
    sanitizedMain.containsSensitiveData || sanitizedFollowUps.some((f) => f.answer.containsSensitiveData);
  const safetyNotice = anySensitive
    ? sanitizedMain.warningMessage ||
      sanitizedFollowUps.find((f) => f.answer.warningMessage)?.answer.warningMessage ||
      undefined
    : undefined;

  // 2. Enforce max 2 follow-up questions
  const followUpCount = sanitizedFollowUps.length;
  const canAskFollowUp = followUpCount < MAX_FOLLOW_UPS;

  // 3. Call AI service if configured
  const systemPrompt = buildScamAnalysisSystemPrompt(language);
  const followUpSummary = sanitizedFollowUps
    .map((f, idx) => `Q${idx + 1}: ${f.question}\nA${idx + 1}: ${f.answer.sanitizedText}`)
    .join('\n');

  const userPrompt = `User message/call description:
"${sanitizedMain.sanitizedText}"
${followUpSummary ? `\nFollow-up answers (${followUpCount}/${MAX_FOLLOW_UPS}):\n${followUpSummary}` : ''}
${canAskFollowUp ? 'You may ask 1 short followUpQuestion only if needed, otherwise set followUpQuestion to null.' : 'Maximum follow-up questions reached. You MUST set followUpQuestion to null.'}`;

  const aiResult = await aiService.generateJSON<AIScamRawResponse>(systemPrompt, userPrompt);

  if (!aiResult.ok || !aiResult.data) {
    return getLocalizedUnavailableResponse(language, safetyNotice);
  }

  // 4. Post-AI schema & safety validation
  const raw = aiResult.data;
  const classification: ScamClassification = isValidClassification(raw.classification)
    ? raw.classification
    : 'NOT_SURE';

  const reason = typeof raw.reason === 'string' && raw.reason.trim() ? raw.reason.trim() : 'Suspicious pattern checked.';
  const nextAction =
    typeof raw.nextAction === 'string' && raw.nextAction.trim()
      ? raw.nextAction.trim()
      : 'Verify through official channels before taking any action.';
  const spokenRaw =
    typeof raw.spokenResponse === 'string' && raw.spokenResponse.trim()
      ? raw.spokenResponse.trim()
      : `${reason} ${nextAction}`;

  const reasonCheck = validateModelOutput(reason);
  const actionCheck = validateModelOutput(nextAction);
  const spokenCheck = validateModelOutput(spokenRaw);

  if (!reasonCheck.isSafe || !actionCheck.isSafe || !spokenCheck.isSafe) {
    // Reject unsafe AI output and return safe fallback
    return {
      classification: 'NOT_SURE',
      reason: 'Could not verify safely.',
      nextAction: 'Do not share OTP, PIN, or money. Contact your bank through its official number.',
      spokenResponse:
        language === 'hi-IN'
          ? 'Kripaya kisi ko OTP, PIN ya paise mat bhejiye. Apne bank ke official number par sampark karein.'
          : 'Please do not share OTP, PIN, or send money. Contact your bank through its official number.',
      followUpQuestion: null,
      aiAvailable: true,
      safetyNotice,
    };
  }

  let followUpQuestion: string | null = null;
  if (canAskFollowUp && typeof raw.followUpQuestion === 'string' && raw.followUpQuestion.trim().length > 0) {
    const qCheck = validateModelOutput(raw.followUpQuestion.trim());
    if (qCheck.isSafe) {
      followUpQuestion = qCheck.sanitizedText;
    }
  }

  return {
    classification,
    reason: reasonCheck.sanitizedText,
    nextAction: actionCheck.sanitizedText,
    spokenResponse: safetyNotice ? `${safetyNotice} ${spokenCheck.sanitizedText}` : spokenCheck.sanitizedText,
    followUpQuestion,
    aiAvailable: true,
    ...(safetyNotice ? { safetyNotice } : {}),
  };
}
