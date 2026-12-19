import { z } from 'zod';
import { MATCH_OUTCOMES, SCRIMMAGE_MATCH_CATEGORIES } from '../constants/games.js';

export const ScrimmagePlayerPerformanceInputSchema = z.object({
  user_id: z.string().uuid().nullable().optional(),
  player_display_name: z.string().trim().min(1).max(60),
  played_role: z.string().trim().min(1).max(50),
  selected_character_name: z.string().trim().max(60).nullable().optional(),
  eliminations_count: z.number().int().min(0).default(0),
  deaths_count: z.number().int().min(0).default(0),
  assists_count: z.number().int().min(0).default(0),
  average_damage_per_round: z.number().min(0).max(2000).nullable().optional(),
  headshot_percentage: z.number().min(0).max(100).nullable().optional(),
  first_eliminations_count: z.number().int().min(0).default(0),
  clutch_rounds_won_count: z.number().int().min(0).default(0),
  custom_game_metrics: z.record(z.unknown()).default({}),
  self_rating_score: z.number().int().min(1).max(5).nullable().optional(),
  performance_notes: z.string().trim().max(600).nullable().optional(),
});

export const CreateScrimmageMatchSchema = z.object({
  game_id: z.string().uuid(),
  team_id: z.string().uuid().nullable().optional(),
  match_category: z.enum(SCRIMMAGE_MATCH_CATEGORIES).default('solo_ranked'),
  opponent_team_name: z.string().trim().max(80).nullable().optional(),
  map_name: z.string().trim().min(1).max(80),
  rounds_won_count: z.number().int().min(0),
  rounds_lost_count: z.number().int().min(0),
  match_outcome: z.enum(MATCH_OUTCOMES),
  duration_minutes: z.number().int().positive().max(300).nullable().optional(),
  played_at: z.string().datetime().optional(),
  video_review_web_address: z.string().url().nullable().optional(),
  tactical_notes: z.string().trim().max(1000).nullable().optional(),
  player_performances: z.array(ScrimmagePlayerPerformanceInputSchema).min(1).max(10),
});

export type CreateScrimmageMatchInput = z.infer<typeof CreateScrimmageMatchSchema>;
export type ScrimmagePlayerPerformanceInput = z.infer<typeof ScrimmagePlayerPerformanceInputSchema>;
