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
 * OLED Athletic Broadcast surface — flat tonal elevation with ZERO noisy gray perimeter border.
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
          backgroundColor: highlighted ? theme.backgroundElevated : theme.backgroundCard,
          borderColor: highlighted ? theme.accentBorder : 'transparent',
          borderWidth: highlighted ? 1 : 0,
        },
        style,
      ]}>
      {children}
    </View>
  );
}

/**
 * Clean athletic broadcast header — condensed uppercase display title without AI filler subtitles.
 */
export function SectionHeader({
  title,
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
      <Text style={[styles.title, { color: theme.text }]} numberOfLines={1}>
        {title}
      </Text>
      {rightSlot}
    </View>
  );
}

/**
 * Clean underline navigation bar (Apple Sports / FotMob pattern) — replaces bordered segmented boxes.
 */
export function UnderlineTabs<T extends string>({
  items,
  activeKey,
  onChange,
  large = false,
}: {
  items: Array<{ key: T; label: string; badge?: number }>;
  activeKey: T;
  onChange: (key: T) => void;
  large?: boolean;
}) {
  const theme = useTheme();
  return (
    <View style={[styles.underlineBar, { borderBottomColor: theme.separator }]}>
      {items.map((item) => {
        const active = item.key === activeKey;
        return (
          <Pressable
            key={item.key}
            onPress={() => onChange(item.key)}
            style={[
              styles.underlineTab,
              {
                borderBottomColor: active ? theme.text : 'transparent',
              },
            ]}>
            <Text
              style={[
                large ? styles.underlineTabLargeText : styles.underlineTabText,
                { color: active ? theme.text : theme.textSecondary },
              ]}>
              {item.label}
              {item.badge != null && item.badge > 0 ? ` (${item.badge})` : ''}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * Horizontal divider-separated KPI strip (Option 1 OLED + Option 3 Barlow Condensed numerals).
 * Replaces 4 heavy bordered boxes with crisp native broadcast telemetry.
 */
export function StatStrip({
  items,
}: {
  items: Array<{
    label: string;
    value: string;
    tone?: 'accent' | 'success' | 'live' | 'pro' | 'neutral';
  }>;
}) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.statStrip,
        {
          borderTopColor: theme.separator,
          borderBottomColor: theme.separator,
        },
      ]}>
      {items.map((item, idx) => {
        const valueColor =
          item.tone === 'accent'
            ? theme.accentBright
            : item.tone === 'success'
              ? theme.success
              : item.tone === 'live'
                ? theme.live
                : item.tone === 'pro'
                  ? theme.pro
                  : theme.text;
        return (
          <View
            key={item.label}
            style={[
              styles.statStripCell,
              idx > 0 && { borderLeftWidth: 1, borderLeftColor: theme.separator },
            ]}>
            <Text style={[styles.statStripValue, { color: valueColor }]} numberOfLines={1}>
              {item.value}
            </Text>
            <Text style={[styles.statStripLabel, { color: theme.textSecondary }]} numberOfLines={1}>
              {item.label}
            </Text>
          </View>
        );
      })}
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
    <View style={[styles.proBadge, { backgroundColor: theme.pro }]}>
      <Text style={styles.proBadgeText}>{label}</Text>
    </View>
  );
}

/**
 * Restrained inline game indicator — crisp dot + label, zero bordered capsule clutter.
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
    <View style={styles.gameBadge}>
      <View style={[styles.gameDot, { backgroundColor: gameColor }]} />
      <Text style={[styles.gameBadgeText, { color: theme.textSecondary }]} numberOfLines={1}>
        {name}
      </Text>
    </View>
  );
}

/**
 * Flat tonal KPI cell — tabular Barlow Condensed numeral without noisy gray border.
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
    <View style={[styles.metricTile, { backgroundColor: theme.backgroundCard }]}>
      <Text style={[styles.metricValue, { color: valueColor }]} numberOfLines={1}>
        {value}
      </Text>
      <Text style={[styles.metricLabel, { color: theme.textSecondary }]} numberOfLines={1}>
        {label}
      </Text>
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
        ? '#000000'
        : variant === 'danger'
          ? theme.live
          : theme.text;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.actionPill,
        {
          backgroundColor,
          opacity: disabled ? 0.45 : pressed ? 0.8 : 1,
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
    gap: Spacing.twoHalf,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.two,
    paddingTop: Spacing.one,
  },
  title: {
    fontFamily: DisplayFont.bold,
    fontSize: 32,
    lineHeight: 34,
    letterSpacing: -0.2,
    textTransform: 'uppercase',
  },
  underlineBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 22,
    borderBottomWidth: 1,
  },
  underlineTab: {
    paddingVertical: 10,
    borderBottomWidth: 2,
    marginBottom: -1,
  },
  underlineTabText: {
    fontSize: 13,
    fontWeight: '600',
  },
  underlineTabLargeText: {
    fontFamily: DisplayFont.bold,
    fontSize: 24,
    letterSpacing: 0.2,
    textTransform: 'uppercase',
  },
  statStrip: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderBottomWidth: 1,
  },
  statStripCell: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 6,
    gap: 2,
  },
  statStripValue: {
    fontFamily: DisplayFont.bold,
    fontSize: 26,
    lineHeight: 28,
    fontVariant: ['tabular-nums'],
  },
  statStripLabel: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  divider: {
    height: 1,
    width: '100%',
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  proBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: Radius.xs,
    alignSelf: 'flex-start',
  },
  proBadgeText: {
    color: '#000000',
    fontFamily: DisplayFont.bold,
    fontSize: 12,
    letterSpacing: 0.6,
  },
  gameBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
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
    gap: 2,
  },
  metricValue: {
    fontFamily: DisplayFont.bold,
    fontSize: 26,
    lineHeight: 28,
    fontVariant: ['tabular-nums'],
  },
  metricLabel: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  actionPill: {
    paddingHorizontal: Spacing.three,
    paddingVertical: 12,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionPillText: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.1,
  },
});
