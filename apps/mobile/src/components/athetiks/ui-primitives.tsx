import type { ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { DisplayFont, getGameAccentColor, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/**
 * Arena Broadcast Dark card surface — deep carbon elevation with crisp 1px structural hairline.
 */
export function AthetiksCard({
  children,
  style,
  highlighted = false,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  highlighted?: boolean;
}) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.surface,
        {
          backgroundColor: theme.backgroundCard,
          borderColor: highlighted ? theme.accentBorder : theme.border,
          borderWidth: 1,
        },
        style,
      ]}>
      {children}
    </View>
  );
}

/**
 * Assertive broadcast header with tight-tracked display title and optional right CTA.
 */
export function SectionHeader({
  title,
  subtitle,
  rightSlot,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  rightSlot?: ReactNode;
}) {
  const theme = useTheme();
  return (
    <View style={styles.headerRow}>
      <View style={styles.headerTextBlock}>
        <Text style={[styles.title, { color: theme.text }]}>{title}</Text>
        {subtitle ? (
          <Text style={[styles.subtitle, { color: theme.textSecondary }]}>{subtitle}</Text>
        ) : null}
      </View>
      {rightSlot}
    </View>
  );
}

export function HairlineDivider() {
  const theme = useTheme();
  return <View style={[styles.divider, { backgroundColor: theme.separator }]} />;
}

export function LiveDot() {
  const theme = useTheme();
  return <View style={[styles.liveDot, { backgroundColor: theme.live }]} />;
}

export function ProBadge({ label = 'PRO' }: { label?: string }) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.proBadge,
        { backgroundColor: theme.proSoft, borderColor: theme.proBorder },
      ]}>
      <Text style={[styles.proBadgeText, { color: theme.pro }]}>{label}</Text>
    </View>
  );
}

/**
 * Compact semantic game indicator pill with subtle per-game color dot.
 */
export function GameBadge({
  name,
  slug,
}: {
  name: string;
  slug?: string | null;
}) {
  const theme = useTheme();
  const gameColor = getGameAccentColor(slug);
  return (
    <View
      style={[
        styles.gameBadge,
        {
          backgroundColor: theme.backgroundElevated,
          borderColor: theme.border,
        },
      ]}>
      <View style={[styles.gameDot, { backgroundColor: gameColor }]} />
      <Text style={[styles.gameBadgeText, { color: theme.textSecondary }]} numberOfLines={1}>
        {name}
      </Text>
    </View>
  );
}

/**
 * Telemetry KPI cell — tabular numeral on elevated carbon surface with crisp hairline frame.
 */
export function MetricTile({
  label,
  value,
  tone = 'neutral',
}: {
  label: string;
  value: string;
  tone?: 'accent' | 'success' | 'live' | 'pro' | 'neutral';
}) {
  const theme = useTheme();
  const valueColor =
    tone === 'accent'
      ? theme.accentBright
      : tone === 'success'
        ? theme.success
        : tone === 'live'
          ? theme.live
          : tone === 'pro'
            ? theme.pro
            : theme.text;

  return (
    <View
      style={[
        styles.metricTile,
        {
          backgroundColor: theme.backgroundCard,
          borderColor: theme.border,
        },
      ]}>
      <Text style={[styles.metricValue, { color: valueColor }]}>{value}</Text>
      <Text style={[styles.metricLabel, { color: theme.textMuted }]}>{label}</Text>
    </View>
  );
}

export function ActionPill({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'pro' | 'danger';
  disabled?: boolean;
}) {
  const theme = useTheme();
  const backgroundColor =
    variant === 'primary'
      ? theme.accent
      : variant === 'pro'
        ? theme.pro
        : variant === 'danger'
          ? theme.liveSoft
          : theme.backgroundElevated;
  const textColor =
    variant === 'primary'
      ? theme.accentContrast
      : variant === 'pro'
        ? '#0C0E13'
        : variant === 'danger'
          ? theme.live
          : theme.text;
  const borderColor =
    variant === 'secondary'
      ? theme.border
      : variant === 'danger'
        ? 'rgba(239, 68, 68, 0.35)'
        : 'transparent';

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.actionPill,
        {
          backgroundColor,
          borderColor,
          borderWidth: variant === 'secondary' || variant === 'danger' ? 1 : 0,
          opacity: disabled ? 0.45 : pressed ? 0.82 : 1,
        },
      ]}>
      <Text style={[styles.actionPillText, { color: textColor }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  surface: {
    padding: Spacing.three,
    borderRadius: Radius.md,
    borderCurve: 'continuous',
    gap: Spacing.twoHalf,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.two,
    paddingTop: Spacing.one,
  },
  headerTextBlock: {
    flex: 1,
    gap: 3,
  },
  title: {
    fontFamily: DisplayFont.bold,
    fontSize: 28,
    lineHeight: 32,
    letterSpacing: -0.6,
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 18,
  },
  divider: {
    height: 1,
    width: '100%',
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  proBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.xs,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  proBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  gameBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radius.xs,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  gameDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  gameBadgeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  metricTile: {
    flex: 1,
    minWidth: 96,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: Radius.md,
    borderCurve: 'continuous',
    borderWidth: 1,
    gap: 3,
  },
  metricValue: {
    fontFamily: DisplayFont.bold,
    fontSize: 24,
    letterSpacing: -0.5,
    fontVariant: ['tabular-nums'],
  },
  metricLabel: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  actionPill: {
    paddingHorizontal: Spacing.three,
    paddingVertical: 13,
    borderRadius: Radius.sm,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionPillText: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
});
