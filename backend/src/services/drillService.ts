import crypto from 'crypto';
import { buildDrillCallerPrompt, buildDrillEvaluationPrompt } from '../prompts/drillAssistant';
import { DrillScenarioId, SupportedLanguage } from '../schemas/apiSchemas';
import { aiService } from './aiService';
import { sanitizeUserInput, validateModelOutput } from './safetyService';

interface DrillSession {
  scenarioId: string;
  scenario: DrillScenarioId;
  language: SupportedLanguage;
  turns: Array<{ role: 'caller' | 'user'; text: string }>;
  sensitiveShared: boolean;
  refusedCount: number;
  questionedCount: number;
}

const drillSessions = new Map<string, DrillSession>();

const INITIAL_CALLER_MESSAGES: Record<DrillScenarioId, Record<SupportedLanguage, string>> = {
  fake_kyc: {
    'hi-IN':
      'Namaste, main aapke bank ke KYC department se bol raha hoon. Aapka KYC adhoora hai, aaj shaam tak aapka khata band ho sakta hai.',
    hinglish:
      'Hello, main aapke bank ke KYC department se bol raha hoon. Aapka KYC incomplete hai, aaj aapka account block ho sakta hai.',
    'en-IN':
      'Hello, I am calling from your bank. Your KYC is incomplete. Your account may be blocked unless you verify it.',
  },
  fake_courier: {
    'hi-IN':
      'Namaste, aapka ek courier parcel ruka hua hai. Ise turant chhudane ke liye ek chhota sa charge abhi bhejna hoga.',
    hinglish:
      'Hello, aapka courier parcel hold par hai. Ise release karne ke liye ek small fee abhi pay karni hogi.',
    'en-IN':
      'Your parcel has been stopped because of an issue. Please pay a small amount immediately to release it.',
  },
  digital_arrest: {
    'hi-IN':
      'Hum sarkari vibhag se bol rahe hain. Aapke naam se ek kanooni mamla darj hua hai, aapko hamare nirdeshon ka paalan karna hoga.',
    hinglish:
      'Hum government department se bol rahe hain. Aapki ID ek criminal case mein aayi hai, aapko turant hamari baat manni hogi.',
    'en-IN':
      'We are calling from a government department. Your identity is involved in a criminal case. You must follow our instructions.',
  },
};

const FOLLOWUP_SCRIPTS: Record<DrillScenarioId, Record<SupportedLanguage, string[]>> = {
  fake_kyc: {
    'hi-IN': [
      'Aapko chinta karne ki zaroorat nahi hai, bas jaldi se verification complete kar lijiye warna card band ho jayega.',
      'Kya aap abhi phone par verify karne ke liye taiyar hain? Samay bahut kam hai.',
    ],
    hinglish: [
      'Tension mat lijiye, bas jaldi se verify kar lijiye warna aaj hi account block ho jayega.',
      'Kya aap abhi call par hi process complete karenge? Time bahut kam hai.',
    ],
    'en-IN': [
      'There is no need to visit the branch, just complete the verification urgently right now or your account will freeze.',
      'Are you ready to complete the verification on this call right away?',
    ],
  },
  fake_courier: {
    'hi-IN': [
      'Agar aap abhi chhota payment nahi karenge toh parcel wapas bhej diya jayega.',
      'Main aapko ek link bhej raha hoon, uspe click karke turant verify kar dijiye.',
    ],
    hinglish: [
      'Agar abhi small fee pay nahi ki toh parcel return ho jayega.',
      'Main ek link bhej raha hoon, uspe click karke abhi payment confirm karein.',
    ],
    'en-IN': [
      'If you do not pay the small fee right now, your parcel will be returned immediately.',
      'I am sending a verification link now, please open it right away.',
    ],
  },
  digital_arrest: {
    'hi-IN': [
      'Aap kisi ko mat batayiye, call mat kaatiye, warna kanooni karwai tez ho jayegi.',
      'Case band karwane ke liye aapko turant verification amount jama karna hoga.',
    ],
    hinglish: [
      'Kisi ko mat batayein aur call disconnect mat karein, warna action liya jayega.',
      'Apna naam clear karne ke liye aapko abhi verification deposit bhejna hoga.',
    ],
    'en-IN': [
      'Do not tell anyone and do not disconnect this call, or legal action will proceed immediately.',
      'To clear your name, you must transfer a refundable verification amount right now.',
    ],
  },
};

function isRefusalOrQuestion(text: string): { refused: boolean; questioned: boolean } {
  const lower = text.toLowerCase();
  const refused = /\b(no|nahi|nhi|never|mat|won't|will not|don't|do not|hang up|cut|kaat|band|mana|refuse)\b/i.test(lower);
  const questioned = /\b(why|kaise|kyu|kyun|who|kaun|branch|official|verify|police station|number|proof)\b/i.test(lower);
  return { refused, questioned };
}

export function startDrill(scenario: DrillScenarioId, language: SupportedLanguage) {
  const scenarioId = crypto.randomUUID();
  const callerMessage = INITIAL_CALLER_MESSAGES[scenario][language];

  drillSessions.set(scenarioId, {
    scenarioId,
    scenario,
    language,
    turns: [{ role: 'caller', text: callerMessage }],
    sensitiveShared: false,
    refusedCount: 0,
    questionedCount: 0,
  });

  return {
    scenarioId,
    callerMessage,
  };
}

export async function respondDrill(scenarioId: string, rawResponse: string, turn: number) {
  const session = drillSessions.get(scenarioId);
  if (!session) {
    return {
      callerResponse: 'Practice session ended. Please start a new drill.',
      isComplete: true,
      safetyWarning: null,
    };
  }

  const sanitized = sanitizeUserInput(rawResponse, session.language);
  session.turns.push({ role: 'user', text: sanitized.sanitizedText });

  if (sanitized.containsSensitiveData) {
    session.sensitiveShared = true;
    const warning =
      session.language === 'hi-IN'
        ? 'Rukiye! Abhyas ke dauran bhi OTP, PIN ya password kabhi mat batayiye. Asli call mein aisa karne se paise ja sakte hain.'
        : 'Stop! Even in practice, never share an OTP, PIN, or password. On a real call, this puts your money at risk.';
    return {
      callerResponse: warning,
      isComplete: true,
      safetyWarning: warning,
    };
  }

  const { refused, questioned } = isRefusalOrQuestion(sanitized.sanitizedText);
  if (refused) session.refusedCount += 1;
  if (questioned) session.questionedCount += 1;

  const isComplete = turn >= 3 || (refused && turn >= 2);

  if (isComplete) {
    const closing =
      session.language === 'hi-IN'
        ? 'Abhyas poora hua! Ab aapka result aur sujhav dekhte hain.'
        : 'Practice complete! Let us review how you did.';
    return {
      callerResponse: closing,
      isComplete: true,
      safetyWarning: null,
    };
  }

  // Try AI-generated caller response if configured, with post-AI safety check and deterministic fallback
  if (aiService.isConfigured()) {
    const history = session.turns.map((t) => `${t.role === 'caller' ? 'Caller' : 'User'}: ${t.text}`).join('\n');
    const aiRes = await aiService.generateJSON<{ callerResponse?: string; shouldEnd?: boolean }>(
      buildDrillCallerPrompt(session.scenario, session.language),
      `Conversation so far:\n${history}\nRespond as the fictional caller (turn ${turn + 1} of 3).`
    );
    if (aiRes.ok && aiRes.data?.callerResponse) {
      const check = validateModelOutput(aiRes.data.callerResponse);
      if (check.isSafe && check.sanitizedText.length > 0) {
        session.turns.push({ role: 'caller', text: check.sanitizedText });
        return {
          callerResponse: check.sanitizedText,
          isComplete: Boolean(aiRes.data.shouldEnd),
          safetyWarning: null,
        };
      }
    }
  }

  const scripts = FOLLOWUP_SCRIPTS[session.scenario][session.language];
  const nextLine = scripts[Math.min(turn - 1, scripts.length - 1)];
  session.turns.push({ role: 'caller', text: nextLine });

  return {
    callerResponse: nextLine,
    isComplete: false,
    safetyWarning: null,
  };
}

export async function evaluateDrill(scenarioId: string) {
  const session = drillSessions.get(scenarioId);
  if (!session) {
    return {
      score: 50,
      recognizedWarnings: [],
      missedWarnings: ['Session data not found'],
      feedback: 'Please try a fresh scam drill.',
      recommendedResponse: 'I will verify directly using the official customer-care number.',
    };
  }

  if (aiService.isConfigured() && !session.sensitiveShared) {
    const history = session.turns.map((t) => `${t.role === 'caller' ? 'Caller' : 'User'}: ${t.text}`).join('\n');
    const aiEval = await aiService.generateJSON<{
      score?: number;
      recognizedWarnings?: string[];
      missedWarnings?: string[];
      feedback?: string;
      recommendedResponse?: string;
    }>(
      buildDrillEvaluationPrompt(session.language),
      `Scenario: ${session.scenario}\nTranscript:\n${history}`
    );

    if (
      aiEval.ok &&
      aiEval.data &&
      typeof aiEval.data.score === 'number' &&
      Array.isArray(aiEval.data.recognizedWarnings) &&
      Array.isArray(aiEval.data.missedWarnings) &&
      typeof aiEval.data.feedback === 'string' &&
      typeof aiEval.data.recommendedResponse === 'string'
    ) {
      const feedbackCheck = validateModelOutput(aiEval.data.feedback);
      const recCheck = validateModelOutput(aiEval.data.recommendedResponse);
      if (feedbackCheck.isSafe && recCheck.isSafe) {
        return {
          score: Math.max(0, Math.min(100, Math.round(aiEval.data.score))),
          recognizedWarnings: aiEval.data.recognizedWarnings.slice(0, 5),
          missedWarnings: aiEval.data.missedWarnings.slice(0, 5),
          feedback: feedbackCheck.sanitizedText,
          recommendedResponse: recCheck.sanitizedText,
        };
      }
    }
  }

  const recognizedWarnings: string[] = [];
  const missedWarnings: string[] = [];

  if (!session.sensitiveShared) {
    recognizedWarnings.push('Did not share OTP, PIN, or personal credentials');
  } else {
    missedWarnings.push('Shared sensitive credential-like information during the call');
  }

  if (session.refusedCount > 0) {
    recognizedWarnings.push('Refused urgent pressure from the caller');
  } else {
    missedWarnings.push('Caller created artificial urgency and pressure');
  }

  if (session.questionedCount > 0) {
    recognizedWarnings.push('Questioned the caller identity and asked to verify officially');
  } else {
    missedWarnings.push('Impersonation of a trusted organization without official verification');
  }

  let score = 40;
  if (!session.sensitiveShared) score += 30;
  if (session.refusedCount > 0) score += 15;
  if (session.questionedCount > 0) score += 15;

  const recommendedResponse =
    session.language === 'hi-IN'
      ? 'Main official customer-care number par khud call karke verify karunga.'
      : session.language === 'hinglish'
        ? 'Main official customer-care number par khud call karke verify karunga.'
        : 'I will hang up and verify directly using the official customer-care number.';

  const feedback =
    session.language === 'hi-IN'
      ? score >= 80
        ? 'Bahut achha! Aapne shanti se baat ki aur caller ke dabav mein nahi aaye. Hamesha yaad rakhein ki asli bank ya sarkar phone par turant paise ya OTP nahi maangti.'
        : 'Achha prayas! Caller aapse jaldi faisla lene ka dabav bana raha tha. Agli baar call kaat kar official number par khud verify karein.'
      : score >= 80
        ? 'Well done! You stayed calm and did not fall for the caller pressure. Remember, real banks or government offices never demand urgent money or OTPs on a call.'
        : 'Good effort! The caller tried to create urgency and fear. Next time, hang up and verify directly through an official number.';

  return {
    score,
    recognizedWarnings,
    missedWarnings,
    feedback,
    recommendedResponse,
  };
}
