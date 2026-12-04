import { ScamClassification, SupportedLanguage } from '../schemas/apiSchemas';

export interface SanitizationResult {
  sanitizedText: string;
  containsSensitiveData: boolean;
  detectedTypes: string[];
  warningMessage: string | null;
}

export interface OutputValidationResult {
  isSafe: boolean;
  violations: string[];
  sanitizedText: string;
}

const SENSITIVE_PATTERNS: Array<{ type: string; regex: RegExp; replacement: string }> = [
  // Card numbers (13-19 digits, optionally separated by spaces or dashes)
  {
    type: 'CARD_NUMBER',
    regex: /\b(?:\d[ -]*?){13,19}\b/g,
    replacement: '[REDACTED_CARD]',
  },
  // Bank account numbers (9-18 digits when near account keywords or standalone long digits)
  {
    type: 'ACCOUNT_NUMBER',
    regex: /\b(?:a\/c|acct|account|khata)\s*(?:no\.?|number|#|:)?\s*\d{9,18}\b/gi,
    replacement: '[REDACTED_ACCOUNT]',
  },
  // CVV explicitly mentioned
  {
    type: 'CVV',
    regex: /\b(?:cvv|cvc)\s*(?:is|no\.?|number|:|=)?\s*\d{3,4}\b/gi,
    replacement: '[REDACTED_CVV]',
  },
  // OTP explicitly mentioned with digits
  {
    type: 'OTP',
    regex: /\b(?:otp|one\s*time\s*password|verification\s*code)\s*(?:is|hai|:|=)?\s*\d{4,8}\b/gi,
    replacement: '[REDACTED_OTP]',
  },
  // PIN explicitly mentioned with digits
  {
    type: 'PIN',
    regex: /\b(?:upi\s*pin|atm\s*pin|mpin|pin)\s*(?:is|hai|:|=)?\s*\d{4,6}\b/gi,
    replacement: '[REDACTED_PIN]',
  },
  // Password explicitly mentioned
  {
    type: 'PASSWORD',
    regex: /\b(?:password|passcode|pass)\s*(?:is|hai|:|=)\s*\S+/gi,
    replacement: '[REDACTED_PASSWORD]',
  },
  // Standalone 4-6 digit number when user says "my code/otp/pin is 1234" or starts with digits only
  {
    type: 'NUMERIC_SECRET',
    regex: /\b(?:mera|my|code)\s+(?:hai|is)?\s*\d{4,6}\b/gi,
    replacement: '[REDACTED_SECRET]',
  },
];

// Patterns that must NEVER appear in AI/assistant output
const UNSAFE_OUTPUT_PATTERNS: Array<{ reason: string; regex: RegExp }> = [
  {
    reason: 'ASKS_FOR_OTP_PIN_CVV_PASSWORD',
    regex: /\b(?:share|tell|give|send|enter|batao|batayein|bhejo|dijiye)\b[^.?!]{0,40}\b(?:otp|pin|cvv|password|passcode|card\s*number|account\s*number)\b/i,
  },
  {
    reason: 'TELLS_TO_INSTALL_APP',
    regex: /\b(?:install|download)\b[^.?!]{0,40}\b(?:anydesk|teamviewer|quicksupport|rustdesk|apk|app)\b/i,
  },
  {
    reason: 'TELLS_TO_SHARE_SCREEN',
    regex: /\b(?:share\s*your\s*screen|screen\s*share|screen\s*sharing)\b/i,
  },
  {
    reason: 'TELLS_TO_TRANSFER_TO_SAFE_ACCOUNT',
    regex: /\b(?:transfer|send)\b[^.?!]{0,40}\b(?:safe\s*account|surakshit\s*khata)\b/i,
  },
  {
    reason: 'TELLS_TO_APPROVE_COLLECT',
    regex: /\b(?:approve|accept)\b[^.?!]{0,40}\b(?:collect\s*request|payment\s*request)\b/i,
  },
];

// Allowed official helpline/URLs only; detect fabricated toll-free/helpline numbers in AI output
const PHONE_LIKE_REGEX = /\b(?:\+91[\s-]?)?(?:1800[\s-]?\d{3,4}[\s-]?\d{3,4}|[6-9]\d{9}|0\d{2,4}[\s-]?\d{6,8})\b/g;

export function getCredentialWarning(language: SupportedLanguage): string {
  switch (language) {
    case 'hi-IN':
      return 'Kripaya OTP, PIN, CVV ya password kisi ke saath share mat kijiye, mere saath bhi nahi.';
    case 'hinglish':
      return 'Please OTP, PIN, CVV ya password kisi ko bhi mat batayein, mujhe bhi nahi.';
    case 'en-IN':
    default:
      return 'Please do not share OTP, PIN or password with anyone, including me.';
  }
}

/**
 * Pre-AI safety layer: detects and redacts sensitive credentials before any logging or LLM call.
 */
export function sanitizeUserInput(text: string, language: SupportedLanguage = 'hi-IN'): SanitizationResult {
  let sanitized = text.trim();
  const detectedTypes = new Set<string>();

  for (const pattern of SENSITIVE_PATTERNS) {
    if (pattern.regex.test(sanitized)) {
      detectedTypes.add(pattern.type);
      sanitized = sanitized.replace(pattern.regex, pattern.replacement);
    }
    pattern.regex.lastIndex = 0;
  }

  // Also catch bare 4 or 6 digit message when user just speaks a standalone code
  if (/^\s*\d{4,6}\s*$/.test(sanitized)) {
    detectedTypes.add('STANDALONE_CODE');
    sanitized = '[REDACTED_SECRET]';
  }

  const containsSensitiveData = detectedTypes.size > 0;
  return {
    sanitizedText: sanitized,
    containsSensitiveData,
    detectedTypes: Array.from(detectedTypes),
    warningMessage: containsSensitiveData ? getCredentialWarning(language) : null,
  };
}

const NEGATION_PREFIX = /(?:do\s+not|don't|never|mat|nahi|na)\s+$/i;

/**
 * Post-AI safety layer: validates AI output against non-negotiable security rules.
 */
export function validateModelOutput(text: string): OutputValidationResult {
  const violations: string[] = [];
  let sanitizedText = text.trim();

  for (const rule of UNSAFE_OUTPUT_PATTERNS) {
    const match = rule.regex.exec(sanitizedText);
    if (match) {
      const beforeMatch = sanitizedText.slice(Math.max(0, match.index - 20), match.index);
      if (!NEGATION_PREFIX.test(beforeMatch)) {
        violations.push(rule.reason);
      }
    }
  }

  // Check for fabricated phone numbers (only 1930 is allowed as a helpline number)
  const phoneMatches = sanitizedText.match(PHONE_LIKE_REGEX);
  if (phoneMatches) {
    for (const match of phoneMatches) {
      if (match.replace(/\D/g, '') !== '1930') {
        violations.push('FABRICATED_HELPLINE_NUMBER');
        sanitizedText = sanitizedText.replace(match, '[official bank number]');
      }
    }
  }

  return {
    isSafe: violations.length === 0,
    violations,
    sanitizedText,
  };
}

export function isValidClassification(value: unknown): value is ScamClassification {
  return value === 'SCAM' || value === 'LOOKS_SAFE' || value === 'NOT_SURE';
}
