import { GoogleGenerativeAI } from '@google/generative-ai';

export interface AIJsonResult<T> {
  ok: boolean;
  data?: T;
  aiAvailable: boolean;
  error?: string;
}

class AIService {
  private getApiKey(): string | undefined {
    const key = process.env.GEMINI_API_KEY?.trim();
    return key && key.length > 0 ? key : undefined;
  }

  public isConfigured(): boolean {
    const provider = (process.env.AI_PROVIDER || 'gemini').toLowerCase();
    return provider === 'gemini' && Boolean(this.getApiKey());
  }

  public async generateJSON<T>(systemInstruction: string, userPrompt: string): Promise<AIJsonResult<T>> {
    const apiKey = this.getApiKey();
    if (!apiKey) {
      return {
        ok: false,
        aiAvailable: false,
        error: 'AI provider key not configured',
      };
    }

    try {
      const genAI = new GoogleGenerativeAI(apiKey);
      const modelName = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
      const model = genAI.getGenerativeModel({
        model: modelName,
        systemInstruction,
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.2,
          maxOutputTokens: 500,
        },
      });

      const result = await model.generateContent(userPrompt);
      const text = result.response.text();
      const parsed = JSON.parse(text) as T;
      return {
        ok: true,
        data: parsed,
        aiAvailable: true,
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown AI error';
      return {
        ok: false,
        aiAvailable: false,
        error: message,
      };
    }
  }
}

export const aiService = new AIService();
