import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { HairlineDivider } from './ui-primitives';

function SkeletonBar({ width, height = 12 }: { width: number | `${number}%`; height?: number }) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const opacity = useSharedValue(0.5);

  useEffect(() => {
    if (reducedMotion) return;
    opacity.value = withRepeat(
      withSequence(
        withTiming(0.85, { duration: 750, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.38, { duration: 750, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      false,
    );
  }, [opacity, reducedMotion]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      style={[
        {
          width,
          height,
          borderRadius: Radius.xs,
          backgroundColor: theme.backgroundElevated,
        },
        animatedStyle,
      ]}
    />
  );
}

export function MatchListSkeleton({ rows = 4 }: { rows?: number }) {
  const theme = useTheme();
  return (
    <View style={[styles.group, { backgroundColor: theme.backgroundElement }]}>
      {Array.from({ length: rows }).map((_, idx) => (
        <View key={idx}>
          {idx > 0 ? <HairlineDivider /> : null}
          <View style={styles.row}>
            <View style={styles.between}>
              <SkeletonBar width="48%" height={10} />
              <SkeletonBar width={42} height={10} />
            </View>
            <View style={styles.between}>
              <SkeletonBar width={82} height={22} />
              <SkeletonBar width={56} height={22} />
              <SkeletonBar width={82} height={22} />
            </View>
          </View>
        </View>
      ))}
    </View>
  );
}

export function PresetListSkeleton({ rows = 3 }: { rows?: number }) {
  const theme = useTheme();
  return (
    <View style={[styles.group, { backgroundColor: theme.backgroundElement }]}>
      {Array.from({ length: rows }).map((_, idx) => (
        <View key={idx}>
          {idx > 0 ? <HairlineDivider /> : null}
          <View style={styles.row}>
            <SkeletonBar width="36%" height={10} />
            <SkeletonBar width="65%" height={18} />
            <View style={styles.inlineRow}>
              <SkeletonBar width={64} height={26} />
              <SkeletonBar width={64} height={26} />
              <SkeletonBar width={64} height={26} />
            </View>
          </View>
        </View>
      ))}
    </View>
  );
}

export function ScrimsDashboardSkeleton() {
  const theme = useTheme();
  return (
    <View style={{ gap: Spacing.three }}>
      <View style={styles.inlineRow}>
        <View style={[styles.tile, { backgroundColor: theme.backgroundElement }]}>
          <SkeletonBar width={70} height={24} />
          <SkeletonBar width={48} height={10} />
        </View>
        <View style={[styles.tile, { backgroundColor: theme.backgroundElement }]}>
          <SkeletonBar width={64} height={24} />
          <SkeletonBar width={44} height={10} />
        </View>
      </View>
      <MatchListSkeleton rows={3} />
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    borderRadius: Radius.md,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  row: {
    padding: Spacing.three,
    gap: 12,
  },
  between: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  inlineRow: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  tile: {
    flex: 1,
    padding: Spacing.three,
    borderRadius: Radius.md,
    borderCurve: 'continuous',
    gap: 8,
  },
});
