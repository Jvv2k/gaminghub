import {
  SpaceGrotesk_500Medium,
  SpaceGrotesk_600SemiBold,
  SpaceGrotesk_700Bold,
  useFonts,
} from '@expo-google-fonts/space-grotesk';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DarkTheme, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';

import AppTabs from '@/components/app-tabs';
import { CinematicLaunchOverlay } from '@/components/cinematic-launch-overlay';
import { OnboardingFlow } from '@/components/onboarding/onboarding-flow';
import { Colors } from '@/constants/theme';
import { AuthProvider } from '@/providers/auth-provider';
import { I18nProvider } from '@/providers/i18n-provider';
import { OnboardingProvider } from '@/providers/onboarding-provider';

SplashScreen.preventAutoHideAsync();

const ArenaNavigationTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: Colors.dark.accent,
    background: Colors.dark.background,
    card: Colors.dark.backgroundElement,
    text: Colors.dark.text,
    border: Colors.dark.border,
    notification: Colors.dark.live,
  },
};

export default function RootLayout() {
  useFonts({
    SpaceGrotesk_500Medium,
    SpaceGrotesk_600SemiBold,
    SpaceGrotesk_700Bold,
  });

  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            retry: 1,
          },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <I18nProvider>
        <OnboardingProvider>
          <AuthProvider>
            <ThemeProvider value={ArenaNavigationTheme}>
              <StatusBar style="light" />
              <AppTabs />
              <OnboardingFlow />
              <CinematicLaunchOverlay />
            </ThemeProvider>
          </AuthProvider>
        </OnboardingProvider>
      </I18nProvider>
    </QueryClientProvider>
  );
}
