import { Platform } from 'react-native';
import Constants from 'expo-constants';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Localization from 'expo-localization';

const TAG = '[RemoteReminders]';

/**
 * Local copy of the Expo Go check (kept here instead of importing from
 * useNotifications to avoid a require cycle).
 */
function isExpoGo(): boolean {
  if (Platform.OS === 'web') return false;
  return (
    Constants.executionEnvironment === 'storeClient' ||
    Constants.appOwnership === 'expo'
  );
}

let cachedModule: typeof import('@/hooks/notificationsNative') | null = null;
let cachedPushToken: string | null = null;
let lastSyncAt = 0;
let lastSyncKey = '';

const SYNC_DEBOUNCE_MS = 30_000;
const REQUEST_TIMEOUT_MS = 10_000;
// Persisted so reminders can still be unregistered after an app restart.
const PUSH_TOKEN_KEY = 'remote_reminder_push_token';

function getFunctionsUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_RORK_FUNCTIONS_URL;
  return fromEnv && fromEnv.length > 0
    ? fromEnv
    : 'https://islamic-dhikr-backend.rork.app';
}

function getModule(): typeof import('@/hooks/notificationsNative') | null {
  if (cachedModule !== null) return cachedModule;
  if (isExpoGo()) return null;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  cachedModule = require('@/hooks/notificationsNative') as typeof import('@/hooks/notificationsNative');
  return cachedModule;
}

function getProjectId(): string | undefined {
  return Constants.expoConfig?.extra?.eas?.projectId;
}

function clampTimePart(
  time: string,
  index: number,
  fallback: number,
  max = 23,
): number {
  const value = parseInt(time.split(':')[index] ?? '', 10);
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(0, value));
}

/** fetch with a hard timeout so a dead network never hangs the app. */
async function fetchWithTimeout(url: string, init: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export interface RemoteReminderSyncInput {
  notificationsEnabled: boolean;
  morningReminderEnabled: boolean;
  morningReminderTime: string;
  eveningReminderEnabled: boolean;
  eveningReminderTime: string;
}

/** Removes this device from the reminder server; retried on next launch if it fails. */
async function unregisterDevice(): Promise<void> {
  try {
    const token = cachedPushToken ?? (await AsyncStorage.getItem(PUSH_TOKEN_KEY));
    cachedPushToken = null;
    if (!token) return;
    const response = await fetchWithTimeout(`${getFunctionsUrl()}/reminders/unregister`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pushToken: token }),
    });
    if (response.ok) await AsyncStorage.removeItem(PUSH_TOKEN_KEY);
  } catch (e) {
    console.log(TAG, 'Unregister failed:', e);
  }
}

/**
 * Registers / updates this device's remote reminder schedule on the backend
 * (or unregisters when notifications are disabled). Returns true when the
 * server has the schedule, meaning the app can rely on pushes and skip the
 * local scheduled notifications. Returns false when remote delivery is not
 * available (web, Expo Go, no push token, network failure) — the caller then
 * falls back to local scheduling.
 */
export async function syncRemoteReminders(
  input: RemoteReminderSyncInput,
  t: (key: string) => string,
): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  if (isExpoGo()) return false;

  // When notifications are off, tell the server to forget this device.
  if (!input.notificationsEnabled) {
    void unregisterDevice();
    return false;
  }

  // Avoid hammering the server on rapid settings toggles.
  const now = Date.now();
  const syncKey = JSON.stringify([
    input.notificationsEnabled,
    input.morningReminderEnabled,
    input.morningReminderTime,
    input.eveningReminderEnabled,
    input.eveningReminderTime,
  ]);
  if (
    syncKey === lastSyncKey &&
    now - lastSyncAt < SYNC_DEBOUNCE_MS &&
    cachedPushToken
  ) {
    return true;
  }

  try {
    const mod = getModule();
    if (!mod) return false;
    const { Notifications } = mod;

    if (!cachedPushToken) {
      const projectId = getProjectId();
      if (!projectId) {
        console.log(TAG, 'No projectId — falling back to local reminders');
        return false;
      }
      const tokenResponse = await Notifications.getExpoPushTokenAsync({ projectId });
      cachedPushToken = tokenResponse.data;
    }

    if (!cachedPushToken) {
      console.log(TAG, 'No push token — falling back to local reminders');
      return false;
    }

    // Minutes east of UTC (e.g. Amman UTC+3 → 180).
    const tzOffsetMinutes = -new Date().getTimezoneOffset();
    const timezone = Localization.getCalendars()[0]?.timeZone ?? '';

    const response = await fetchWithTimeout(`${getFunctionsUrl()}/reminders/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        pushToken: cachedPushToken,
        tzOffsetMinutes,
        timezone,
        morning: {
          enabled: input.morningReminderEnabled,
          hour: clampTimePart(input.morningReminderTime, 0, 6),
          minute: clampTimePart(input.morningReminderTime, 1, 0, 59),
          title: t('morningAdhkar'),
          body: t('morningReminderBody'),
        },
        evening: {
          enabled: input.eveningReminderEnabled,
          hour: clampTimePart(input.eveningReminderTime, 0, 18, 23),
          minute: clampTimePart(input.eveningReminderTime, 1, 0, 59),
          title: t('eveningAdhkar'),
          body: t('eveningReminderBody'),
        },
      }),
    });

    if (!response.ok) {
      console.log(TAG, `Registration failed with HTTP ${response.status} — local fallback`);
      return false;
    }

    lastSyncAt = now;
    lastSyncKey = syncKey;
    await AsyncStorage.setItem(PUSH_TOKEN_KEY, cachedPushToken).catch(() => undefined);
    console.log(TAG, 'Reminder schedule registered with backend');
    return true;
  } catch (e) {
    console.log(TAG, 'Registration error — local fallback:', e);
    return false;
  }
}

/** Sends a test push via the backend (arrives within ~10 seconds). */
export async function sendRemoteTestPush(): Promise<boolean> {
  if (!cachedPushToken) return false;
  try {
    const response = await fetchWithTimeout(`${getFunctionsUrl()}/reminders/test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pushToken: cachedPushToken, delaySeconds: 10 }),
    });
    return response.ok;
  } catch (e) {
    console.log(TAG, 'Test push failed:', e);
    return false;
  }
}
