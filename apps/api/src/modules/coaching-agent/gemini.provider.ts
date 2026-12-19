import type {
  LanguageModelProvider,
  LanguageModelProviderResult,
  RoutineGenerationContext,
} from './provider.interface.js';

export function buildCoachingPrompt(context: RoutineGenerationContext): string {
  return [
    'You are an elite competitive esports coach.',
    'Generate a structured practice routine and a "Next Challenge" in strict JSON.',
    'Respond ONLY with a valid JSON object matching this exact schema:',
    JSON.stringify({
      plan_title: 'string (4-120 chars)',
      coach_summary: 'string (15-800 chars)',
      next_challenge_title: 'string (4-120 chars)',
      next_challenge_description: 'string (15-600 chars)',
      recommended_game_or_mode: 'string (2-120 chars)',
      exercises: [
        {
          sequence_order: 1,
          exercise_title: 'string',
          exercise_category:
            'aim_mechanics | movement | game_sense | utility_lineups | video_review | mental_reset',
          instructions_text: 'string',
          duration_minutes: 15,
          target_benchmark_text: 'string',
          recommended_tool_or_mode: 'string',
        },
      ],
    }),
    'Player context:',
    JSON.stringify(context),
  ].join('\n');
}

export class GeminiLanguageModelProvider implements LanguageModelProvider {
  public readonly providerName = 'gemini' as const;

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
      throw new Error('GEMINI_API_KEY is not configured.');
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMilliseconds);

    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(this.modelIdentifier)}:generateContent`;
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': this.apiKey,
        },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ parts: [{ text: buildCoachingPrompt(context) }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.4,
          },
        }),
      });

      if (!response.ok) {
        throw new Error(`Gemini API HTTP ${response.status}`);
      }

      const payload = (await response.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
      };

      const textOutput = payload.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!textOutput) {
        throw new Error('Gemini API returned empty content.');
      }

      return {
        rawOutput: JSON.parse(textOutput),
        modelIdentifier: this.modelIdentifier,
        promptTokensCount: payload.usageMetadata?.promptTokenCount,
        completionTokensCount: payload.usageMetadata?.candidatesTokenCount,
      };
    } finally {
      clearTimeout(timeoutId);
    }
  }
}
