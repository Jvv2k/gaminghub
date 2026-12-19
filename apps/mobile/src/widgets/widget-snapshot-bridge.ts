import type { WidgetMatchSnapshot } from '@gaminghub/shared';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const WIDGET_CACHE_KEY = 'gaminghub_home_widget_snapshot_v1';

/**
 * Persists the compact Home Screen Widget payload locally so native
 * iOS WidgetKit (App Group) and Android Glance bridges share one schema.
 */
export async function persistWidgetSnapshotLocally(snapshot: WidgetMatchSnapshot): Promise<void> {
  const serialized = JSON.stringify(snapshot);
  if (Platform.OS === 'web') {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(WIDGET_CACHE_KEY, serialized);
    }
    return;
  }
  await SecureStore.setItemAsync(WIDGET_CACHE_KEY, serialized);
}

export async function readCachedWidgetSnapshot(): Promise<WidgetMatchSnapshot | null> {
  try {
    const raw =
      Platform.OS === 'web'
        ? typeof localStorage !== 'undefined'
          ? localStorage.getItem(WIDGET_CACHE_KEY)
          : null
        : await SecureStore.getItemAsync(WIDGET_CACHE_KEY);
    return raw ? (JSON.parse(raw) as WidgetMatchSnapshot) : null;
  } catch {
    return null;
  }
}
