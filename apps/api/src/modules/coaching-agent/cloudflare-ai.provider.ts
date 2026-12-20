import { getCloudflareAiBinding, type CloudflareAiBinding } from '../../config/cloudflare-ai.js';
import type {
  LanguageModelProvider,
  LanguageModelProviderResult,
  RoutineGenerationContext,
} from './provider.interface.js';

export function extractJsonFromLlmText(raw: string): unknown {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced?.[1]?.trim() ?? trimmed;
  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  const jsonSlice =
    firstBrace !== -1 && lastBrace > firstBrace
      ? candidate.slice(firstBrace, lastBrace + 1)
      : candidate;
  return JSON.parse(jsonSlice);
}

export class CloudflareAiLanguageModelProvider implements LanguageModelProvider {
  public readonly providerName = 'cloudflare' as const;

  constructor(
    private readonly explicitBinding: CloudflareAiBinding | null,
    public readonly modelIdentifier: string,
  ) {}

  private resolveBinding(): CloudflareAiBinding | null {
    return this.explicitBinding ?? getCloudflareAiBinding();
  }

  public isConfigured(): boolean {
    return Boolean(this.resolveBinding());
  }

  public async generateStructuredRoutine(
    context: RoutineGenerationContext,
    _timeoutMilliseconds: number,
  ): Promise<LanguageModelProviderResult> {
    const binding = this.resolveBinding();
    if (!binding) {
      throw new Error('Cloudflare Workers AI binding is not available.');
    }

    const systemPrompt = [
      'You are an elite competitive esports performance coach.',
      'Output ONLY a single valid JSON object (no markdown, no extra prose) with these exact keys:',
      '{',
      '  "plan_title": string (4-120 chars),',
      '  "coach_summary": string (20-400 chars),',
      '  "next_challenge_title": string (4-100 chars),',
      '  "next_challenge_description": string (20-300 chars),',
      '  "recommended_game_or_mode": string (4-100 chars),',
      '  "exercises": [',
      '    {',
      '      "sequence_order": integer starting at 1,',
      '      "exercise_title": string (4-100 chars),',
      '      "exercise_category": one of "aim_mechanics" | "movement" | "game_sense" | "utility_lineups" | "video_review" | "mental_reset",',
      '      "instructions_text": string (20-400 chars),',
      '      "duration_minutes": integer (5-60),',
      '      "target_benchmark_text": string (8-160 chars),',
      '      "recommended_tool_or_mode": string (4-100 chars)',
      '    }',
      '  ] (exactly 3 exercises)',
      '}',
    ].join('\n');

    const userPrompt = JSON.stringify({
      game_slug: context.request.game_slug,
      target_role: context.request.target_role,
      available_minutes: context.request.available_minutes,
      focus_areas: context.request.focus_areas,
      performance_snapshot: context.performanceSnapshot,
    });

    const result = await binding.run(this.modelIdentifier, {
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      max_tokens: 900,
      temperature: 0.35,
    });

    const responseField =
      typeof result === 'object' && result !== null && 'response' in result
        ? (result as { response?: unknown }).response
        : undefined;

    if (!responseField) {
      throw new Error('Cloudflare Workers AI returned an empty response.');
    }

    return {
      rawOutput:
        typeof responseField === 'object'
          ? responseField
          : extractJsonFromLlmText(String(responseField)),
      modelIdentifier: this.modelIdentifier,
    };
  }
}
