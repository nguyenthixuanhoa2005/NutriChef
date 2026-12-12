import { Alert, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';

const STORAGE_KEY = '@nutrichef_meal_reminder_ids';
const CHANNEL_ID = 'meal-reminders';
const MAX_TIMEOUT_MS = 24 * 60 * 60 * 1000;

const inAppTimers = new Map();

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export const normalizeReminderTimeStr = (timeStr) => {
  if (!timeStr) return null;
  const match = /^(\d{1,2}):(\d{2})$/.exec(String(timeStr).trim());
  if (!match) return null;
  const hh = Number(match[1]);
  const mm = Number(match[2]);
  if (!Number.isInteger(hh) || !Number.isInteger(mm) || hh < 0 || hh > 23 || mm < 0 || mm > 59) {
    return null;
  }
  return {
    hh,
    mm,
    formatted: `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`,
  };
};

const loadReminderMap = async () => {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
};

const saveReminderMap = async (map) => {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch { /* silent */ }
};

const clearInAppTimer = (planDateIso) => {
  const existing = inAppTimers.get(planDateIso);
  if (existing) {
    clearTimeout(existing);
    inAppTimers.delete(planDateIso);
  }
};

const scheduleInAppFallbackTimer = (planDateIso, triggerDate, title, body) => {
  clearInAppTimer(planDateIso);
  const delayMs = triggerDate.getTime() - Date.now();
  if (delayMs <= 0 || delayMs > MAX_TIMEOUT_MS) return false;

  const timerId = setTimeout(() => {
    inAppTimers.delete(planDateIso);
    if (Platform.OS === 'web' && typeof window !== 'undefined' && 'Notification' in window) {
      if (window.Notification.permission === 'granted') {
        try {
          new window.Notification(title, { body });
        } catch { /* ignore */ }
      }
    }
    Alert.alert(title, body);
  }, delayMs);

  inAppTimers.set(planDateIso, timerId);
  return true;
};

const ensureNotificationPermission = async () => {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (window.Notification.permission === 'granted') return true;
      if (window.Notification.permission !== 'denied') {
        const perm = await window.Notification.requestPermission();
        return perm === 'granted';
      }
    }
    return false;
  }

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Nhắc nhở nấu ăn',
      importance: Notifications.AndroidImportance.MAX,
      sound: 'default',
      enableVibrate: true,
      vibrationPattern: [0, 250, 250, 250],
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    });
  }

  const { status: existing } = await Notifications.getPermissionsAsync();
  if (existing === 'granted') return true;

  const { status } = await Notifications.requestPermissionsAsync({
    ios: {
      allowAlert: true,
      allowBadge: true,
      allowSound: true,
    },
  });
  return status === 'granted';
};

const scheduleNativeDateNotification = async (title, body, triggerDate) => {
  const content = {
    title,
    body,
    sound: 'default',
    priority: Notifications.AndroidNotificationPriority.HIGH,
  };

  try {
    return await Notifications.scheduleNotificationAsync({
      content,
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: triggerDate,
        channelId: CHANNEL_ID,
        delivery: 'alarmClock',
      },
    });
  } catch {
    return await Notifications.scheduleNotificationAsync({
      content,
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: triggerDate,
        channelId: CHANNEL_ID,
      },
    });
  }
};

/**
 * Schedule or cancel a local device notification for a meal plan date & HH:MM time.
 * Returns { scheduled: boolean, reason?: string, normalizedTime?: string, mode?: string }.
 */
export const scheduleMealPlanReminder = async (planDateIso, timeStr, dishCount = 0) => {
  clearInAppTimer(planDateIso);

  if (Platform.OS !== 'web') {
    const map = await loadReminderMap();
    const prevId = map[planDateIso];
    if (prevId) {
      try {
        await Notifications.cancelScheduledNotificationAsync(prevId);
      } catch { /* ignore */ }
      delete map[planDateIso];
      await saveReminderMap(map);
    }
  }

  if (!timeStr || !String(timeStr).trim()) {
    return { scheduled: false, reason: 'cleared' };
  }

  const parsed = normalizeReminderTimeStr(timeStr);
  if (!parsed) {
    return { scheduled: false, reason: 'invalid_time' };
  }

  const [y, m, d] = String(planDateIso).split('-').map(Number);
  const triggerDate = new Date(y, m - 1, d, parsed.hh, parsed.mm, 0, 0);

  if (Number.isNaN(triggerDate.getTime()) || triggerDate.getTime() <= Date.now()) {
    return { scheduled: false, reason: 'past_time', normalizedTime: parsed.formatted };
  }

  const title = '🍳 Nhắc nhở nấu ăn NutriChef';
  const body = dishCount > 0
    ? `Đã đến giờ chuẩn bị ${dishCount} món trong thực đơn ngày ${d}/${m}.`
    : `Đã đến giờ vào bếp theo lịch ngày ${d}/${m}!`;

  if (Platform.OS === 'web') {
    await ensureNotificationPermission();
    const timerScheduled = scheduleInAppFallbackTimer(planDateIso, triggerDate, title, body);
    return {
      scheduled: timerScheduled,
      mode: 'web_in_app',
      reason: timerScheduled ? undefined : 'web_too_far',
      normalizedTime: parsed.formatted,
    };
  }

  const granted = await ensureNotificationPermission();
  if (!granted) {
    return { scheduled: false, reason: 'permission_denied', normalizedTime: parsed.formatted };
  }

  try {
    const id = await scheduleNativeDateNotification(title, body, triggerDate);
    const map = await loadReminderMap();
    map[planDateIso] = id;
    await saveReminderMap(map);
    return { scheduled: true, notificationId: id, mode: 'native', normalizedTime: parsed.formatted };
  } catch (err) {
    const fallbackScheduled = scheduleInAppFallbackTimer(planDateIso, triggerDate, title, body);
    return {
      scheduled: fallbackScheduled,
      mode: fallbackScheduled ? 'in_app_fallback' : 'error',
      reason: fallbackScheduled ? undefined : 'schedule_error',
      error: err?.message,
      normalizedTime: parsed.formatted,
    };
  }
};

/**
 * Syncs future reminders from server week plans to local device notifications.
 */
export const syncWeekReminders = async (plansByDate) => {
  if (!plansByDate || typeof plansByDate !== 'object') return;
  const entries = Object.entries(plansByDate);
  for (const [dateIso, plan] of entries) {
    if (!plan?.reminder_time) continue;
    const items = Array.isArray(plan.items) ? plan.items : [];
    const uncookedCount = items.filter((it) => !it.is_cooked).length;
    const countToNotify = items.length > 0 && uncookedCount === 0 ? 0 : (uncookedCount || items.length);
    await scheduleMealPlanReminder(dateIso, plan.reminder_time, countToNotify);
  }
};

/**
 * Fires a quick test notification (2 seconds delay on native, immediate on web)
 * so the user can verify sound and notification banner.
 */
export const sendTestMealReminder = async () => {
  const title = '🍳 Kiểm tra nhắc nhở NutriChef';
  const body = 'Chuông và thông báo lịch nấu ăn đang hoạt động bình thường!';

  if (Platform.OS === 'web') {
    await ensureNotificationPermission();
    if (typeof window !== 'undefined' && 'Notification' in window && window.Notification.permission === 'granted') {
      try {
        new window.Notification(title, { body });
      } catch { /* ignore */ }
    }
    Alert.alert(title, body);
    return { ok: true };
  }

  const granted = await ensureNotificationPermission();
  if (!granted) {
    return { ok: false, reason: 'permission_denied' };
  }

  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: 'default',
        priority: Notifications.AndroidNotificationPriority.HIGH,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: 2,
        channelId: CHANNEL_ID,
      },
    });
    return { ok: true };
  } catch (err) {
    return { ok: false, reason: 'schedule_error', error: err?.message };
  }
};
