import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

/**
 * Syncs the user's followed esports team tags & names to Android's internal filesDir
 * (`widget_favorites.json`), read natively by `GamingHubWidgetProvider.kt` so the Home Screen
 * widget prioritizes all live/today matches of the user's favorite teams (minimum 3 matches).
 */
export function syncAndroidWidgetFavoriteTeams(tags: string[], names: string[]): void {
  if (Platform.OS !== 'android') return;
  try {
    const target = new File(Paths.document, 'widget_favorites.json');
    target.write(
      JSON.stringify({
        tags: Array.from(new Set(tags.map((t) => t.trim().toLowerCase()).filter(Boolean))),
        names: Array.from(new Set(names.map((n) => n.trim().toLowerCase()).filter(Boolean))),
        updated_at: new Date().toISOString(),
      }),
    );
  } catch {
    // Non-fatal on unsupported runtimes
  }
}
