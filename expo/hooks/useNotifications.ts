import { useEffect, useCallback, useRef } from 'react';
import { Platform, Linking, Alert } from 'react-native';
import Constants from 'expo-constants';

import i18n from '@/constants/translations';
import { useTasbihStore } from './useTasbihStore';
import { useLanguageStore } from './useLanguageStore';
import { syncRemoteReminders } from '@/utils/remoteReminders';

const NOTIF_TAG = '[Notifications]';
const ACCENT_COLOR = '#D4A853';

const MORNING_REMINDER_ID = 'morning-adhkar-reminder';
const EVENING_REMINDER_ID = 'evening-adhkar-reminder';

let notificationsModule: typeof import('./notificationsNative') | null = null;

function loadNotificationsModule() {
  if (notificationsModule !== null) return notificationsModule;
  if (isExpoGo()) return null;
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  notificationsModule = require('./notificationsNative') as typeof import('./notificationsNative');
  return notificationsModule;
}

/**
 * Detects whether the app is running inside Expo Go.
 * expo-notifications remote push functionality was removed from Expo Go in SDK 53+,
 * which causes a runtime error on Android even for local-only notifications.
 */
export function isExpoGo(): boolean {
  if (Platform.OS === 'web') return false;
  return (
    Constants.executionEnvironment === 'storeClient' ||
    Constants.appOwnership === 'expo'
  );
}

async function ensureAndroidChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  const mod = loadNotificationsModule();
  if (!mod) return;
  try {
    const existing = await mod.Notifications.getNotificationChannelAsync('adhkar-reminders');
    if (!existing) {
      await mod.Notifications.setNotificationChannelAsync('adhkar-reminders', {
        name: 'Adhkar Reminders',
        importance: mod.Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#D4A853',
      });
      console.log(NOTIF_TAG, 'Android notification channel created');
    }
  } catch (e) {
    console.log(NOTIF_TAG, 'Error ensuring channel:', e);
  }
}

async function requestPermissions(): Promise<boolean> {
  if (isExpoGo()) return false;
  const mod = loadNotificationsModule();
  if (!mod) return false;
  try {
    const current = await mod.Notifications.getPermissionsAsync();
    if (current.granted) return true;

    const requested = await mod.Notifications.requestPermissionsAsync({
      ios: {
        allowAlert: true,
        allowBadge: false,
        allowSound: true,
      },
      android: {
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldVibrate: true,
      },
    });

    if (!requested.granted && !requested.canAskAgain) {
      return false;
    }
    return requested.granted;
  } catch (e) {
    console.log(NOTIF_TAG, 'Permission request error:', e);
    return false;
  }
}

function parseTime(timeStr: string): { hour: number; minute: number } {
  const [h, m] = timeStr.split(':').map((p) => parseInt(p, 10));
  return { hour: h ?? 6, minute: m ?? 0 };
}

async function scheduleReminder(
  id: string,
  hour: number,
  minute: number,
  title: string,
  body: string,
): Promise<void> {
  if (isExpoGo()) return;
  const mod = loadNotificationsModule();
  if (!mod) return;
  try {
    await mod.Notifications.cancelScheduledNotificationAsync(id);

    // DAILY trigger repeats correctly on both Android and iOS
    const trigger: import('expo-notifications').NotificationTriggerInput = {
      type: mod.Notifications.SchedulableTriggerInputTypes.DAILY,
      hour,
      minute,
    };

    await mod.Notifications.scheduleNotificationAsync({
      identifier: id,
      content: {
        title,
        body,
        sound: 'default',
        ...(Platform.OS === 'android' && {
          channelId: 'adhkar-reminders',
          priority: mod.Notifications.AndroidNotificationPriority.HIGH,
          color: ACCENT_COLOR,
          autoDismiss: true,
        }),
      },
      trigger,
    });
    console.log(NOTIF_TAG, `Scheduled ${id} for ${hour}:${minute}`);
  } catch (e) {
    console.log(NOTIF_TAG, `Error scheduling ${id}:`, e);
  }
}

export async function sendAdhanNotification(title: string, body: string, tag?: string): Promise<void> {
  if (isExpoGo() || Platform.OS === 'web') return;
  const mod = loadNotificationsModule();
  if (!mod) return;
  try {
    await ensureAndroidChannel();
    await mod.Notifications.scheduleNotificationAsync({
      identifier: tag || `adhan-${Date.now()}`,
      content: {
        title,
        body,
        sound: 'default',
        ...(Platform.OS === 'android' && {
          channelId: 'adhkar-reminders',
          priority: mod.Notifications.AndroidNotificationPriority.HIGH,
          color: ACCENT_COLOR,
          autoDismiss: true,
        }),
      },
      trigger: null,
    });
  } catch (e) {
    console.log(NOTIF_TAG, 'Error sending adhan notification:', e);
  }
}

export async function sendTestNotification(): Promise<void> {
  if (isExpoGo()) return;
  const mod = loadNotificationsModule();
  if (!mod) return;
  try {
    await ensureAndroidChannel();
    await mod.Notifications.cancelScheduledNotificationAsync('test-adhkar-notification');
    await mod.Notifications.scheduleNotificationAsync({
      identifier: 'test-adhkar-notification',
      content: {
        title: i18n.t('morningAdhkar') as string,
        body: i18n.t('morningReminderBody') as string,
        sound: 'default',
        ...(Platform.OS === 'android' && {
          channelId: 'adhkar-reminders',
          priority: mod.Notifications.AndroidNotificationPriority.HIGH,
          color: ACCENT_COLOR,
          autoDismiss: true,
        }),
      },
      trigger: {
        type: mod.Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: 1,
        repeats: false,
      },
    });
    console.log(NOTIF_TAG, 'Test notification scheduled');
  } catch (e) {
    console.log(NOTIF_TAG, 'Error sending test notification:', e);
  }
}

async function cancelReminder(id: string): Promise<void> {
  if (isExpoGo()) return;
  const mod = loadNotificationsModule();
  if (!mod) return;
  try {
    await mod.Notifications.cancelScheduledNotificationAsync(id);
    console.log(NOTIF_TAG, `Cancelled ${id}`);
  } catch (e) {
    console.log(NOTIF_TAG, `Error cancelling ${id}:`, e);
  }
}

export interface NotificationsHook {
  toggleNotifications: (enabled: boolean) => Promise<void>;
  toggleMorningReminder: (enabled: boolean) => void;
  toggleEveningReminder: (enabled: boolean) => void;
  setMorningTime: (time: string) => void;
  setEveningTime: (time: string) => void;
  isExpoGoEnvironment: boolean;
}

export function useNotifications(): NotificationsHook {
  const { settings, updateSettings } = useTasbihStore();
  const { t } = useLanguageStore();
  const isFirstRender = useRef<boolean>(true);

  const refreshAllReminders = useCallback(async () => {
    const {
      notificationsEnabled,
      morningReminderEnabled,
      morningReminderTime,
      eveningReminderEnabled,
      eveningReminderTime,
    } = settings;

    if (!notificationsEnabled) {
      void syncRemoteReminders(
        {
          notificationsEnabled: false,
          morningReminderEnabled,
          morningReminderTime,
          eveningReminderEnabled,
          eveningReminderTime,
        },
        t,
      );
      await cancelReminder(MORNING_REMINDER_ID);
      await cancelReminder(EVENING_REMINDER_ID);
      return;
    }

    // Prefer server-side push reminders (they survive reboots and OEM app
    // killers). When remote registration is unavailable (web, Expo Go,
    // offline, no push token), fall back to local scheduled notifications.
    const remoteRegistered = await syncRemoteReminders(
      {
        notificationsEnabled,
        morningReminderEnabled,
        morningReminderTime,
        eveningReminderEnabled,
        eveningReminderTime,
      },
      t,
    );

    if (remoteRegistered) {
      await cancelReminder(MORNING_REMINDER_ID);
      await cancelReminder(EVENING_REMINDER_ID);
      console.log(NOTIF_TAG, 'Remote push reminders active — local schedules cancelled');
      return;
    }

    if (morningReminderEnabled) {
      const { hour, minute } = parseTime(morningReminderTime);
      await scheduleReminder(
        MORNING_REMINDER_ID,
        hour,
        minute,
        t('morningAdhkar'),
        t('morningReminderBody'),
      );
    } else {
      await cancelReminder(MORNING_REMINDER_ID);
    }

    if (eveningReminderEnabled) {
      const { hour, minute } = parseTime(eveningReminderTime);
      await scheduleReminder(
        EVENING_REMINDER_ID,
        hour,
        minute,
        t('eveningAdhkar'),
        t('eveningReminderBody'),
      );
    } else {
      await cancelReminder(EVENING_REMINDER_ID);
    }
  }, [settings, t]);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    if (isExpoGo()) return;
    void ensureAndroidChannel();
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    if (isExpoGo()) return;
    void (async () => {
      const remoteOk = await syncRemoteReminders(
        {
          notificationsEnabled: settings.notificationsEnabled,
          morningReminderEnabled: settings.morningReminderEnabled,
          morningReminderTime: settings.morningReminderTime,
          eveningReminderEnabled: settings.eveningReminderEnabled,
          eveningReminderTime: settings.eveningReminderTime,
        },
        t,
      );
      if (remoteOk) {
        await cancelReminder(MORNING_REMINDER_ID);
        await cancelReminder(EVENING_REMINDER_ID);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    if (isExpoGo()) return;
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    void refreshAllReminders();
  }, [refreshAllReminders]);

  const toggleNotifications = useCallback(
    async (enabled: boolean) => {
      if (isExpoGo()) {
        Alert.alert(
          t('notificationsExpoGoTitle'),
          t('notificationsExpoGoWarning'),
          [{ text: t('ok'), style: 'default' }],
        );
        return;
      }

      if (!enabled) {
        await cancelReminder(MORNING_REMINDER_ID);
        await cancelReminder(EVENING_REMINDER_ID);
        updateSettings({ notificationsEnabled: false });
        return;
      }

      const granted = await requestPermissions();
      if (!granted) {
        Alert.alert(
          t('notificationsPermissionTitle'),
          t('notificationsPermissionDenied'),
          [
            { text: t('cancel'), style: 'cancel' },
            {
              text: t('openSettings'),
              onPress: () => {
                if (Platform.OS === 'web') {
                  // Linking.openSettings() is native-only; open browser settings page as fallback
                  void Linking.openURL('about:settings');
                } else {
                  void Linking.openSettings();
                }
              },
            },
          ],
        );
        return;
      }

      await ensureAndroidChannel();
      updateSettings({ notificationsEnabled: true });
    },
    [t, updateSettings],
  );

  const toggleMorningReminder = useCallback(
    (enabled: boolean) => {
      updateSettings({ morningReminderEnabled: enabled });
    },
    [updateSettings],
  );

  const toggleEveningReminder = useCallback(
    (enabled: boolean) => {
      updateSettings({ eveningReminderEnabled: enabled });
    },
    [updateSettings],
  );

  const setMorningTime = useCallback(
    (time: string) => {
      updateSettings({ morningReminderTime: time });
    },
    [updateSettings],
  );

  const setEveningTime = useCallback(
    (time: string) => {
      updateSettings({ eveningReminderTime: time });
    },
    [updateSettings],
  );

  return {
    toggleNotifications,
    toggleMorningReminder,
    toggleEveningReminder,
    setMorningTime,
    setEveningTime,
    isExpoGoEnvironment: isExpoGo(),
  };
}
