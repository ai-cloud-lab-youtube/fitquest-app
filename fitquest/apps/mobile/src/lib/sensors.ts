import { Capacitor } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';
import { StepDetector, type GeoPoint } from '@fitquest/core';

const native = Capacitor.isNativePlatform();

export type TrackerState = {
  running: boolean;
  paused: boolean;
  points: GeoPoint[];
  steps: number;
  durationSec: number;
  distanceM: number;
  gpsAccuracy: number | null;
  usingGps: boolean;
  error: string | null;
};

type Sub = (s: TrackerState) => void;

/**
 * GPS + pedometer tracker.
 * Native: @capacitor/geolocation (foreground-service capable) + accelerometer steps.
 * Web: navigator.geolocation + DeviceMotion. Both feed the same state machine.
 */
class Tracker {
  state: TrackerState = {
    running: false,
    paused: false,
    points: [],
    steps: 0,
    durationSec: 0,
    distanceM: 0,
    gpsAccuracy: null,
    usingGps: false,
    error: null,
  };
  private subs = new Set<Sub>();
  private watchId: string | number | null = null;
  private timer: number | null = null;
  private detector = new StepDetector();
  private motionHandler: ((e: DeviceMotionEvent) => void) | null = null;
  private wakeLock: any = null;
  private lastFix: GeoPoint | null = null;

  subscribe(fn: Sub) {
    this.subs.add(fn);
    fn(this.state);
    return () => this.subs.delete(fn);
  }
  private emit() {
    this.subs.forEach((f) => f({ ...this.state }));
  }
  private patch(p: Partial<TrackerState>) {
    this.state = { ...this.state, ...p };
    this.emit();
  }

  async start(): Promise<boolean> {
    this.detector.reset();
    this.lastFix = null;
    this.patch({
      running: true,
      paused: false,
      points: [],
      steps: 0,
      durationSec: 0,
      distanceM: 0,
      error: null,
      usingGps: false,
    });

    // --- GPS ---
    try {
      if (native) {
        const perm = await Geolocation.checkPermissions();
        if (perm.location !== 'granted') {
          const req = await Geolocation.requestPermissions();
          if (req.location !== 'granted') throw new Error('Location permission denied');
        }
        this.watchId = await Geolocation.watchPosition(
          { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
          (pos, err) => {
            if (err) {
              this.patch({ error: 'Weak GPS signal — keep moving outdoors' });
              return;
            }
            if (pos) this.ingest(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy, pos.coords.altitude ?? undefined);
          },
        );
      } else if ('geolocation' in navigator) {
        this.watchId = navigator.geolocation.watchPosition(
          (pos) => this.ingest(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy, pos.coords.altitude ?? undefined),
          (err) => this.patch({ error: err.code === 1 ? 'Location blocked — using step estimate instead' : 'Searching for GPS…' }),
          { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 },
        );
      } else {
        this.patch({ error: 'No GPS on this device — using step estimate' });
      }
    } catch (e: any) {
      this.patch({ error: e?.message ?? 'GPS unavailable — using step estimate' });
    }

    // --- steps via accelerometer ---
    try {
      const DM = (window as any).DeviceMotionEvent;
      if (DM) {
        if (typeof DM.requestPermission === 'function') await DM.requestPermission();
        this.motionHandler = (e: DeviceMotionEvent) => {
          const a = e.accelerationIncludingGravity;
          if (!a || this.state.paused) return;
          if (this.detector.push(a.x ?? 0, a.y ?? 0, a.z ?? 0)) {
            this.patch({ steps: this.detector.steps });
          }
        };
        window.addEventListener('devicemotion', this.motionHandler);
      }
    } catch {
      /* accelerometer optional */
    }

    // --- clock ---
    this.timer = window.setInterval(() => {
      if (!this.state.paused) this.patch({ durationSec: this.state.durationSec + 1 });
    }, 1000);

    await this.requestWakeLock();
    return true;
  }

  private ingest(lat: number, lng: number, accuracy?: number, altitude?: number) {
    if (this.state.paused) return;
    const fix: GeoPoint = { lat, lng, t: Date.now(), accuracy, altitude };
    const points = [...this.state.points, fix];
    let distanceM = this.state.distanceM;
    if (this.lastFix) {
      const d = haversineM(this.lastFix, fix);
      const dt = Math.max(0.001, (fix.t - this.lastFix.t) / 1000);
      // reject jitter and teleports
      if ((accuracy ?? 0) <= 30 && d > 1.5 && d / dt < 12) distanceM += d;
    }
    this.lastFix = fix;
    this.patch({ points, distanceM, gpsAccuracy: accuracy ?? null, usingGps: true, error: null });
  }

  pause() {
    this.patch({ paused: true });
  }
  resume() {
    this.lastFix = null;
    this.patch({ paused: false });
  }

  async stop(): Promise<TrackerState> {
    if (this.watchId != null) {
      if (native) await Geolocation.clearWatch({ id: String(this.watchId) }).catch(() => {});
      else navigator.geolocation.clearWatch(this.watchId as number);
      this.watchId = null;
    }
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    if (this.motionHandler) {
      window.removeEventListener('devicemotion', this.motionHandler);
      this.motionHandler = null;
    }
    this.releaseWakeLock();
    const final = { ...this.state, running: false, paused: false };
    this.patch({ running: false, paused: false });
    return final;
  }

  private async requestWakeLock() {
    try {
      if ('wakeLock' in navigator) this.wakeLock = await (navigator as any).wakeLock.request('screen');
    } catch {}
  }
  private releaseWakeLock() {
    try {
      this.wakeLock?.release?.();
    } catch {}
    this.wakeLock = null;
  }
}

function haversineM(a: GeoPoint, b: GeoPoint) {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export const tracker = new Tracker();

/** Standalone pedometer for the home screen (no GPS). */
export class Pedometer {
  private detector = new StepDetector();
  private handler: ((e: DeviceMotionEvent) => void) | null = null;
  private cb: ((steps: number) => void) | null = null;

  async start(cb: (steps: number) => void) {
    this.cb = cb;
    const DM = (window as any).DeviceMotionEvent;
    if (!DM) return false;
    if (typeof DM.requestPermission === 'function') {
      try {
        await DM.requestPermission();
      } catch {
        return false;
      }
    }
    this.handler = (e: DeviceMotionEvent) => {
      const a = e.accelerationIncludingGravity;
      if (!a) return;
      if (this.detector.push(a.x ?? 0, a.y ?? 0, a.z ?? 0)) this.cb?.(this.detector.steps);
    };
    window.addEventListener('devicemotion', this.handler);
    return true;
  }
  stop() {
    if (this.handler) window.removeEventListener('devicemotion', this.handler);
    this.handler = null;
    this.detector.reset();
  }
  get steps() {
    return this.detector.steps;
  }
}
