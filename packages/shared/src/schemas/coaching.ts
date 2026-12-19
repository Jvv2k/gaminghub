import { z } from 'zod';
import { EXERCISE_CATEGORIES, GENERATION_SOURCES } from '../constants/games.js';

export const GenerateRoutineRequestSchema = z.object({
  game_slug: z.string().trim().min(1),
  target_role: z.string().trim().min(1).max(60),
  available_minutes: z.number().int().min(10).max(360),
  focus_areas: z.array(z.string().trim().min(1).max(60)).max(5).default([]),
});

export const TrainingRoutineExerciseOutputSchema = z.object({
  sequence_order: z.number().int().positive(),
  exercise_title: z.string().trim().min(3).max(120),
  exercise_category: z.enum(EXERCISE_CATEGORIES),
  instructions_text: z.string().trim().min(10).max(600),
  duration_minutes: z.number().int().positive().max(180),
  target_benchmark_text: z.string().trim().min(3).max(200),
  recommended_tool_or_mode: z.string().trim().min(2).max(120),
});

export const TrainingRoutinePlanOutputSchema = z.object({
  plan_title: z.string().trim().min(4).max(120),
  coach_summary: z.string().trim().min(15).max(800),
  next_challenge_title: z.string().trim().min(4).max(120),
  next_challenge_description: z.string().trim().min(15).max(600),
  recommended_game_or_mode: z.string().trim().min(2).max(120),
  exercises: z.array(TrainingRoutineExerciseOutputSchema).min(2).max(8),
});

export const ToggleRoutineExerciseSchema = z.object({
  is_completed: z.boolean(),
});

export const UpdateRoutinePlanStatusSchema = z.object({
  plan_status: z.enum(['active', 'completed', 'archived']),
});

export const TrainingRoutinePlanResponseSchema = TrainingRoutinePlanOutputSchema.extend({
  generation_source: z.enum(GENERATION_SOURCES),
  language_model_identifier: z.string().nullable(),
});

export type GenerateRoutineRequest = z.infer<typeof GenerateRoutineRequestSchema>;
export type ToggleRoutineExerciseInput = z.infer<typeof ToggleRoutineExerciseSchema>;
export type UpdateRoutinePlanStatusInput = z.infer<typeof UpdateRoutinePlanStatusSchema>;
export type TrainingRoutineExerciseOutput = z.infer<typeof TrainingRoutineExerciseOutputSchema>;
export type TrainingRoutinePlanOutput = z.infer<typeof TrainingRoutinePlanOutputSchema>;
export type TrainingRoutinePlanResponse = z.infer<typeof TrainingRoutinePlanResponseSchema>;
