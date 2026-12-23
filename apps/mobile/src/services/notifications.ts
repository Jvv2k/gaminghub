import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

export type TestNotificationKind = 'live_h2h' | 'live_br' | 'prematch' | 'final';

const ANDROID_MATCH_CHANNEL_ID = 'gaminghub-matches';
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
    Notifications.setNotificationChannelAsync(ANDROID_MATCH_CHANNEL_ID, {
      name: 'Partidos y Torneos',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 200, 120, 200],
      lightColor: '#FF5500',
      sound: 'default',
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
    trigger:
      Platform.OS === 'android'
        ? {
            type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
            seconds: 1,
            channelId: ANDROID_MATCH_CHANNEL_ID,
          }
        : null,
  });

  return { delivered: true, ...content };
}

export interface SchedulableMatchItem {
  id: string;
  homeName: string;
  awayName: string;
  gameName: string;
  tournamentName: string;
  startIso: string;
}

/**
 * Automatically schedules native local notifications (15 min before kickoff & at start)
 * for upcoming real matches so alerts fire reliably on Android/iOS even without Firebase FCM.
 */
export async function syncScheduledMatchNotifications(
  upcomingMatches: SchedulableMatchItem[],
  opts: { preMatch15m: boolean; matchStart: boolean },
): Promise<number> {
  if (Platform.OS === 'web') return 0;
  ensureNotificationEngineConfigured();

  const perms = await Notifications.getPermissionsAsync();
  if (!perms.granted) return 0;

  try {
    const existing = await Notifications.getAllScheduledNotificationsAsync();
    for (const req of existing) {
      if (req.content.data?.source === 'gaminghub-match-auto') {
        await Notifications.cancelScheduledNotificationAsync(req.identifier).catch(() => {});
      }
    }

    const nowMs = Date.now();
    let scheduledCount = 0;

    for (const match of upcomingMatches.slice(0, 10)) {
      const startMs = Date.parse(match.startIso);
      if (!Number.isFinite(startMs) || startMs <= nowMs + 60_000) continue;

      if (opts.preMatch15m && startMs - 15 * 60_000 > nowMs + 30_000) {
        const triggerDate = new Date(startMs - 15 * 60_000);
        await Notifications.scheduleNotificationAsync({
          content: {
            title: `En 15 min · ${match.homeName} vs ${match.awayName}`,
            body: `${match.gameName} · ${match.tournamentName}`,
            sound: true,
            data: { source: 'gaminghub-match-auto', matchId: match.id },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: triggerDate,
            ...(Platform.OS === 'android' ? { channelId: ANDROID_MATCH_CHANNEL_ID } : {}),
          },
        });
        scheduledCount += 1;
      }

      if (opts.matchStart) {
        await Notifications.scheduleNotificationAsync({
          content: {
            title: `¡Ya empezó! ${match.homeName} vs ${match.awayName}`,
            body: `${match.gameName} · ${match.tournamentName} — Toca para seguir en vivo`,
            sound: true,
            data: { source: 'gaminghub-match-auto', matchId: match.id },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: new Date(startMs),
            ...(Platform.OS === 'android' ? { channelId: ANDROID_MATCH_CHANNEL_ID } : {}),
          },
        });
        scheduledCount += 1;
      }
    }

    return scheduledCount;
  } catch {
    return 0;
  }
}
