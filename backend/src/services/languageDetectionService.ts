import { SupportedLanguage } from '../schemas/apiSchemas';

export interface LanguageDetectionResult {
  detectedLanguage: SupportedLanguage;
  confidence: 'high' | 'medium' | 'low';
  isMixed: boolean;
  switchedFrom: SupportedLanguage | null;
}

// Technical/banking words that appear in Hindi, Hinglish, and English alike
// and must NOT trigger a switch to English on their own.
const NEUTRAL_TECH_WORDS = new Set([
  'otp',
  'upi',
  'pin',
  'kyc',
  'cvv',
  'atm',
  'sms',
  'whatsapp',
  'bank',
  'account',
  'payment',
  'link',
  'app',
  'apk',
  'anydesk',
  'teamviewer',
  'parcel',
  'courier',
  'police',
  'aadhaar',
  'pan',
  'refund',
  'card',
  'block',
  'blocked',
  'freeze',
  'frozen',
  'call',
  'message',
  'scam',
  'fraud',
  'cyber',
  'online',
  'transfer',
  'collect',
  'verify',
  'verification',
  'update',
  'expire',
  'expired',
  'hello',
  'hi',
  'ok',
  'okay',
  'ji',
  'sir',
  'madam',
  'number',
  'id',
  'rs',
  'rupees',
]);

// Common Romanized Hindi function & conversational words
const HINGLISH_MARKERS = new Set([
  'mujhe',
  'mujhko',
  'mera',
  'meri',
  'mere',
  'hum',
  'humko',
  'aap',
  'aapka',
  'aapki',
  'aapke',
  'aapse',
  'yeh',
  'ye',
  'woh',
  'wo',
  'kya',
  'kaise',
  'kyu',
  'kyun',
  'kab',
  'kahan',
  'kaun',
  'hai',
  'hain',
  'tha',
  'thi',
  'ho',
  'hoga',
  'hogi',
  'hua',
  'hui',
  'hue',
  'gaya',
  'gayi',
  'gaye',
  'raha',
  'rahi',
  'rahe',
  'kar',
  'karo',
  'karein',
  'karna',
  'karke',
  'kiya',
  'kijiye',
  'batao',
  'batayein',
  'bataya',
  'bhej',
  'bhejo',
  'bheja',
  'bhejiye',
  'aaya',
  'aayi',
  'aaye',
  'nahi',
  'nhi',
  'mat',
  'haan',
  'paise',
  'paisa',
  'khata',
  'band',
  'ruko',
  'rukiye',
  'sun',
  'suno',
  'suniye',
  'dekho',
  'dekhiye',
  'abhi',
  'turant',
  'jaldi',
  'chale',
  'chala',
  'maang',
  'maanga',
  'kaha',
  'bola',
  'bole',
  'boliye',
  'bol',
  'lag',
  'shak',
  'samajh',
  'madad',
  'suraksha',
  'kripaya',
  'ka',
  'ki',
  'ke',
  'ko',
  'se',
  'par',
  'mein',
  'pe',
  'aur',
  'ya',
  'lekin',
  'parantu',
  'agar',
  'toh',
  'bhi',
  'sirf',
  'bas',
  'ek',
  'baat',
  'puchni',
  'pooch',
  'dhokha',
  'nakli',
  'asli',
  'sampark',
]);

// Common English grammatical/conversational words
const ENGLISH_MARKERS = new Set([
  'my',
  'your',
  'their',
  'our',
  'the',
  'a',
  'an',
  'is',
  'are',
  'was',
  'were',
  'will',
  'would',
  'can',
  'could',
  'should',
  'have',
  'has',
  'had',
  'received',
  'got',
  'someone',
  'somebody',
  'they',
  'them',
  'this',
  'that',
  'these',
  'those',
  'what',
  'when',
  'where',
  'why',
  'how',
  'who',
  'which',
  'please',
  'help',
  'going',
  'asking',
  'told',
  'said',
  'saying',
  'clicked',
  'shared',
  'lost',
  'sent',
  'money',
  'suspicious',
  'because',
  'about',
  'from',
  'with',
  'without',
  'for',
  'into',
  'not',
  'yes',
  'no',
  'want',
  'need',
  'question',
  'stop',
  'wait',
]);

export function detectUserLanguage(
  text: string,
  recentLanguage?: SupportedLanguage | null,
  preferredLanguage: SupportedLanguage = 'hi-IN'
): LanguageDetectionResult {
  const trimmed = text.trim();
  const fallbackLang = recentLanguage || preferredLanguage;

  if (!trimmed) {
    return {
      detectedLanguage: fallbackLang,
      confidence: 'low',
      isMixed: false,
      switchedFrom: null,
    };
  }

  // 1. Check for Devanagari characters -> Hindi
  const devanagariMatches = trimmed.match(/[\u0900-\u097F]/g) || [];
  const latinWordMatches = trimmed.toLowerCase().match(/[a-z]+/g) || [];
  const nonNeutralLatin = latinWordMatches.filter((w) => !NEUTRAL_TECH_WORDS.has(w));

  if (devanagariMatches.length >= 2) {
    const isMixed = nonNeutralLatin.length >= 2;
    return {
      detectedLanguage: 'hi-IN',
      confidence: 'high',
      isMixed,
      switchedFrom: recentLanguage && recentLanguage !== 'hi-IN' ? recentLanguage : null,
    };
  }

  // 2. Analyze Latin script words (excluding neutral technical words like OTP, UPI, KYC)
  let hinglishCount = 0;
  let englishCount = 0;

  for (const word of nonNeutralLatin) {
    if (HINGLISH_MARKERS.has(word)) hinglishCount++;
    if (ENGLISH_MARKERS.has(word)) englishCount++;
  }

  // Short or ambiguous utterance (only technical words / numbers / 1 word) -> preserve context
  if (nonNeutralLatin.length === 0 || (hinglishCount === 0 && englishCount === 0 && nonNeutralLatin.length <= 2)) {
    return {
      detectedLanguage: fallbackLang,
      confidence: 'low',
      isMixed: false,
      switchedFrom: null,
    };
  }

  if (hinglishCount > 0 && hinglishCount >= englishCount) {
    const detected: SupportedLanguage = 'hinglish';
    return {
      detectedLanguage: detected,
      confidence: hinglishCount >= 2 ? 'high' : 'medium',
      isMixed: englishCount > 0,
      switchedFrom: recentLanguage && recentLanguage !== detected ? recentLanguage : null,
    };
  }

  if (englishCount > 0) {
    const detected: SupportedLanguage = 'en-IN';
    return {
      detectedLanguage: detected,
      confidence: englishCount >= 2 ? 'high' : 'medium',
      isMixed: hinglishCount > 0,
      switchedFrom: recentLanguage && recentLanguage !== detected ? recentLanguage : null,
    };
  }

  return {
    detectedLanguage: fallbackLang,
    confidence: 'low',
    isMixed: false,
    switchedFrom: null,
  };
}
