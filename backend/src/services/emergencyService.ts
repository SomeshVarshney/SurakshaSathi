import crypto from 'crypto';
import { SupportedLanguage } from '../schemas/apiSchemas';
import { detectUserLanguage } from './languageDetectionService';
import { sanitizeUserInput } from './safetyService';

export interface IncidentData {
  lostMoney: string;
  incidentTime: string;
  amountLost: string;
  paymentMethod: string;
  transactionReference: string;
  bankContacted: string;
  helpline1930Contacted: string;
  incidentType: string;
  description: string;
}

interface EmergencySession {
  sessionId: string;
  language: SupportedLanguage;
  stepIndex: number;
  lostMoneyFlag: boolean | null;
  data: Partial<IncidentData>;
  createdAt: number;
}

const sessions = new Map<string, EmergencySession>();

const EMERGENCY_GUIDANCE: Record<SupportedLanguage, string> = {
  'hi-IN':
    'Sabse pehle shaant rahiye. Agar aapke paise chale gaye hain, abhi 1930 par call kijiye. Apne bank ke official customer-care number par bhi turant sampark kijiye. Kisi ko OTP ya PIN mat batayiye.',
  hinglish:
    'Sabse pehle shaant rahiye. Agar aapke paise gaye hain, toh abhi 1930 par call karein aur apne bank ke official customer-care number par turant contact karein. Kisi ko OTP ya PIN mat batayein.',
  'en-IN':
    'First, stay calm. If money has been taken, call 1930 immediately and contact your bank using its official customer-care number. Do not share your OTP or PIN.',
};

interface QuestionStep {
  key: keyof IncidentData;
  prompts: Record<SupportedLanguage, string>;
  financialOnly?: boolean;
}

const QUESTIONS: QuestionStep[] = [
  {
    key: 'lostMoney',
    prompts: {
      'hi-IN': 'क्या आपके पैसे चले गए हैं, या सिर्फ किसी ने आपसे संपर्क किया था?',
      hinglish: 'Kya aapke paise chale gaye hain, ya sirf kisi ne call/message kiya tha?',
      'en-IN': 'Have you lost any money, or did someone only contact you?',
    },
  },
  {
    key: 'incidentTime',
    prompts: {
      'hi-IN': 'यह घटना कब हुई? जैसे आज सुबह, कल, या कुछ देर पहले।',
      hinglish: 'Yeh incident kab hua? Jaise abhi, aaj subah, ya kal.',
      'en-IN': 'When did this happen?',
    },
  },
  {
    key: 'amountLost',
    financialOnly: true,
    prompts: {
      'hi-IN': 'लगभग कितने पैसे गए? अगर आप बताना चाहें।',
      hinglish: 'Kitne paise gaye? Agar aap batana chahein.',
      'en-IN': 'Approximately how much money was lost, if you wish to share?',
    },
  },
  {
    key: 'paymentMethod',
    financialOnly: true,
    prompts: {
      'hi-IN': 'पेमेंट किस माध्यम से हुआ? UPI, बैंक ट्रांसफर, कार्ड या कुछ और?',
      hinglish: 'Payment kis method se hua? UPI, bank transfer, card ya kuch aur?',
      'en-IN': 'Which payment method was used: UPI, bank transfer, card, or something else?',
    },
  },
  {
    key: 'transactionReference',
    financialOnly: true,
    prompts: {
      'hi-IN': 'क्या आपके पास ट्रांज़ैक्शन रेफरेंस नंबर है? केवल तभी बताएं जब आप सहज हों। OTP, PIN या खाता नंबर नहीं।',
      hinglish: 'Kya aapke paas transaction reference hai? Sirf tab batayein jab aap comfortable hon. OTP, PIN ya account details mat batayein.',
      'en-IN': 'Do you have a transaction reference ID? Share only if comfortable. Never share OTP, PIN, or account details.',
    },
  },
  {
    key: 'bankContacted',
    prompts: {
      'hi-IN': 'क्या आपने अपने बैंक को या 1930 पर सूचित कर दिया है?',
      hinglish: 'Kya aapne apne bank ko ya 1930 par inform kar diya hai?',
      'en-IN': 'Have you already informed your bank or called 1930?',
    },
  },
];

function detectNoMoneyLost(answer: string): boolean {
  const lower = answer.toLowerCase();
  return (
    /\b(no|nahi|nhi|sirf|only|not lost|didn't lose|did not lose|bach|safe)\b/i.test(lower) &&
    !/\b(yes|haan|ha|gaye|lost|chale gaye)\b/i.test(lower)
  );
}

function getNextStepIndex(session: EmergencySession, fromIndex: number): number {
  let idx = fromIndex;
  while (idx < QUESTIONS.length) {
    const q = QUESTIONS[idx];
    if (q.financialOnly && session.lostMoneyFlag === false) {
      idx++;
      continue;
    }
    return idx;
  }
  return QUESTIONS.length;
}

export function startEmergencySession(language: SupportedLanguage) {
  const sessionId = crypto.randomUUID();
  const session: EmergencySession = {
    sessionId,
    language,
    stepIndex: 0,
    lostMoneyFlag: null,
    data: {},
    createdAt: Date.now(),
  };
  sessions.set(sessionId, session);

  return {
    sessionId,
    urgentMessage: EMERGENCY_GUIDANCE[language],
    helpline: '1930',
    portal: 'https://cybercrime.gov.in/',
    firstQuestion: QUESTIONS[0].prompts[language],
  };
}

export function collectEmergencyAnswer(
  sessionId: string,
  rawAnswer: string,
  language: SupportedLanguage,
  skip = false
) {
  let session = sessions.get(sessionId);
  if (!session) {
    session = {
      sessionId,
      language,
      stepIndex: 0,
      lostMoneyFlag: null,
      data: {},
      createdAt: Date.now(),
    };
    sessions.set(sessionId, session);
  }

  const sanitized = sanitizeUserInput(rawAnswer, language);
  const langDetect = !skip && sanitized.sanitizedText
    ? detectUserLanguage(sanitized.sanitizedText, session.language, language)
    : { detectedLanguage: session.language || language };
  const activeLanguage = langDetect.detectedLanguage;
  session.language = activeLanguage;

  const currentStep = QUESTIONS[session.stepIndex];

  if (currentStep) {
    if (skip || !sanitized.sanitizedText) {
      session.data[currentStep.key] = 'Not provided';
    } else {
      session.data[currentStep.key] = sanitized.sanitizedText;
      if (currentStep.key === 'lostMoney') {
        session.lostMoneyFlag = !detectNoMoneyLost(sanitized.sanitizedText);
      }
      if (currentStep.key === 'bankContacted') {
        const lower = sanitized.sanitizedText.toLowerCase();
        session.data.helpline1930Contacted = /\b(1930|yes|haan|dono|both)\b/i.test(lower) || /हाँ|हां/.test(sanitized.sanitizedText)
          ? sanitized.sanitizedText
          : 'Not provided';
      }
    }
  }

  const nextIdx = getNextStepIndex(session, session.stepIndex + 1);
  session.stepIndex = nextIdx;
  const completed = nextIdx >= QUESTIONS.length;

  return {
    nextQuestion: completed ? null : QUESTIONS[nextIdx].prompts[activeLanguage],
    detectedLanguage: activeLanguage,
    incidentData: session.data,
    completed,
    ...(sanitized.warningMessage ? { safetyNotice: sanitized.warningMessage } : {}),
  };
}

export function generateEmergencySummary(sessionId: string, language: SupportedLanguage) {
  const session = sessions.get(sessionId);
  const d = session?.data || {};

  const fields: Record<string, string> = {
    'Incident Type': d.incidentType || (session?.lostMoneyFlag === false ? 'Suspicious contact (no money lost)' : 'Suspected digital fraud'),
    'Approximate Date/Time': d.incidentTime || 'Not provided',
    'Approximate Amount Lost': session?.lostMoneyFlag === false ? 'None reported' : d.amountLost || 'Not provided',
    'Payment Method': session?.lostMoneyFlag === false ? 'Not applicable' : d.paymentMethod || 'Not provided',
    'Transaction Reference': session?.lostMoneyFlag === false ? 'Not applicable' : d.transactionReference || 'Not provided',
    'Bank Contacted': d.bankContacted || 'Not provided',
    '1930 Helpline Contacted': d.helpline1930Contacted || 'Not provided',
  };

  const missingFields = Object.entries(fields)
    .filter(([, value]) => value === 'Not provided')
    .map(([key]) => key);

  const nextSteps =
    language === 'hi-IN'
      ? '1. Turant 1930 par call karein ya cybercrime.gov.in par report karein. 2. Apne bank ke official number par call karke transaction block karwayein. 3. Messages aur receipts sambhal kar rakhein, delete na karein.'
      : '1. Call 1930 immediately or report on https://cybercrime.gov.in/. 2. Call your bank on its official number (from your app, website, or card) to report the transaction. 3. Preserve all messages and receipts without deleting them.';

  const summaryLines = [
    'SURAKSHASATHI — INCIDENT SUMMARY (For your personal reference; this does not submit an official complaint)',
    ...Object.entries(fields).map(([k, v]) => `${k}: ${v}`),
    `Recommended Next Steps: ${nextSteps}`,
  ];

  const spokenSummary =
    language === 'hi-IN'
      ? `Aapka incident summary taiyar hai. Kripaya turant 1930 par call karein aur apne bank ke official number par sampark karein. Sabhi messages aur receipts sambhal kar rakhein.`
      : `Your incident summary is ready. Please call 1930 immediately and contact your bank on its official number. Keep all messages and receipts safe.`;

  const bilingualSummary = {
    summary: {
      english: `Incident Type: ${fields['Incident Type']}. Time: ${fields['Approximate Date/Time']}. Amount Lost: ${fields['Approximate Amount Lost']}. Payment Method: ${fields['Payment Method']}. Bank Contacted: ${fields['Bank Contacted']}. 1930 Contacted: ${fields['1930 Helpline Contacted']}.`,
      hindi: `घटना का प्रकार: ${fields['Incident Type']}। समय: ${fields['Approximate Date/Time']}। राशि: ${fields['Approximate Amount Lost']}। माध्यम: ${fields['Payment Method']}। बैंक से संपर्क: ${fields['Bank Contacted']}। 1930 से संपर्क: ${fields['1930 Helpline Contacted']}।`,
    },
    classification: 'SCAM' as const,
    warning_signs: {
      english: ['Suspected digital fraud or unauthorized payment/contact reported by user.'],
      hindi: ['यूज़र द्वारा संदिग्ध डिजिटल धोखाधड़ी या अनधिकृत लेन-देन की सूचना।'],
    },
    recommended_actions: {
      english: [
        'Call 1930 immediately or report on https://cybercrime.gov.in/.',
        'Call your bank on its official number (from your app, website, or card) to report the transaction.',
        'Preserve all messages and receipts without deleting them.',
      ],
      hindi: [
        'तुरंत 1930 पर कॉल करें या https://cybercrime.gov.in/ पर रिपोर्ट करें।',
        'अपने बैंक के आधिकारिक नंबर (ऐप, वेबसाइट या कार्ड के पीछे लिखा नंबर) पर संपर्क करें।',
        'सभी मैसेज और रसीदें सुरक्षित रखें, उन्हें डिलीट न करें।',
      ],
    },
    confirmed_facts: Object.entries(fields)
      .filter(([, v]) => v !== 'Not provided' && v !== 'Not applicable')
      .map(([k, v]) => `${k}: ${v}`),
    unknown_information: missingFields,
  };

  return {
    summary: summaryLines.join('\n'),
    spokenSummary,
    missingFields,
    fields,
    bilingualSummary,
  };
}
