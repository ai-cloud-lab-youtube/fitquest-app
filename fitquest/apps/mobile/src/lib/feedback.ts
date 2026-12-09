import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { LocalNotifications } from '@capacitor/local-notifications';

const native = Capacitor.isNativePlatform();

export const buzz = {
  light: () => {
    if (native) void Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
    else navigator.vibrate?.(12);
  },
  medium: () => {
    if (native) void Haptics.impact({ style: ImpactStyle.Medium }).catch(() => {});
    else navigator.vibrate?.(25);
  },
  heavy: () => {
    if (native) void Haptics.impact({ style: ImpactStyle.Heavy }).catch(() => {});
    else navigator.vibrate?.([30, 40, 60]);
  },
  success: () => {
    if (native) void Haptics.notification({ type: NotificationType.Success }).catch(() => {});
    else navigator.vibrate?.([15, 60, 25]);
  },
  warn: () => {
    if (native) void Haptics.notification({ type: NotificationType.Warning }).catch(() => {});
    else navigator.vibrate?.([40, 30, 40]);
  },
};

/** Short synth beeps — no audio files shipped. */
let ctx: AudioContext | null = null;
export function beep(freq = 880, ms = 110, gain = 0.06) {
  try {
    ctx = ctx ?? new (window.AudioContext || (window as any).webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = freq;
    g.gain.value = gain;
    o.connect(g).connect(ctx.destination);
    o.start();
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + ms / 1000);
    o.stop(ctx.currentTime + ms / 1000 + 0.02);
  } catch {
    /* audio not available */
  }
}

export const countdownTick = (n: number) => beep(n <= 1 ? 1200 : 760, n <= 1 ? 220 : 90);

export async function ensureNotificationPermission(): Promise<boolean> {
  if (!native) {
    if (!('Notification' in window)) return false;
    if (Notification.permission === 'granted') return true;
    return (await Notification.requestPermission()) === 'granted';
  }
  const p = await LocalNotifications.checkPermissions();
  if (p.display === 'granted') return true;
  const r = await LocalNotifications.requestPermissions();
  return r.display === 'granted';
}

/** Daily nudge at the user's chosen hour. */
export async function scheduleDailyReminder(hour = 18, minute = 30, body = 'Your session is ready. 20 minutes. Let’s go.') {
  if (!(await ensureNotificationPermission())) return false;
  if (!native) return false;
  await LocalNotifications.cancel({ notifications: [{ id: 1001 }] }).catch(() => {});
  await LocalNotifications.schedule({
    notifications: [
      {
        id: 1001,
        title: 'FitQuest',
        body,
        schedule: { on: { hour, minute }, repeats: true, allowWhileIdle: true },
        smallIcon: 'ic_stat_icon_config_sample',
      },
    ],
  });
  return true;
}

export async function notifyNow(title: string, body: string, id = 2000 + Math.floor(Math.random() * 1000)) {
  if (!(await ensureNotificationPermission())) return;
  if (native) {
    await LocalNotifications.schedule({ notifications: [{ id, title, body, smallIcon: 'ic_stat_icon_config_sample' }] });
  } else {
    try {
      new Notification(title, { body });
    } catch {}
  }
}
