import type { GenerateRoutineRequest, TrainingRoutinePlanOutput } from '@gaminghub/shared';

export interface PerformanceSnapshot {
  recent_matches_count: number;
  win_rate_percentage: number | null;
  average_kill_death_assist_ratio: number | null;
  average_damage_per_round: number | null;
  average_headshot_percentage: number | null;
  weakest_map_name: string | null;
  most_played_role: string | null;
  recent_tactical_notes: string[];
}

export interface RoutineGenerationContext {
  request: GenerateRoutineRequest;
  performanceSnapshot: PerformanceSnapshot;
}

export interface LanguageModelProviderResult {
  rawOutput: unknown;
  modelIdentifier: string;
  promptTokensCount?: number;
  completionTokensCount?: number;
}

export interface LanguageModelProvider {
  readonly providerName: 'gemini' | 'openai' | 'cloudflare';
  readonly modelIdentifier: string;
  isConfigured(): boolean;
  generateStructuredRoutine(
    context: RoutineGenerationContext,
    timeoutMilliseconds: number,
  ): Promise<LanguageModelProviderResult>;
}

export type RoutineGenerationOutcome =
  | 'success'
  | 'validation_failed'
  | 'provider_timeout'
  | 'provider_error'
  | 'fallback_used';

export interface GeneratedRoutineEnvelope {
  plan: TrainingRoutinePlanOutput;
  generation_source: 'language_model' | 'deterministic_fallback';
  language_model_identifier: string | null;
  provider_name: string;
  execution_outcome: RoutineGenerationOutcome;
  latency_milliseconds: number;
  prompt_tokens_count: number | null;
  completion_tokens_count: number | null;
  error_message: string | null;
}
