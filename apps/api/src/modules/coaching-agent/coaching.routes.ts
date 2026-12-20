import { Router } from 'express';
import {
  GenerateRoutineRequestSchema,
  ToggleRoutineExerciseSchema,
  UpdateRoutinePlanStatusSchema,
} from '@gaminghub/shared';
import { z } from 'zod';
import { createUserScopedSupabaseClient } from '../../config/supabase.js';
import { requireAuth } from '../../middleware/auth.js';
import { HttpError } from '../../middleware/error-handler.js';
import {
  answerCoachChat,
  buildQuickRoutine,
  FREE_DAILY_COACH_CHATS,
  getPracticeCodesForGame,
  getQuickPromptsForGame,
} from './coach-chat.service.js';
import { CoachingAgentService } from './coaching.service.js';
import { fetchUserPerformanceSnapshot } from './performance-snapshot.service.js';

export const coachingRouter = Router();

const QuickRoutineSchema = z.object({
  game_slug: z.string().min(2).max(60),
  game_name: z.string().min(2).max(80).default('Valorant'),
  mode: z.enum(['warmup_15', 'full_45', 'anti_tilt_10']),
  target_role: z.string().min(2).max(60).default('Flex'),
  current_rank: z.string().max(40).optional(),
  target_rank: z.string().max(40).optional(),
  locale: z.enum(['es', 'en']).default('es'),
});

const CoachChatSchema = z.object({
  game_slug: z.string().min(2).max(60),
  game_name: z.string().min(2).max(80).default('Valorant'),
  message: z.string().trim().min(2).max(600),
  current_rank: z.string().max(40).optional(),
  target_rank: z.string().max(40).optional(),
  linked_stats_summary: z.string().max(240).optional(),
  image_base64: z.string().optional(),
  mime_type: z.string().optional(),
  locale: z.enum(['es', 'en']).default('es'),
});

coachingRouter.get('/practice-codes', (req, res) => {
  const gameSlug = typeof req.query.game_slug === 'string' ? req.query.game_slug : 'valorant';
  const locale = req.query.locale === 'en' ? 'en' : 'es';
  res.json({
    codes: getPracticeCodesForGame(gameSlug),
    quick_prompts: getQuickPromptsForGame(gameSlug, locale),
    free_daily_chat_limit: FREE_DAILY_COACH_CHATS,
  });
});

coachingRouter.post('/quick-routine', (req, res, next) => {
  try {
    const parsed = QuickRoutineSchema.parse(req.body);
    const routine = buildQuickRoutine({
      gameSlug: parsed.game_slug,
      gameName: parsed.game_name,
      mode: parsed.mode,
      targetRole: parsed.target_role,
      currentRank: parsed.current_rank,
      targetRank: parsed.target_rank,
      locale: parsed.locale,
    });
    res.json({ routine });
  } catch (err) {
    next(err);
  }
});

coachingRouter.post('/chat', async (req, res, next) => {
  try {
    const parsed = CoachChatSchema.parse(req.body);
    const answer = await answerCoachChat({
      gameSlug: parsed.game_slug,
      gameName: parsed.game_name,
      message: parsed.message,
      currentRank: parsed.current_rank,
      targetRank: parsed.target_rank,
      linkedStatsSummary: parsed.linked_stats_summary,
      imageBase64: parsed.image_base64,
      mimeType: parsed.mime_type,
      locale: parsed.locale,
    });
    res.json({ answer });
  } catch (err) {
    next(err);
  }
});

function getCoachingService(): CoachingAgentService {
  return CoachingAgentService.createFromEnv();
}

const ROUTINE_PLAN_SELECT = `
  id,
  game_id,
  target_role,
  available_minutes,
  focus_areas,
  plan_title,
  coach_summary,
  next_challenge_title,
  next_challenge_description,
  recommended_game_or_mode,
  generation_source,
  language_model_identifier,
  input_performance_snapshot,
  plan_status,
  generated_at,
  completed_at,
  game:games (id, slug, full_name),
  exercises:training_routine_exercises (
    id,
    routine_plan_id,
    sequence_order,
    exercise_title,
    exercise_category,
    instructions_text,
    duration_minutes,
    target_benchmark_text,
    recommended_tool_or_mode,
    is_completed,
    completed_at
  )
`;

/**
 * Preview endpoint allowing unauthenticated demo/testing of the structured output
 * and deterministic fallback engine before persistence.
 */
coachingRouter.post('/routines/preview', async (req, res, next) => {
  try {
    const parsedRequest = GenerateRoutineRequestSchema.parse(req.body);

    const envelope = await getCoachingService().generateRoutine({
      request: parsedRequest,
      performanceSnapshot: {
        recent_matches_count: 0,
        win_rate_percentage: null,
        average_kill_death_assist_ratio: null,
        average_damage_per_round: null,
        average_headshot_percentage: null,
        weakest_map_name: null,
        most_played_role: null,
        recent_tactical_notes: [],
      },
    });

    res.json({
      routine: {
        ...envelope.plan,
        generation_source: envelope.generation_source,
        language_model_identifier: envelope.language_model_identifier,
      },
      telemetry: {
        provider_name: envelope.provider_name,
        execution_outcome: envelope.execution_outcome,
        latency_milliseconds: envelope.latency_milliseconds,
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * List saved training routine plans for the authenticated user (with sorted exercises).
 */
coachingRouter.get('/routines', requireAuth, async (req, res, next) => {
  try {
    const supabase = createUserScopedSupabaseClient(req.accessToken!);
    const { data, error } = await supabase
      .from('training_routine_plans')
      .select(ROUTINE_PLAN_SELECT)
      .eq('user_id', req.authUser!.id)
      .order('generated_at', { ascending: false })
      .limit(20);

    if (error) {
      throw new Error(error.message);
    }

    const routines = (data ?? []).map((plan) => ({
      ...plan,
      exercises: Array.isArray(plan.exercises)
        ? [...plan.exercises].sort((a, b) => a.sequence_order - b.sequence_order)
        : [],
    }));

    res.json({ routines });
  } catch (err) {
    next(err);
  }
});

/**
 * Generate and persist a new routine plan grounded in the user's real recent scrimmage metrics.
 */
coachingRouter.post('/routines/generate', requireAuth, async (req, res, next) => {
  try {
    const parsedRequest = GenerateRoutineRequestSchema.parse(req.body);
    const supabase = createUserScopedSupabaseClient(req.accessToken!);

    const { data: gameRow, error: gameError } = await supabase
      .from('games')
      .select('id, slug, full_name')
      .eq('slug', parsedRequest.game_slug)
      .single();

    if (gameError || !gameRow) {
      throw new HttpError(404, `Game '${parsedRequest.game_slug}' was not found.`);
    }

    const performanceSnapshot = await fetchUserPerformanceSnapshot(
      supabase,
      req.authUser!.id,
      gameRow.id,
    );

    const envelope = await getCoachingService().generateRoutine({
      request: parsedRequest,
      performanceSnapshot,
    });

    // Archive any prior active routine for the same game so the new one becomes active cleanly
    await supabase
      .from('training_routine_plans')
      .update({ plan_status: 'archived' })
      .eq('user_id', req.authUser!.id)
      .eq('game_id', gameRow.id)
      .eq('plan_status', 'active');

    const { data: planRow, error: planError } = await supabase
      .from('training_routine_plans')
      .insert({
        user_id: req.authUser!.id,
        game_id: gameRow.id,
        target_role: parsedRequest.target_role,
        available_minutes: parsedRequest.available_minutes,
        focus_areas: parsedRequest.focus_areas,
        plan_title: envelope.plan.plan_title,
        coach_summary: envelope.plan.coach_summary,
        next_challenge_title: envelope.plan.next_challenge_title,
        next_challenge_description: envelope.plan.next_challenge_description,
        recommended_game_or_mode: envelope.plan.recommended_game_or_mode,
        generation_source: envelope.generation_source,
        language_model_identifier: envelope.language_model_identifier,
        input_performance_snapshot: performanceSnapshot,
        plan_status: 'active',
      })
      .select()
      .single();

    if (planError || !planRow) {
      throw new Error(planError?.message ?? 'Failed to save training routine plan.');
    }

    const exercisePayloads = envelope.plan.exercises.map((exercise) => ({
      ...exercise,
      routine_plan_id: planRow.id,
    }));

    const { data: savedExercises, error: exercisesError } = await supabase
      .from('training_routine_exercises')
      .insert(exercisePayloads)
      .select()
      .order('sequence_order', { ascending: true });

    if (exercisesError) {
      throw new Error(exercisesError.message);
    }

    await supabase.from('agent_execution_logs').insert({
      user_id: req.authUser!.id,
      routine_plan_id: planRow.id,
      provider_name: envelope.provider_name,
      execution_outcome: envelope.execution_outcome,
      latency_milliseconds: envelope.latency_milliseconds,
      prompt_tokens_count: envelope.prompt_tokens_count,
      completion_tokens_count: envelope.completion_tokens_count,
      error_message: envelope.error_message,
    });

    res.status(201).json({
      routine: {
        ...planRow,
        game: gameRow,
        exercises: savedExercises ?? [],
      },
      telemetry: {
        provider_name: envelope.provider_name,
        execution_outcome: envelope.execution_outcome,
        latency_milliseconds: envelope.latency_milliseconds,
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * Toggle an exercise's completion status and automatically sync the parent plan's completed status.
 */
coachingRouter.patch('/exercises/:exerciseId', requireAuth, async (req, res, next) => {
  try {
    const exerciseId = String(req.params.exerciseId);
    const { is_completed } = ToggleRoutineExerciseSchema.parse(req.body);
    const supabase = createUserScopedSupabaseClient(req.accessToken!);

    const { data: updatedExercise, error: updateError } = await supabase
      .from('training_routine_exercises')
      .update({
        is_completed,
        completed_at: is_completed ? new Date().toISOString() : null,
      })
      .eq('id', exerciseId)
      .select()
      .maybeSingle();

    if (updateError) {
      throw new Error(updateError.message);
    }
    if (!updatedExercise) {
      throw new HttpError(404, 'Routine exercise not found.');
    }

    // Check whether all sibling exercises are completed to update parent plan status
    const { data: siblingExercises, error: siblingError } = await supabase
      .from('training_routine_exercises')
      .select('id, is_completed')
      .eq('routine_plan_id', updatedExercise.routine_plan_id);

    if (siblingError) {
      throw new Error(siblingError.message);
    }

    const allCompleted =
      (siblingExercises?.length ?? 0) > 0 &&
      siblingExercises!.every((row) => row.is_completed === true);

    const nextPlanStatus = allCompleted ? 'completed' : 'active';
    await supabase
      .from('training_routine_plans')
      .update({
        plan_status: nextPlanStatus,
        completed_at: allCompleted ? new Date().toISOString() : null,
      })
      .eq('id', updatedExercise.routine_plan_id)
      .eq('user_id', req.authUser!.id);

    res.json({
      exercise: updatedExercise,
      plan_status: nextPlanStatus,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * Explicitly update a routine plan status (active | completed | archived).
 */
coachingRouter.patch('/routines/:planId/status', requireAuth, async (req, res, next) => {
  try {
    const planId = String(req.params.planId);
    const { plan_status } = UpdateRoutinePlanStatusSchema.parse(req.body);
    const supabase = createUserScopedSupabaseClient(req.accessToken!);

    const { data, error } = await supabase
      .from('training_routine_plans')
      .update({
        plan_status,
        completed_at: plan_status === 'completed' ? new Date().toISOString() : null,
      })
      .eq('id', planId)
      .eq('user_id', req.authUser!.id)
      .select()
      .maybeSingle();

    if (error) {
      throw new Error(error.message);
    }
    if (!data) {
      throw new HttpError(404, 'Training routine plan not found.');
    }

    res.json({ routine: data });
  } catch (err) {
    next(err);
  }
});

/**
 * Fetch recent AI execution & fallback observability logs for the current user.
 */
coachingRouter.get('/telemetry', requireAuth, async (req, res, next) => {
  try {
    const supabase = createUserScopedSupabaseClient(req.accessToken!);
    const { data, error } = await supabase
      .from('agent_execution_logs')
      .select(
        'id, routine_plan_id, provider_name, execution_outcome, latency_milliseconds, prompt_tokens_count, completion_tokens_count, error_message, created_at',
      )
      .eq('user_id', req.authUser!.id)
      .order('created_at', { ascending: false })
      .limit(15);

    if (error) {
      throw new Error(error.message);
    }

    res.json({ logs: data ?? [] });
  } catch (err) {
    next(err);
  }
});
