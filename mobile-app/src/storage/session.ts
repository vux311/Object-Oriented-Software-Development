import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import type { UserSummary } from '../types/api';

const KEY = 'swiftletcare.session';

export interface Session {
  accessToken: string;
  user: UserSummary;
}

// SecureStore (Keychain / Keystore) không có trên web. Bản web chỉ để xem thử khi
// phát triển nên dùng sessionStorage: token mất khi đóng tab.
const store =
  Platform.OS === 'web'
    ? {
        get: async () => globalThis.sessionStorage?.getItem(KEY) ?? null,
        set: async (value: string) => globalThis.sessionStorage?.setItem(KEY, value),
        remove: async () => globalThis.sessionStorage?.removeItem(KEY),
      }
    : {
        get: () => SecureStore.getItemAsync(KEY),
        set: (value: string) => SecureStore.setItemAsync(KEY, value),
        remove: () => SecureStore.deleteItemAsync(KEY),
      };

export async function loadSession(): Promise<Session | null> {
  try {
    const raw = await store.get();
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch (error) {
    console.error('[session] Không đọc được phiên đã lưu:', error);
    return null;
  }
}

export async function saveSession(session: Session): Promise<void> {
  try {
    await store.set(JSON.stringify(session));
  } catch (error) {
    // Vẫn dùng được phiên trong bộ nhớ, chỉ là lần sau phải đăng nhập lại.
    console.error('[session] Không lưu được phiên:', error);
  }
}

export async function clearSession(): Promise<void> {
  try {
    await store.remove();
  } catch (error) {
    console.error('[session] Không xoá được phiên:', error);
  }
}
