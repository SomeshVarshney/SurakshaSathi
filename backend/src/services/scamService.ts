import { buildScamAnalysisSystemPrompt } from '../prompts/scamAnalysis';
import {
  ScamAnalyzeRequest,
  ScamAnalyzeResponse,
  ScamClassification,
  SupportedLanguage,
} from '../schemas/apiSchemas';
import { aiService } from './aiService';
import { detectUserLanguage } from './languageDetectionService';
import { isValidClassification, sanitizeUserInput, validateModelOutput } from './safetyService';
import { getEdgeVoiceForLanguage } from './ttsService';

interface AIScamRawResponse {
  classification?: unknown;
  reason?: unknown;
  nextAction?: unknown;
  spokenResponse?: unknown;
  speechText?: unknown;
  followUpQuestion?: unknown;
}

const MAX_FOLLOW_UPS = 2;

function detectsMoneyAlreadyLost(text: string): boolean {
  return /\b(lost money|money gone|debited|paise chale gaye|paise kat gaye|paise gaye|loot|scammed me|transferred money|paise bhej diye)\b/i.test(
    text
  ) || /पैसे\s*(चले\s*गए|कट\s*गए|गए|भेज\s*दिए)/.test(text);
}

function getImmediate1930Prefix(language: SupportedLanguage): string {
  if (language === 'hi-IN') {
    return 'अभी 1930 पर कॉल करें और अपने बैंक को उसके आधिकारिक नंबर से संपर्क करें।';
  }
  if (language === 'hinglish') {
    return 'Abhi 1930 par call karein aur apne bank ko uske official number se sampark karein.';
  }
  return 'Call 1930 immediately and contact your bank using its official number.';
}

function getLocalizedUnavailableResponse(
  language: SupportedLanguage,
  moneyLost: boolean,
  safetyNotice?: string
): ScamAnalyzeResponse {
  const voiceName = getEdgeVoiceForLanguage(language);
  const emergencyPrefix = moneyLost ? `${getImmediate1930Prefix(language)} ` : '';

  if (language === 'hi-IN') {
    const msg = `${emergencyPrefix}अभी AI जांच उपलब्ध नहीं है, इसलिए मैं पक्का नहीं कह सकता। कृपया OTP, PIN या पैसे किसी को न दें। अपने बैंक के आधिकारिक नंबर पर खुद कॉल करके जांच करें।`;
    return {
      classification: 'NOT_SURE',
      reason: 'AI विश्लेषण अभी उपलब्ध नहीं है, इसलिए हम पक्का फैसला नहीं दे सकते।',
      nextAction: moneyLost
        ? getImmediate1930Prefix('hi-IN')
        : 'किसी को OTP, PIN या पैसे न भेजें। बैंक के आधिकारिक नंबर पर खुद संपर्क करें।',
      spokenResponse: msg,
      speechText: msg,
      detectedLanguage: 'hi-IN',
      voiceName,
      followUpQuestion: null,
      aiAvailable: false,
      ...(safetyNotice ? { safetyNotice } : {}),
    };
  }
  if (language === 'hinglish') {
    const msg = `${emergencyPrefix}AI analysis abhi unavailable hai, isliye main sure nahi keh sakta. Please OTP, PIN ya paise kisi ko mat bhejein. Apne bank ke official number par khud verify karein.`;
    return {
      classification: 'NOT_SURE',
      reason: 'AI analysis abhi available nahi hai, isliye sure classification nahi de sakte.',
      nextAction: moneyLost
        ? getImmediate1930Prefix('hinglish')
        : 'OTP, PIN ya money transfer mat karein. Bank ke official number par khud call karein.',
      spokenResponse: msg,
      speechText: `${emergencyPrefix}AI एनालिसिस अभी उपलब्ध नहीं है। कृपया OTP, PIN या पैसे किसी को मत भेजें।`,
      detectedLanguage: 'hinglish',
      voiceName,
      followUpQuestion: null,
      aiAvailable: false,
      ...(safetyNotice ? { safetyNotice } : {}),
    };
  }
  const msg = `${emergencyPrefix}AI analysis is temporarily unavailable, so I am not sure right now. Please do not share any OTP, PIN, or send money. Verify directly using your bank official number.`;
  return {
    classification: 'NOT_SURE',
    reason: 'AI analysis is temporarily unavailable, so a definitive check could not be completed.',
    nextAction: moneyLost
      ? getImmediate1930Prefix('en-IN')
      : 'Do not share OTP, PIN, or send money. Verify directly using your bank official number.',
    spokenResponse: msg,
    speechText: msg,
    detectedLanguage: 'en-IN',
    voiceName,
    followUpQuestion: null,
    aiAvailable: false,
    ...(safetyNotice ? { safetyNotice } : {}),
  };
}

export async function analyzeScamReport(input: ScamAnalyzeRequest): Promise<ScamAnalyzeResponse> {
  const { message, language, recentLanguage, conversationHistory = [], followUpAnswers } = input;

  // 1. Pre-AI sanitization: redact any credentials before logging or sending to AI
  const sanitizedMain = sanitizeUserInput(message, language);
  const sanitizedFollowUps = followUpAnswers.map((item) => ({
    question: item.question,
    answer: sanitizeUserInput(item.answer, language),
  }));

  // 2. Detect user's actual spoken/written language (overrides UI preference when clear)
  const latestText =
    sanitizedFollowUps.length > 0
      ? sanitizedFollowUps[sanitizedFollowUps.length - 1].answer.sanitizedText
      : sanitizedMain.sanitizedText;

  const langDetection = detectUserLanguage(latestText, recentLanguage || null, language);
  const activeLanguage = langDetection.detectedLanguage;
  const voiceName = getEdgeVoiceForLanguage(activeLanguage);

  const anySensitive =
    sanitizedMain.containsSensitiveData || sanitizedFollowUps.some((f) => f.answer.containsSensitiveData);
  const safetyNotice = anySensitive
    ? sanitizeUserInput(message, activeLanguage).warningMessage ||
      sanitizedMain.warningMessage ||
      sanitizedFollowUps.find((f) => f.answer.warningMessage)?.answer.warningMessage ||
      undefined
    : undefined;

  const moneyLost = detectsMoneyAlreadyLost(
    `${sanitizedMain.sanitizedText} ${sanitizedFollowUps.map((f) => f.answer.sanitizedText).join(' ')}`
  );

  // 3. Enforce max 2 follow-up questions
  const followUpCount = sanitizedFollowUps.length;
  const canAskFollowUp = followUpCount < MAX_FOLLOW_UPS;

  // 4. Call AI service
  const systemPrompt = buildScamAnalysisSystemPrompt(activeLanguage, language);
  const followUpSummary = sanitizedFollowUps
    .map((f, idx) => `Q${idx + 1}: ${f.question}\nA${idx + 1}: ${f.answer.sanitizedText}`)
    .join('\n');

  const historySummary =
    conversationHistory.length > 0
      ? `\nRecent conversation history:\n${conversationHistory
          .slice(-6)
          .map((t) => `${t.role === 'user' ? 'User' : 'Assistant'}: ${sanitizeUserInput(t.text, activeLanguage).sanitizedText}`)
          .join('\n')}`
      : '';

  const userPrompt = `Preferred UI language: ${language}
Detected user language: ${activeLanguage}
Voice output: ${voiceName}
User message/call description:
"${sanitizedMain.sanitizedText}"
${historySummary}
${followUpSummary ? `\nFollow-up answers (${followUpCount}/${MAX_FOLLOW_UPS}):\n${followUpSummary}` : ''}
${canAskFollowUp ? 'You may ask 1 short followUpQuestion only if needed, otherwise set followUpQuestion to null.' : 'Maximum follow-up questions reached. You MUST set followUpQuestion to null.'}`;

  const aiResult = await aiService.generateJSON<AIScamRawResponse>(systemPrompt, userPrompt);

  if (!aiResult.ok || !aiResult.data) {
    return {
      ...getLocalizedUnavailableResponse(activeLanguage, moneyLost, safetyNotice),
      languageSwitched: Boolean(langDetection.switchedFrom),
    };
  }

  // 5. Post-AI schema & safety validation
  const raw = aiResult.data;
  const classification: ScamClassification = isValidClassification(raw.classification)
    ? raw.classification
    : 'NOT_SURE';

  const reason = typeof raw.reason === 'string' && raw.reason.trim() ? raw.reason.trim() : 'Suspicious pattern checked.';
  let nextAction =
    typeof raw.nextAction === 'string' && raw.nextAction.trim()
      ? raw.nextAction.trim()
      : 'Verify through official channels before taking any action.';
  const spokenRaw =
    typeof raw.spokenResponse === 'string' && raw.spokenResponse.trim()
      ? raw.spokenResponse.trim()
      : `${reason} ${nextAction}`;
  const speechRaw =
    typeof raw.speechText === 'string' && raw.speechText.trim() ? raw.speechText.trim() : spokenRaw;

  const reasonCheck = validateModelOutput(reason);
  const actionCheck = validateModelOutput(nextAction);
  const spokenCheck = validateModelOutput(spokenRaw);
  const speechCheck = validateModelOutput(speechRaw);

  if (!reasonCheck.isSafe || !actionCheck.isSafe || !spokenCheck.isSafe) {
    const safeMsg =
      activeLanguage === 'hi-IN'
        ? 'कृपया किसी को OTP, PIN या पैसे न भेजें। अपने बैंक के आधिकारिक नंबर पर संपर्क करें।'
        : 'Please do not share OTP, PIN, or send money. Contact your bank through its official number.';
    return {
      classification: 'NOT_SURE',
      reason: 'Could not verify safely.',
      nextAction: safeMsg,
      spokenResponse: moneyLost ? `${getImmediate1930Prefix(activeLanguage)} ${safeMsg}` : safeMsg,
      speechText: moneyLost ? `${getImmediate1930Prefix(activeLanguage)} ${safeMsg}` : safeMsg,
      detectedLanguage: activeLanguage,
      voiceName,
      languageSwitched: Boolean(langDetection.switchedFrom),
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

  const emergencyPrefix = moneyLost ? `${getImmediate1930Prefix(activeLanguage)} ` : '';
  if (moneyLost && !actionCheck.sanitizedText.includes('1930')) {
    nextAction = `${getImmediate1930Prefix(activeLanguage)} ${actionCheck.sanitizedText}`;
  } else {
    nextAction = actionCheck.sanitizedText;
  }

  const finalSpoken = `${emergencyPrefix}${safetyNotice ? `${safetyNotice} ` : ''}${spokenCheck.sanitizedText}`.trim();
  const finalSpeechText = `${emergencyPrefix}${safetyNotice ? `${safetyNotice} ` : ''}${
    speechCheck.isSafe ? speechCheck.sanitizedText : spokenCheck.sanitizedText
  }`.trim();

  return {
    classification,
    reason: reasonCheck.sanitizedText,
    nextAction,
    spokenResponse: finalSpoken,
    speechText: finalSpeechText,
    detectedLanguage: activeLanguage,
    voiceName,
    languageSwitched: Boolean(langDetection.switchedFrom),
    followUpQuestion,
    aiAvailable: true,
    ...(safetyNotice ? { safetyNotice } : {}),
  };
}
