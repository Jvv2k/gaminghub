import { Colors } from '@/constants/theme';

/**
 * Arena Broadcast Dark is dark-first across iOS, Android, and Web so live
 * scores, team crests, and telemetry maintain broadcast contrast in any lighting.
 */
export function useTheme() {
  return Colors.dark;
}
