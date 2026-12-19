import { Image } from 'expo-image';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { DisplayFont } from '@/constants/theme';

const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

export function CinematicLaunchOverlay() {
  const reducedMotion = useReducedMotion();
  const [visible, setVisible] = useState(true);

  const containerOpacity = useSharedValue(1);
  const backdropOpacity = useSharedValue(0);
  const backdropScale = useSharedValue(1.07);
  const titleTranslateY = useSharedValue(30);
  const titleOpacity = useSharedValue(0);
  const lineScaleX = useSharedValue(0);
  const subtitleOpacity = useSharedValue(0);
  const subtitleTranslateY = useSharedValue(8);

  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});

    if (reducedMotion) {
      backdropOpacity.value = withTiming(0.28, { duration: 250 });
      titleTranslateY.value = 0;
      titleOpacity.value = withTiming(1, { duration: 250 });
      lineScaleX.value = 1;
      subtitleTranslateY.value = 0;
      subtitleOpacity.value = withTiming(0.55, { duration: 250 });
      containerOpacity.value = withDelay(750, withTiming(0, { duration: 300 }));
      const timer = setTimeout(() => setVisible(false), 1100);
      return () => clearTimeout(timer);
    }

    // 1. Subtle atmospheric esports arena backdrop drift
    backdropOpacity.value = withTiming(0.32, { duration: 900, easing: EASE_OUT });
    backdropScale.value = withTiming(1, { duration: 1800, easing: EASE_OUT });

    // 2. Masked editorial wordmark rise
    titleOpacity.value = withDelay(140, withTiming(1, { duration: 600, easing: EASE_OUT }));
    titleTranslateY.value = withDelay(140, withTiming(0, { duration: 680, easing: EASE_OUT }));

    // 3. Precision 1px hairline rule sweep
    lineScaleX.value = withDelay(440, withTiming(1, { duration: 560, easing: EASE_OUT }));

    // 4. Minimal subtitle fade-in
    subtitleOpacity.value = withDelay(600, withTiming(0.58, { duration: 480, easing: EASE_OUT }));
    subtitleTranslateY.value = withDelay(600, withTiming(0, { duration: 480, easing: EASE_OUT }));

    // 5. Smooth dissolve into the live app
    containerOpacity.value = withDelay(1750, withTiming(0, { duration: 420, easing: EASE_OUT }));

    const unmountTimer = setTimeout(() => setVisible(false), 2220);
    return () => clearTimeout(unmountTimer);
  }, [
    backdropOpacity,
    backdropScale,
    containerOpacity,
    lineScaleX,
    reducedMotion,
    subtitleOpacity,
    subtitleTranslateY,
    titleOpacity,
    titleTranslateY,
  ]);

  const containerStyle = useAnimatedStyle(() => ({
    opacity: containerOpacity.value,
  }));

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.value,
    transform: [{ scale: backdropScale.value }],
  }));

  const titleStyle = useAnimatedStyle(() => ({
    opacity: titleOpacity.value,
    transform: [{ translateY: titleTranslateY.value }],
  }));

  const lineStyle = useAnimatedStyle(() => ({
    transform: [{ scaleX: lineScaleX.value }],
  }));

  const subtitleStyle = useAnimatedStyle(() => ({
    opacity: subtitleOpacity.value,
    transform: [{ translateY: subtitleTranslateY.value }],
  }));

  if (!visible) {
    return null;
  }

  return (
    <Animated.View style={[styles.overlay, containerStyle]} pointerEvents="box-none">
      <Pressable
        style={styles.fill}
        onPress={() => {
          containerOpacity.value = withTiming(0, { duration: 200, easing: EASE_OUT });
          setTimeout(() => setVisible(false), 210);
        }}>
        {/* Very faint atmospheric esports tournament arena backdrop */}
        <Animated.View style={[styles.backdropContainer, backdropStyle]} pointerEvents="none">
          <Image
            source={require('@/assets/images/launch-arena-bg.jpg')}
            style={styles.backdropImage}
            contentFit="cover"
          />
        </Animated.View>

        {/* Deep matte vignette scrim to keep the arena whisper-quiet */}
        <View style={styles.scrim} pointerEvents="none" />

        {/* Editorial centered wordmark */}
        <View style={styles.centerContent} pointerEvents="none">
          <View style={styles.maskClip}>
            <Animated.Text style={[styles.wordmark, titleStyle]}>GAMINGHUB</Animated.Text>
          </View>
          <Animated.View style={[styles.precisionLine, lineStyle]} />
          <Animated.Text style={[styles.tagline, subtitleStyle]}>
            COMPETITIVE ESPORTS
          </Animated.Text>
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: '#09090B',
    zIndex: 9999,
  },
  fill: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  backdropContainer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  backdropImage: {
    width: '100%',
    height: '100%',
  },
  scrim: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(9, 9, 11, 0.56)',
  },
  centerContent: {
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 32,
  },
  maskClip: {
    overflow: 'hidden',
    paddingVertical: 4,
  },
  wordmark: {
    color: '#FAFAFA',
    fontFamily: DisplayFont.bold,
    fontSize: 31,
    letterSpacing: 7.5,
    paddingLeft: 7.5,
  },
  precisionLine: {
    width: 56,
    height: 1,
    backgroundColor: 'rgba(250, 250, 250, 0.72)',
  },
  tagline: {
    color: '#D4D4D8',
    fontFamily: DisplayFont.medium,
    fontSize: 10,
    letterSpacing: 4.4,
    paddingLeft: 4.4,
  },
});
