import { buildCoachingPrompt } from './gemini.provider.js';
import type {
  LanguageModelProvider,
  LanguageModelProviderResult,
  RoutineGenerationContext,
} from './provider.interface.js';

export class OpenAiLanguageModelProvider implements LanguageModelProvider {
  public readonly providerName = 'openai' as const;

  constructor(
    private readonly apiKey: string | undefined,
    public readonly modelIdentifier: string,
  ) {}

  public isConfigured(): boolean {
    return Boolean(this.apiKey && this.apiKey.trim().length > 0);
  }

  public async generateStructuredRoutine(
    context: RoutineGenerationContext,
    timeoutMilliseconds: number,
  ): Promise<LanguageModelProviderResult> {
    if (!this.apiKey) {
      throw new Error('OPENAI_API_KEY is not configured.');
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMilliseconds);

    try {
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.apiKey}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: this.modelIdentifier,
          temperature: 0.4,
          response_format: { type: 'json_object' },
          messages: [
            {
              role: 'system',
              content: 'You are an elite esports coach who always responds with valid JSON.',
            },
            {
              role: 'user',
              content: buildCoachingPrompt(context),
            },
          ],
        }),
      });

      if (!response.ok) {
        throw new Error(`OpenAI API HTTP ${response.status}`);
      }

      const payload = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
        usage?: { prompt_tokens?: number; completion_tokens?: number };
      };

      const textOutput = payload.choices?.[0]?.message?.content;
      if (!textOutput) {
        throw new Error('OpenAI API returned empty content.');
      }

      return {
        rawOutput: JSON.parse(textOutput),
        modelIdentifier: this.modelIdentifier,
        promptTokensCount: payload.usage?.prompt_tokens,
        completionTokensCount: payload.usage?.completion_tokens,
      };
    } finally {
      clearTimeout(timeoutId);
    }
  }
}
