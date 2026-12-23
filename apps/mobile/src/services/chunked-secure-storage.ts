import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const CHUNK_SIZE = 1500;
const MANIFEST_PREFIX = '__chunked_v1__:';

function sanitizeKey(rawKey: string): string {
  // expo-secure-store keys may only contain alphanumeric chars, '.', '-', '_'
  return rawKey.replace(/[^a-zA-Z0-9._-]/g, '_');
}

export const chunkedSecureStorage = {
  getItem: async (rawKey: string): Promise<string | null> => {
    const key = sanitizeKey(rawKey);
    if (Platform.OS === 'web') {
      return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
    }

    try {
      const root = await SecureStore.getItemAsync(key);
      if (!root) return null;

      if (!root.startsWith(MANIFEST_PREFIX)) {
        return root;
      }

      const count = Number.parseInt(root.slice(MANIFEST_PREFIX.length), 10);
      if (!Number.isFinite(count) || count <= 0) return null;

      const chunks: string[] = [];
      for (let i = 0; i < count; i += 1) {
        const part = await SecureStore.getItemAsync(`${key}__c${i}`);
        if (part === null) return null;
        chunks.push(part);
      }
      return chunks.join('');
    } catch {
      return null;
    }
  },

  setItem: async (rawKey: string, value: string): Promise<void> => {
    const key = sanitizeKey(rawKey);
    if (Platform.OS === 'web') {
      if (typeof localStorage !== 'undefined') localStorage.setItem(key, value);
      return;
    }

    try {
      // Clean up previous chunks if any
      const prev = await SecureStore.getItemAsync(key);
      const prevCount =
        prev && prev.startsWith(MANIFEST_PREFIX)
          ? Number.parseInt(prev.slice(MANIFEST_PREFIX.length), 10)
          : 0;

      if (value.length <= CHUNK_SIZE) {
        await SecureStore.setItemAsync(key, value);
        for (let i = 0; i < prevCount; i += 1) {
          await SecureStore.deleteItemAsync(`${key}__c${i}`).catch(() => {});
        }
        return;
      }

      const totalChunks = Math.ceil(value.length / CHUNK_SIZE);
      for (let i = 0; i < totalChunks; i += 1) {
        const slice = value.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE);
        await SecureStore.setItemAsync(`${key}__c${i}`, slice);
      }
      await SecureStore.setItemAsync(key, `${MANIFEST_PREFIX}${totalChunks}`);

      // Remove stale trailing chunks if value shrank
      for (let i = totalChunks; i < prevCount; i += 1) {
        await SecureStore.deleteItemAsync(`${key}__c${i}`).catch(() => {});
      }
    } catch {
      // Non-fatal fallback
    }
  },

  removeItem: async (rawKey: string): Promise<void> => {
    const key = sanitizeKey(rawKey);
    if (Platform.OS === 'web') {
      if (typeof localStorage !== 'undefined') localStorage.removeItem(key);
      return;
    }

    try {
      const prev = await SecureStore.getItemAsync(key);
      const prevCount =
        prev && prev.startsWith(MANIFEST_PREFIX)
          ? Number.parseInt(prev.slice(MANIFEST_PREFIX.length), 10)
          : 0;
      await SecureStore.deleteItemAsync(key);
      for (let i = 0; i < prevCount; i += 1) {
        await SecureStore.deleteItemAsync(`${key}__c${i}`).catch(() => {});
      }
    } catch {
      // Non-fatal
    }
  },
};
