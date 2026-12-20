import { TrainingRoutinePlanOutputSchema } from '@gaminghub/shared';
import { getCloudflareAiBinding } from '../../config/cloudflare-ai.js';
import { env } from '../../config/env.js';
import { CloudflareAiLanguageModelProvider } from './cloudflare-ai.provider.js';
import { DeterministicRoutineEngine } from './deterministic-fallback.engine.js';
import { GeminiLanguageModelProvider } from './gemini.provider.js';
import { OpenAiLanguageModelProvider } from './openai.provider.js';
import type {
  GeneratedRoutineEnvelope,
  LanguageModelProvider,
  RoutineGenerationContext,
  RoutineGenerationOutcome,
} from './provider.interface.js';

export class CoachingAgentService {
  private readonly fallbackEngine = new DeterministicRoutineEngine();

  constructor(
    private readonly primaryProvider: LanguageModelProvider | null,
    private readonly timeoutMilliseconds = env.AI_REQUEST_TIMEOUT_MS,
  ) {}

  public static createFromEnv(): CoachingAgentService {
    if (env.AI_PROVIDER === 'fallback') {
      return new CoachingAgentService(null, env.AI_REQUEST_TIMEOUT_MS);
    }

    const cfAi = getCloudflareAiBinding();

    if (env.AI_PROVIDER === 'cloudflare') {
      return new CoachingAgentService(
        new CloudflareAiLanguageModelProvider(cfAi, env.CLOUDFLARE_AI_MODEL),
        env.AI_REQUEST_TIMEOUT_MS,
      );
    }

    if (env.AI_PROVIDER === 'openai') {
      return new CoachingAgentService(
        new OpenAiLanguageModelProvider(env.OPENAI_API_KEY, env.OPENAI_MODEL),
        env.AI_REQUEST_TIMEOUT_MS,
      );
    }

    if (env.GEMINI_API_KEY) {
      return new CoachingAgentService(
        new GeminiLanguageModelProvider(env.GEMINI_API_KEY, env.GEMINI_MODEL),
        env.AI_REQUEST_TIMEOUT_MS,
      );
    }

    if (cfAi) {
      return new CoachingAgentService(
        new CloudflareAiLanguageModelProvider(cfAi, env.CLOUDFLARE_AI_MODEL),
        env.AI_REQUEST_TIMEOUT_MS,
      );
    }

    return new CoachingAgentService(
      new GeminiLanguageModelProvider(env.GEMINI_API_KEY, env.GEMINI_MODEL),
      env.AI_REQUEST_TIMEOUT_MS,
    );
  }

  public async generateRoutine(
    context: RoutineGenerationContext,
  ): Promise<GeneratedRoutineEnvelope> {
    const startedAt = Date.now();

    if (!this.primaryProvider || !this.primaryProvider.isConfigured()) {
      const fallbackPlan = this.fallbackEngine.generate(context);
      return {
        plan: fallbackPlan,
        generation_source: 'deterministic_fallback',
        language_model_identifier: null,
        provider_name: this.primaryProvider?.providerName ?? 'deterministic_fallback',
        execution_outcome: 'fallback_used',
        latency_milliseconds: Date.now() - startedAt,
        prompt_tokens_count: null,
        completion_tokens_count: null,
        error_message: this.primaryProvider
          ? `Provider ${this.primaryProvider.providerName} API key not configured; deterministic fallback applied.`
          : 'AI_PROVIDER set to fallback.',
      };
    }

    try {
      const providerResult = await this.primaryProvider.generateStructuredRoutine(
        context,
        this.timeoutMilliseconds,
      );

      const validationResult = TrainingRoutinePlanOutputSchema.safeParse(
        providerResult.rawOutput,
      );

      if (!validationResult.success) {
        return this.buildFallbackEnvelope(
          context,
          startedAt,
          this.primaryProvider.providerName,
          'validation_failed',
          `Structured output schema validation failed: ${validationResult.error.message}`,
          providerResult.promptTokensCount ?? null,
          providerResult.completionTokensCount ?? null,
        );
      }

      return {
        plan: validationResult.data,
        generation_source: 'language_model',
        language_model_identifier: providerResult.modelIdentifier,
        provider_name: this.primaryProvider.providerName,
        execution_outcome: 'success',
        latency_milliseconds: Date.now() - startedAt,
        prompt_tokens_count: providerResult.promptTokensCount ?? null,
        completion_tokens_count: providerResult.completionTokensCount ?? null,
        error_message: null,
      };
    } catch (error) {
      const isTimeout = error instanceof Error && error.name === 'AbortError';
      const outcome: RoutineGenerationOutcome = isTimeout
        ? 'provider_timeout'
        : 'provider_error';
      const message = error instanceof Error ? error.message : 'Unknown LLM provider error';

      return this.buildFallbackEnvelope(
        context,
        startedAt,
        this.primaryProvider.providerName,
        outcome,
        message,
      );
    }
  }

  private buildFallbackEnvelope(
    context: RoutineGenerationContext,
    startedAt: number,
    providerName: string,
    outcome: RoutineGenerationOutcome,
    errorMessage: string,
    promptTokensCount: number | null = null,
    completionTokensCount: number | null = null,
  ): GeneratedRoutineEnvelope {
    return {
      plan: this.fallbackEngine.generate(context),
      generation_source: 'deterministic_fallback',
      language_model_identifier: null,
      provider_name: providerName,
      execution_outcome: outcome,
      latency_milliseconds: Date.now() - startedAt,
      prompt_tokens_count: promptTokensCount,
      completion_tokens_count: completionTokensCount,
      error_message: errorMessage,
    };
  }
}
