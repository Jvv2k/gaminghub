import { z } from 'zod';

export const FOLLOW_ENTITY_TYPES = ['organization', 'roster', 'player'] as const;
export type FollowEntityType = (typeof FOLLOW_ENTITY_TYPES)[number];

export const UpsertUserFollowSchema = z.object({
  target_entity_type: z.enum(FOLLOW_ENTITY_TYPES),
  target_entity_id: z.string().uuid(),
  notify_before_match_minutes: z.number().int().min(0).max(120).default(15),
  notify_on_match_start: z.boolean().default(true),
  notify_on_match_result: z.boolean().default(true),
  show_in_home_widget: z.boolean().default(true),
});

export const RegisterPushTokenSchema = z.object({
  expo_push_notification_token: z.string().trim().min(10).max(255),
});

export const RegisterEsportsOrganizationSchema = z.object({
  full_name: z.string().trim().min(2).max(60),
  short_tag: z
    .string()
    .trim()
    .min(2)
    .max(6)
    .transform((value) => value.toUpperCase()),
  game_id: z.string().uuid(),
  region_name: z.string().trim().min(2).max(40).default('Latin America'),
  country_code: z
    .string()
    .trim()
    .length(2)
    .transform((value) => value.toUpperCase())
    .nullable()
    .optional(),
  official_web_address: z.string().trim().url().nullable().optional(),
  auto_follow: z.boolean().default(true),
});

export interface WidgetBattleRoyaleTopEntry {
  rank: number;
  players_label: string;
  org_tag: string;
  wins: number;
  points: number;
}

export interface WidgetMatchSnapshot {
  generated_at: string;
  has_followed_match: boolean;
  featured_match: {
    match_id: string;
    match_format_kind?: 'head_to_head' | 'battle_royale';
    game_slug?: string;
    game_name: string;
    tournament_name: string;
    match_status: 'scheduled' | 'live' | 'completed' | 'postponed' | 'cancelled';
    home_team_tag: string;
    home_team_name?: string;
    away_team_tag: string;
    away_team_name?: string;
    home_roster_score: number;
    away_roster_score: number;
    best_of_maps_count: number;
    scheduled_start_timestamp: string;
    battle_royale_lobby?: {
      format_label: string;
      current_game_number: number;
      total_games_count: number;
      top_3: WidgetBattleRoyaleTopEntry[];
    } | null;
  } | null;
  upcoming_matches?: Array<{
    match_id: string;
    home_team_tag: string;
    home_team_name: string;
    away_team_tag: string;
    away_team_name: string;
    scheduled_start_timestamp: string;
  }>;
  upcoming_count: number;
}

export type UpsertUserFollowInput = z.infer<typeof UpsertUserFollowSchema>;
export type RegisterPushTokenInput = z.infer<typeof RegisterPushTokenSchema>;
export type RegisterEsportsOrganizationInput = z.infer<typeof RegisterEsportsOrganizationSchema>;
