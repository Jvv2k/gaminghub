import { Platform } from 'react-native';

/**
 * OLED Athletic Broadcast Design System (GamingHub — Hybrid Option 1 + Option 3)
 * Pure OLED black canvas (#000000) + flat tonal surfaces without noisy gray borders +
 * hairline dividers (#1E2128) + Barlow Condensed athletic display numerals & headers +
 * surgical live red (#FF3B30) and broadcast orange (#FF5500).
 */
const ARENA_DARK = {
  text: '#FFFFFF',
  textSecondary: '#8E949E',
  textMuted: '#5D636F',
  background: '#000000',
  backgroundLowest: '#000000',
  backgroundElement: '#0A0B0E',
  backgroundCard: '#101216',
  backgroundElevated: '#171A21',
  backgroundSelected: '#20242E',
  border: '#1E2128',
  borderStrong: '#2C303A',
  separator: '#1E2128',
  accent: '#FF5500',
  accentBright: '#FF7A38',
  accentSoft: 'rgba(255, 85, 0, 0.14)',
  accentBorder: 'rgba(255, 85, 0, 0.32)',
  accentContrast: '#FFFFFF',
  pro: '#F5A623',
  proSoft: 'rgba(245, 166, 35, 0.14)',
  proBorder: 'rgba(245, 166, 35, 0.34)',
  success: '#30D158',
  successSoft: 'rgba(48, 209, 88, 0.14)',
  live: '#FF3B30',
  liveSoft: 'rgba(255, 59, 48, 0.16)',
  loss: '#FF453A',
  lossSoft: 'rgba(255, 69, 58, 0.14)',
  warning: '#FFD60A',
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
  'call-of-duty': '#30D158',
  'apex-legends': '#E11D48',
  'ea-sports-fc': '#30D158',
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
  chess: '#30D158',
};

export function getGameAccentColor(slug?: string | null): string {
  if (!slug) return ARENA_DARK.accent;
  return GAME_ACCENT_COLORS[slug.toLowerCase()] ?? ARENA_DARK.accent;
}

export const Radius = {
  xs: 4,
  sm: 6,
  md: 8,
  lg: 10,
  xl: 12,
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
  medium: 'BarlowCondensed_600SemiBold',
  semiBold: 'BarlowCondensed_700Bold',
  bold: 'BarlowCondensed_800ExtraBold',
} as const;

export const MaxContentWidth = 780;
