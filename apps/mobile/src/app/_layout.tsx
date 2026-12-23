import {
  BarlowCondensed_600SemiBold,
  BarlowCondensed_700Bold,
  BarlowCondensed_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/barlow-condensed';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DarkTheme, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';

import AppTabs from '@/components/app-tabs';
import { ArenaDialogHost } from '@/components/athetiks/arena-dialog-provider';
import { CinematicLaunchOverlay } from '@/components/cinematic-launch-overlay';
import { OnboardingFlow } from '@/components/onboarding/onboarding-flow';
import { Colors } from '@/constants/theme';
import { AuthProvider } from '@/providers/auth-provider';
import { I18nProvider } from '@/providers/i18n-provider';
import { OnboardingProvider } from '@/providers/onboarding-provider';
import { ensureNotificationEngineConfigured } from '@/services/notifications';

SplashScreen.preventAutoHideAsync();

const ArenaNavigationTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: Colors.dark.text,
    background: Colors.dark.background,
    card: Colors.dark.background,
    text: Colors.dark.text,
    border: Colors.dark.border,
    notification: Colors.dark.live,
  },
};

export default function RootLayout() {
  useFonts({
    BarlowCondensed_600SemiBold,
    BarlowCondensed_700Bold,
    BarlowCondensed_800ExtraBold,
  });

  useEffect(() => {
    ensureNotificationEngineConfigured();
  }, []);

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
        <AuthProvider>
          <OnboardingProvider>
            <ThemeProvider value={ArenaNavigationTheme}>
              <ArenaDialogHost>
                <StatusBar style="light" />
                <AppTabs />
                <OnboardingFlow />
                <CinematicLaunchOverlay />
              </ArenaDialogHost>
            </ThemeProvider>
          </OnboardingProvider>
        </AuthProvider>
      </I18nProvider>
    </QueryClientProvider>
  );
}
