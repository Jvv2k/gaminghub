export const FEATURED_GAME_SLUGS = [
  'valorant',
  'counter-strike-2',
  'fortnite',
  'rainbow-six-siege',
  'league-of-legends',
  'rocket-league',
  'dota-2',
  'call-of-duty',
  'apex-legends',
  'overwatch-2',
  'gears-of-war-e-day',
  'ea-sports-fc',
  'halo-infinite',
  'street-fighter-6',
  'mobile-legends',
  'pubg',
] as const;

export const EXPANDED_GAME_SLUGS = [
  'super-smash-bros-ultimate',
  'tekken-8',
  'brawl-stars',
  'clash-royale',
  'free-fire',
  'pubg-mobile',
  'honor-of-kings',
  'teamfight-tactics',
  'starcraft-2',
  'hearthstone',
  'marvel-rivals',
  'deadlock',
  'pokemon-vgc',
  'nba-2k',
  'f1-esports',
  'gran-turismo',
  'splatoon-3',
  'chess',
] as const;

export const SUPPORTED_GAME_SLUGS = [
  ...FEATURED_GAME_SLUGS,
  ...EXPANDED_GAME_SLUGS,
] as const;

export type FeaturedGameSlug = (typeof FEATURED_GAME_SLUGS)[number];
export type SupportedGameSlug = (typeof SUPPORTED_GAME_SLUGS)[number];

export const INPUT_DEVICE_TYPES = [
  'mouse_and_keyboard',
  'controller',
  'hybrid',
] as const;

export type InputDeviceType = (typeof INPUT_DEVICE_TYPES)[number];

export const PRESET_VISIBILITY_SCOPES = ['private', 'team', 'public'] as const;
export type PresetVisibilityScope = (typeof PRESET_VISIBILITY_SCOPES)[number];

export const MATCH_STATUSES = [
  'scheduled',
  'live',
  'completed',
  'postponed',
  'cancelled',
] as const;
export type MatchStatus = (typeof MATCH_STATUSES)[number];

export const SCRIMMAGE_MATCH_CATEGORIES = [
  'team_scrimmage',
  'official_tournament',
  'solo_ranked',
  'custom_practice',
] as const;
export type ScrimmageMatchCategory = (typeof SCRIMMAGE_MATCH_CATEGORIES)[number];

export const MATCH_OUTCOMES = ['victory', 'defeat', 'draw'] as const;
export type MatchOutcome = (typeof MATCH_OUTCOMES)[number];

export const EXERCISE_CATEGORIES = [
  'aim_mechanics',
  'movement',
  'game_sense',
  'utility_lineups',
  'video_review',
  'mental_reset',
] as const;
export type ExerciseCategory = (typeof EXERCISE_CATEGORIES)[number];

export const GENERATION_SOURCES = [
  'language_model',
  'deterministic_fallback',
] as const;
export type GenerationSource = (typeof GENERATION_SOURCES)[number];
