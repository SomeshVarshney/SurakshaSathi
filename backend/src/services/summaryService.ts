import { ScamClassification, SupportedLanguage } from '../schemas/apiSchemas';
import { aiService } from './aiService';
import { sanitizeUserInput, validateModelOutput } from './safetyService';

export interface BilingualConversationSummary {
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

export async function generateBilingualScamSummary(
  conversationHistory: Array<{ role: 'user' | 'assistant'; text: string; language?: SupportedLanguage }>,
  classification: ScamClassification
): Promise<BilingualConversationSummary> {
  const sanitizedHistory = conversationHistory.map((t) => ({
    role: t.role,
    text: sanitizeUserInput(t.text, t.language || 'en-IN').sanitizedText,
  }));

  const userTurns = sanitizedHistory.filter((t) => t.role === 'user').map((t) => t.text);
  const combinedUserText = userTurns.join(' ');

  if (aiService.isConfigured() && userTurns.length > 0) {
    const sysPrompt = `You generate concise, senior-friendly bilingual (English + Devanagari Hindi) summaries for SurakshaSathi.
Rules:
- Include ONLY facts explicitly stated or confirmed by the user. NEVER invent missing details.
- Clearly separate confirmed_facts from unknown_information.
- Preserve classification: ${classification}.
- NEVER ask for OTP/PIN/CVV/password or fabricate phone numbers (only 1930 & https://cybercrime.gov.in/).
Output JSON only:
{
  "summary": { "english": "2-3 concise sentences", "hindi": "2-3 concise sentences in Devanagari Hindi" },
  "classification": "${classification}",
  "warning_signs": { "english": ["..."], "hindi": ["..."] },
  "recommended_actions": { "english": ["..."], "hindi": ["..."] },
  "confirmed_facts": ["..."],
  "unknown_information": ["..."]
}`;

    const transcript = sanitizedHistory
      .map((t) => `${t.role === 'user' ? 'User' : 'Assistant'}: ${t.text}`)
      .join('\n');

    const aiRes = await aiService.generateJSON<Partial<BilingualConversationSummary>>(
      sysPrompt,
      `Conversation transcript:\n${transcript}`
    );

    if (
      aiRes.ok &&
      aiRes.data?.summary?.english &&
      aiRes.data?.summary?.hindi &&
      Array.isArray(aiRes.data.warning_signs?.english) &&
      Array.isArray(aiRes.data.warning_signs?.hindi) &&
      Array.isArray(aiRes.data.recommended_actions?.english) &&
      Array.isArray(aiRes.data.recommended_actions?.hindi)
    ) {
      const enCheck = validateModelOutput(aiRes.data.summary.english);
      const hiCheck = validateModelOutput(aiRes.data.summary.hindi);
      if (enCheck.isSafe && hiCheck.isSafe) {
        return {
          summary: {
            english: enCheck.sanitizedText,
            hindi: hiCheck.sanitizedText,
          },
          classification,
          warning_signs: {
            english: aiRes.data.warning_signs.english.slice(0, 5),
            hindi: aiRes.data.warning_signs.hindi.slice(0, 5),
          },
          recommended_actions: {
            english: aiRes.data.recommended_actions.english.slice(0, 5),
            hindi: aiRes.data.recommended_actions.hindi.slice(0, 5),
          },
          confirmed_facts: Array.isArray(aiRes.data.confirmed_facts) ? aiRes.data.confirmed_facts.slice(0, 6) : [],
          unknown_information: Array.isArray(aiRes.data.unknown_information)
            ? aiRes.data.unknown_information.slice(0, 6)
            : [],
        };
      }
    }
  }

  // Deterministic, non-fabricated fallback
  const hasOtpMention = /\b(otp|pin|password|cvv)\b/i.test(combinedUserText);
  const hasLinkMention = /\b(link|url|http|click|apk)\b/i.test(combinedUserText);
  const hasUrgency = /\b(block|blocked|urgent|today|immediately|band|turant|jaldi)\b/i.test(combinedUserText);

  const warningEn: string[] = [];
  const warningHi: string[] = [];
  if (hasOtpMention) {
    warningEn.push('Request involving OTP, PIN, or banking credentials.');
    warningHi.push('OTP, PIN या बैंकिंग जानकारी से जुड़ा अनुरोध।');
  }
  if (hasLinkMention) {
    warningEn.push('Suspicious or unverified link mentioned.');
    warningHi.push('संदिग्ध या अनवेरिफाइड लिंक का ज़िक्र।');
  }
  if (hasUrgency) {
    warningEn.push('Urgent threat or pressure to act immediately.');
    warningHi.push('तुरंत कार्रवाई करने का दबाव या धमकी।');
  }
  if (warningEn.length === 0) {
    warningEn.push('Requires official verification before taking any action.');
    warningHi.push('कोई भी कदम उठाने से पहले आधिकारिक पुष्टि आवश्यक है।');
  }

  return {
    summary: {
      english:
        userTurns.length > 0
          ? `The user shared a concern regarding: "${userTurns[0].slice(0, 180)}". Assessment: ${classification}.`
          : `Conversation ended with assessment: ${classification}.`,
      hindi:
        userTurns.length > 0
          ? `यूज़र ने इस विषय पर जानकारी दी: "${userTurns[0].slice(0, 180)}"। आकलन: ${classification}।`
          : `बातचीत का आकलन: ${classification}।`,
    },
    classification,
    warning_signs: {
      english: warningEn,
      hindi: warningHi,
    },
    recommended_actions: {
      english: [
        'Never share OTP, UPI PIN, or passwords with anyone.',
        'Do not click unverified links or install unknown apps.',
        'Verify directly using your bank official number or call 1930 if money is lost.',
      ],
      hindi: [
        'अपना OTP, UPI PIN या पासवर्ड किसी के साथ साझा न करें।',
        'संदिग्ध लिंक पर क्लिक न करें और कोई अनजान ऐप इंस्टॉल न करें।',
        'अपने बैंक के आधिकारिक नंबर पर जांच करें या पैसे जाने पर 1930 पर कॉल करें।',
      ],
    },
    confirmed_facts: userTurns.slice(0, 3).map((t) => `User stated: ${t.slice(0, 140)}`),
    unknown_information: [
      'Whether any OTP, PIN, or money was actually transferred (unless explicitly stated).',
    ],
  };
}
