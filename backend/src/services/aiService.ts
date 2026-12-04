import { GoogleGenerativeAI } from '@google/generative-ai';

export interface AIJsonResult<T> {
  ok: boolean;
  data?: T;
  aiAvailable: boolean;
  provider?: 'gemini' | 'groq' | 'cache';
  error?: string;
}

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_CACHE_ENTRIES = 200;

function stripJsonFences(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```$/i, '')
    .trim();
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return cleaned.slice(firstBrace, lastBrace + 1);
  }
  return cleaned;
}

class AIService {
  private cache = new Map<string, CacheEntry<unknown>>();

  private getGeminiKey(): string | undefined {
    const key = process.env.GEMINI_API_KEY?.trim();
    return key && key.length > 0 ? key : undefined;
  }

  private getGroqKey(): string | undefined {
    const key = (process.env.GROQ_API_KEY || process.env.GROK_API_KEY)?.trim();
    return key && key.length > 0 ? key : undefined;
  }

  public isConfigured(): boolean {
    return Boolean(this.getGeminiKey() || this.getGroqKey());
  }

  private getCached<T>(cacheKey: string): T | undefined {
    const entry = this.cache.get(cacheKey);
    if (!entry) return undefined;
    if (Date.now() > entry.expiresAt) {
      this.cache.delete(cacheKey);
      return undefined;
    }
    return entry.data as T;
  }

  private setCached<T>(cacheKey: string, data: T): void {
    if (this.cache.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey) this.cache.delete(oldestKey);
    }
    this.cache.set(cacheKey, { data, expiresAt: Date.now() + CACHE_TTL_MS });
  }

  private async callGemini<T>(
    apiKey: string,
    systemInstruction: string,
    userPrompt: string
  ): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
    // Prefer low-cost lite model first, then fallback to standard flash
    const primaryModel = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
    const candidateModels = Array.from(new Set([primaryModel, 'gemini-3.8-flash']));

    let lastError = 'Gemini call failed';
    for (const modelName of candidateModels) {
      try {
        const genAI = new GoogleGenerativeAI(apiKey);
        const model = genAI.getGenerativeModel({
          model: modelName,
          systemInstruction,
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.1,
            maxOutputTokens: 250,
          },
        });

        const timeoutMs = Number(process.env.AI_CALL_TIMEOUT_MS) || 12000;
        const result = await Promise.race([
          model.generateContent(userPrompt),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error(`Gemini (${modelName}) timed out after ${timeoutMs}ms`)), timeoutMs)
          ),
        ]);
        const parsed = JSON.parse(stripJsonFences(result.response.text())) as T;
        return { ok: true, data: parsed };
      } catch (err) {
        lastError = err instanceof Error ? err.message : 'Unknown Gemini error';
        console.error(`[AIService] Gemini (${modelName}) failed:`, lastError);
      }
    }
    return { ok: false, error: lastError };
  }

  private async callGroq<T>(
    apiKey: string,
    systemInstruction: string,
    userPrompt: string
  ): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
    const groqModel = process.env.GROQ_MODEL || process.env.GROK_MODEL || 'openai/gpt-oss-20b';
    const baseUrl = (process.env.GROQ_API_BASE_URL || 'https://api.groq.com/openai/v1').replace(/\/+$/, '');

    try {
      const timeoutMs = Number(process.env.AI_CALL_TIMEOUT_MS) || 12000;
      const res = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        signal: AbortSignal.timeout(timeoutMs),
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: groqModel,
          temperature: 0.1,
          max_tokens: 600,
          messages: [
            { role: 'system', content: systemInstruction },
            { role: 'user', content: userPrompt },
          ],
        }),
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        throw new Error(`HTTP ${res.status} ${errText.slice(0, 200)}`);
      }

      const payload = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const content = payload.choices?.[0]?.message?.content;
      if (!content) {
        throw new Error('Empty Groq response');
      }

      const parsed = JSON.parse(stripJsonFences(content)) as T;
      return { ok: true, data: parsed };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown Groq error';
      console.error(`[AIService] Groq (${groqModel}) failed:`, message);
      return { ok: false, error: message };
    }
  }

  public async generateJSON<T>(systemInstruction: string, userPrompt: string): Promise<AIJsonResult<T>> {
    const geminiKey = this.getGeminiKey();
    const groqKey = this.getGroqKey();

    if (!geminiKey && !groqKey) {
      return {
        ok: false,
        aiAvailable: false,
        error: 'No AI provider key configured',
      };
    }

    const cacheKey = `${systemInstruction}::${userPrompt}`;
    const cached = this.getCached<T>(cacheKey);
    if (cached) {
      return { ok: true, data: cached, aiAvailable: true, provider: 'cache' };
    }

    let lastError = 'AI request failed';

    // 1. Try Gemini first (cost-optimized lite model)
    if (geminiKey) {
      const geminiRes = await this.callGemini<T>(geminiKey, systemInstruction, userPrompt);
      if (geminiRes.ok) {
        this.setCached(cacheKey, geminiRes.data);
        return { ok: true, data: geminiRes.data, aiAvailable: true, provider: 'gemini' };
      }
      lastError = geminiRes.error;
    }

    // 2. Fallback to Groq if Gemini failed or is unconfigured
    if (groqKey) {
      const groqRes = await this.callGroq<T>(groqKey, systemInstruction, userPrompt);
      if (groqRes.ok) {
        this.setCached(cacheKey, groqRes.data);
        return { ok: true, data: groqRes.data, aiAvailable: true, provider: 'groq' };
      }
      lastError = groqRes.error;
    }

    return {
      ok: false,
      aiAvailable: false,
      error: lastError,
    };
  }
}

export const aiService = new AIService();
