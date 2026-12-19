import { useQuery } from '@tanstack/react-query';
import { setAudioModeAsync, useAudioPlayer } from 'expo-audio';
import { Image } from 'expo-image';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { DisplayFont, getGameAccentColor, Radius } from '@/constants/theme';
import { useI18n } from '@/providers/i18n-provider';
import { useOnboarding } from '@/providers/onboarding-provider';
import { gamingHubApi } from '@/services/api';

const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
const ARENA_INTRO_SOUND = require('@/assets/audio/arena-intro.wav');

export function CinematicLaunchOverlay() {
  const reducedMotion = useReducedMotion();
  const { locale } = useI18n();
  const { state: onboardingState, isHydrated } = useOnboarding();
  const [visible, setVisible] = useState(true);
  const audioTriggeredRef = useRef(false);

  const player = useAudioPlayer(ARENA_INTRO_SOUND);

  const matchesQuery = useQuery({
    queryKey: ['esports-matches', 'splash-league'],
    queryFn: () => gamingHubApi.getMatches({}),
    staleTime: 60_000,
  });

  const activeLeague = useMemo(() => {
    const matches = matchesQuery.data?.matches ?? [];
    const featured = matches.find((m) => m.match_status === 'live') ?? matches[0];
    if (!featured) {
      return {
        label: 'ARENA SEASON 2026',
        isLive: true,
        accent: '#FF5A36',
      };
    }
    return {
      label: (featured.tournament?.tournament_name ?? featured.game?.full_name ?? 'ARENA LIVE').toUpperCase(),
      isLive: featured.match_status === 'live',
      accent: getGameAccentColor(featured.game?.slug),
    };
  }, [matchesQuery.data?.matches]);

  const containerOpacity = useSharedValue(1);
  const backdropOpacity = useSharedValue(0);
  const backdropScale = useSharedValue(1.08);
  const titleTranslateY = useSharedValue(28);
  const titleOpacity = useSharedValue(0);
  const lineScaleX = useSharedValue(0);
  const subtitleOpacity = useSharedValue(0);
  const subtitleTranslateY = useSharedValue(8);

  // Play subtle stadium crowd swell once (respects iOS/Android silent mode & never stops music)
  useEffect(() => {
    if (!isHydrated || audioTriggeredRef.current || !visible) return;
    audioTriggeredRef.current = true;

    if (!onboardingState.welcomeSoundEnabled || Platform.OS === 'web') return;

    void (async () => {
      try {
        await setAudioModeAsync({
          playsInSilentMode: false,
          interruptionMode: 'mixWithOthers',
        });
        player.volume = 0.38;
        player.play();
      } catch {
        // Ignore audio errors gracefully on devices/simulators without audio output
      }
    })();
  }, [isHydrated, onboardingState.welcomeSoundEnabled, player, visible]);

  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});

    if (reducedMotion) {
      backdropOpacity.value = withTiming(0.32, { duration: 250 });
      titleTranslateY.value = 0;
      titleOpacity.value = withTiming(1, { duration: 250 });
      lineScaleX.value = 1;
      subtitleTranslateY.value = 0;
      subtitleOpacity.value = withTiming(0.75, { duration: 250 });
      containerOpacity.value = withDelay(900, withTiming(0, { duration: 300 }));
      const timer = setTimeout(() => setVisible(false), 1250);
      return () => clearTimeout(timer);
    }

    backdropOpacity.value = withTiming(0.42, { duration: 900, easing: EASE_OUT });
    backdropScale.value = withTiming(1, { duration: 1900, easing: EASE_OUT });

    titleOpacity.value = withDelay(140, withTiming(1, { duration: 600, easing: EASE_OUT }));
    titleTranslateY.value = withDelay(140, withTiming(0, { duration: 680, easing: EASE_OUT }));

    lineScaleX.value = withDelay(440, withTiming(1, { duration: 540, easing: EASE_OUT }));

    subtitleOpacity.value = withDelay(560, withTiming(0.82, { duration: 480, easing: EASE_OUT }));
    subtitleTranslateY.value = withDelay(560, withTiming(0, { duration: 480, easing: EASE_OUT }));

    containerOpacity.value = withDelay(1950, withTiming(0, { duration: 420, easing: EASE_OUT }));

    const unmountTimer = setTimeout(() => setVisible(false), 2400);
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
          try {
            player.pause();
          } catch {
            // ignore
          }
          containerOpacity.value = withTiming(0, { duration: 180, easing: EASE_OUT });
          setTimeout(() => setVisible(false), 190);
        }}>
        {/* Atmospheric live-league esports arena backdrop */}
        <Animated.View style={[styles.backdropContainer, backdropStyle]} pointerEvents="none">
          <Image
            source={require('@/assets/images/launch-arena-bg.jpg')}
            style={styles.backdropImage}
            contentFit="cover"
          />
          <View style={[styles.leagueTint, { backgroundColor: activeLeague.accent }]} />
        </Animated.View>

        <View style={styles.scrim} pointerEvents="none" />

        {/* Centered GamingHub wordmark */}
        <View style={styles.centerContent} pointerEvents="none">
          <View style={styles.maskClip}>
            <Animated.Text style={[styles.wordmark, titleStyle]}>GAMINGHUB</Animated.Text>
          </View>
          <Animated.View
            style={[styles.precisionLine, { backgroundColor: activeLeague.accent }, lineStyle]}
          />
          <Animated.Text style={[styles.tagline, subtitleStyle]}>
            ARENA BROADCAST · ESPORTS
          </Animated.Text>
        </View>

        {/* Active league / season indicator at bottom */}
        <Animated.View style={[styles.leagueFooter, subtitleStyle]} pointerEvents="none">
          <View
            style={[
              styles.leagueBadge,
              { borderColor: `${activeLeague.accent}66` },
            ]}>
            <View style={[styles.leagueDot, { backgroundColor: activeLeague.accent }]} />
            <Text style={styles.leagueText} numberOfLines={1}>
              {activeLeague.label}
              {activeLeague.isLive ? (locale === 'en' ? ' · LIVE' : ' · EN VIVO') : ''}
            </Text>
          </View>
        </Animated.View>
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
    backgroundColor: '#0C0E13',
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
  leagueTint: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    opacity: 0.16,
  },
  scrim: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(12, 14, 19, 0.62)',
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
    color: '#EAEAF2',
    fontFamily: DisplayFont.bold,
    fontSize: 32,
    letterSpacing: 7.5,
    paddingLeft: 7.5,
  },
  precisionLine: {
    width: 64,
    height: 2,
    borderRadius: 1,
  },
  tagline: {
    color: '#AAABB1',
    fontFamily: DisplayFont.medium,
    fontSize: 10,
    letterSpacing: 4.2,
    paddingLeft: 4.2,
  },
  leagueFooter: {
    position: 'absolute',
    bottom: 58,
    left: 24,
    right: 24,
    alignItems: 'center',
  },
  leagueBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(17, 19, 25, 0.85)',
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radius.pill,
  },
  leagueDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  leagueText: {
    color: '#EAEAF2',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
});
