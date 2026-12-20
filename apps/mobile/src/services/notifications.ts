import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

export type TestNotificationKind = 'live_h2h' | 'live_br' | 'prematch' | 'final';

let initialized = false;

export function ensureNotificationEngineConfigured() {
  if (initialized || Platform.OS === 'web') return;
  initialized = true;

  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });

  if (Platform.OS === 'android') {
    Notifications.setNotificationChannelAsync('gaminghub-matches', {
      name: 'Partidos y Torneos',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 180, 100, 180],
      lightColor: '#FF5500',
    }).catch(() => {});
  }
}

export async function requestMatchNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  ensureNotificationEngineConfigured();

  const existing = await Notifications.getPermissionsAsync();
  if (existing.granted) return true;

  const requested = await Notifications.requestPermissionsAsync();
  return requested.granted;
}

export function buildMatchNotificationContent(
  kind: TestNotificationKind,
  antiSpoiler: boolean,
): { title: string; body: string } {
  switch (kind) {
    case 'live_br':
      return {
        title: 'FNCS · Partida 5 de 6 en vivo',
        body: antiSpoiler
          ? '50 Dúos en Zona 6 · Toca para ver el Top 5 en directo'
          : '#1 Peterbot & Pollo (312 pts · 2 VR) · Zona 6',
      };
    case 'prematch':
      return {
        title: 'Empieza en 15 min · KRÜ Esports vs Leviatán',
        body: 'VCT Americas · BO3 · Toca para ver alineaciones',
      };
    case 'final':
      return {
        title: antiSpoiler
          ? 'FINAL · Sentinels vs G2 Esports'
          : 'FINAL · Sentinels 2 - 1 G2 Esports',
        body: antiSpoiler
          ? 'VCT Americas · Toca para revelar el marcador y MVP'
          : 'VCT Americas · MVP: zekken (Rating 1.24)',
      };
    default:
      return {
        title: 'VCT Americas · Mapa 3 en vivo',
        body: antiSpoiler
          ? 'Sentinels vs G2 Esports · Mapa decisivo en curso'
          : 'Sentinels 1 - 1 G2 Esports · Ascent (9 - 7)',
      };
  }
}

export async function triggerLocalMatchNotification(
  kind: TestNotificationKind,
  antiSpoiler: boolean,
): Promise<{ delivered: boolean; title: string; body: string }> {
  const content = buildMatchNotificationContent(kind, antiSpoiler);
  if (Platform.OS === 'web') {
    return { delivered: false, ...content };
  }

  const granted = await requestMatchNotificationPermission();
  if (!granted) {
    return { delivered: false, ...content };
  }

  await Notifications.scheduleNotificationAsync({
    content: {
      title: content.title,
      body: content.body,
      sound: true,
      data: { kind, antiSpoiler },
    },
    trigger: null,
  });

  return { delivered: true, ...content };
}
