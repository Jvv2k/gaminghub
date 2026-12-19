import { Platform } from 'react-native';

/**
 * Arena Broadcast Dark Design System (GamingHub)
 * Deep carbon elevation tiers + kinetic vermilion-coral signature accent +
 * semantic per-game badges and crisp tabular telemetry.
 */
const ARENA_DARK = {
  text: '#EAEAF2',
  textSecondary: '#AAABB1',
  textMuted: '#74757C',
  background: '#0C0E13',
  backgroundLowest: '#08090D',
  backgroundElement: '#111319',
  backgroundCard: '#171A20',
  backgroundElevated: '#1D2026',
  backgroundSelected: '#23262D',
  border: '#2E3138',
  borderStrong: '#3C404A',
  separator: 'rgba(255, 255, 255, 0.08)',
  accent: '#FF5A36',
  accentBright: '#FF8F78',
  accentSoft: 'rgba(255, 90, 54, 0.16)',
  accentBorder: 'rgba(255, 90, 54, 0.36)',
  accentContrast: '#FFFFFF',
  pro: '#F59E0B',
  proSoft: 'rgba(245, 158, 11, 0.16)',
  proBorder: 'rgba(245, 158, 11, 0.35)',
  success: '#10B981',
  successSoft: 'rgba(16, 185, 129, 0.16)',
  live: '#EF4444',
  liveSoft: 'rgba(239, 68, 68, 0.18)',
  loss: '#F43F5E',
  lossSoft: 'rgba(244, 63, 94, 0.16)',
  warning: '#F59E0B',
} as const;

export const Colors = {
  light: ARENA_DARK,
  dark: ARENA_DARK,
} as const;

export type ThemePalette = typeof ARENA_DARK;
export type ThemeColor = keyof ThemePalette;

export const GAME_ACCENT_COLORS: Record<string, string> = {
  valorant: '#FF4655',
  'counter-strike-2': '#F59E0B',
  'league-of-legends': '#38BDF8',
  'dota-2': '#EF4444',
  'rainbow-six-siege': '#60A5FA',
  'rocket-league': '#3B82F6',
  fortnite: '#A855F7',
  'gears-of-war-e-day': '#DC2626',
  'overwatch-2': '#FB923C',
  'call-of-duty': '#22C55E',
  'apex-legends': '#E11D48',
  'ea-sports-fc': '#10B981',
  'halo-infinite': '#06B6D4',
  'street-fighter-6': '#F43F5E',
  'mobile-legends': '#818CF8',
  pubg: '#EAB308',
  'super-smash-bros-ultimate': '#F97316',
  'tekken-8': '#E11D48',
  'brawl-stars': '#FACC15',
  'clash-royale': '#38BDF8',
  'free-fire': '#FB923C',
  'pubg-mobile': '#EAB308',
  'honor-of-kings': '#F59E0B',
  'teamfight-tactics': '#A855F7',
  'starcraft-2': '#3B82F6',
  hearthstone: '#D97706',
  'marvel-rivals': '#EF4444',
  deadlock: '#84CC16',
  'pokemon-vgc': '#FACC15',
  'nba-2k': '#F97316',
  'f1-esports': '#DC2626',
  'gran-turismo': '#38BDF8',
  'splatoon-3': '#C084FC',
  chess: '#10B981',
};

export function getGameAccentColor(slug?: string | null): string {
  if (!slug) return ARENA_DARK.accent;
  return GAME_ACCENT_COLORS[slug.toLowerCase()] ?? ARENA_DARK.accent;
}

export const Radius = {
  xs: 6,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 999,
} as const;

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  twoHalf: 12,
  three: 16,
  four: 20,
  five: 28,
  six: 40,
} as const;

export const Fonts = Platform.select({
  ios: {
    sans: 'system-ui',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: "system-ui, -apple-system, 'Segoe UI', sans-serif",
    serif: 'Georgia, serif',
    rounded: 'system-ui, -apple-system, sans-serif',
    mono: "ui-monospace, 'Cascadia Code', monospace",
  },
});

export const DisplayFont = {
  medium: 'SpaceGrotesk_500Medium',
  semiBold: 'SpaceGrotesk_600SemiBold',
  bold: 'SpaceGrotesk_700Bold',
} as const;

export const MaxContentWidth = 780;
