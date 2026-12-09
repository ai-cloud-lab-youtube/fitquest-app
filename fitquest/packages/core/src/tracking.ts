import { caloriesFor, strideLengthM } from './anthro.js';
import type { ActivityTrack, GeoPoint } from './types.js';

const R = 6371000; // earth radius, metres

/** Haversine distance in metres. */
export function haversine(a: GeoPoint, b: GeoPoint): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function trackDistanceM(points: GeoPoint[]): number {
  let d = 0;
  for (let i = 1; i < points.length; i++) {
    // ignore jitter worse than 25 m accuracy to avoid inflating distance
    const a = points[i - 1];
    const b = points[i];
    if ((a.accuracy ?? 0) > 30 || (b.accuracy ?? 0) > 30) continue;
    const seg = haversine(a, b);
    const dt = Math.max(0.001, (b.t - a.t) / 1000);
    // reject impossible speeds (> 12 m/s ≈ 43 km/h for walk/run)
    if (seg / dt > 12) continue;
    d += seg;
  }
  return d;
}

export function elevationGainM(points: GeoPoint[]): number {
  let gain = 0;
  for (let i = 1; i < points.length; i++) {
    const d = (points[i].altitude ?? 0) - (points[i - 1].altitude ?? 0);
    if (d > 1.5) gain += d; // 1.5 m hysteresis kills GPS altitude noise
  }
  return Math.round(gain);
}

export function paceSecPerKm(distanceM: number, durationSec: number): number {
  if (distanceM < 20) return 0;
  return Math.round(durationSec / (distanceM / 1000));
}

export function formatPace(secPerKm: number): string {
  if (!secPerKm || !isFinite(secPerKm)) return '--:--';
  const m = Math.floor(secPerKm / 60);
  const s = Math.round(secPerKm % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function formatDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}` : `${m}:${String(r).padStart(2, '0')}`;
}

export function kmSplits(points: GeoPoint[]): { km: number; sec: number }[] {
  const out: { km: number; sec: number }[] = [];
  if (points.length < 2) return out;
  let acc = 0;
  let lastT = points[0].t;
  let km = 1;
  for (let i = 1; i < points.length; i++) {
    acc += haversine(points[i - 1], points[i]);
    while (acc >= km * 1000) {
      const t = points[i].t;
      out.push({ km, sec: Math.round((t - lastT) / 1000) });
      lastT = t;
      km++;
    }
  }
  return out;
}

/** MET for a given pace — used instead of a fixed number so calories track effort. */
export function metForPace(type: ActivityTrack['type'], secPerKm: number): number {
  if (type === 'walk') {
    if (!secPerKm) return 3.5;
    const kmh = 3600 / secPerKm;
    if (kmh < 3.2) return 2.8;
    if (kmh < 4.5) return 3.5;
    if (kmh < 5.6) return 4.3;
    if (kmh < 6.4) return 5.0;
    return 6.3;
  }
  if (type === 'cycle') return 7.5;
  if (!secPerKm) return 8;
  const kmh = 3600 / secPerKm;
  if (kmh < 8) return 8.3;
  if (kmh < 9.7) return 9.8;
  if (kmh < 11.3) return 11;
  if (kmh < 12.9) return 11.8;
  if (kmh < 14.5) return 12.8;
  return 14.5;
}

export function summarizeTrack(
  type: ActivityTrack['type'],
  points: GeoPoint[],
  startedAt: string,
  durationSec: number,
  weightKg: number,
  heightCm: number,
  sensorSteps?: number,
): Omit<ActivityTrack, 'id' | 'userId'> {
  const distM = trackDistanceM(points);
  const pace = paceSecPerKm(distM, durationSec);
  const met = metForPace(type, pace);
  const steps = sensorSteps && sensorSteps > 0 ? sensorSteps : Math.round(distM / strideLengthM(heightCm, type === 'run'));
  const splits = kmSplits(points);
  return {
    type,
    startedAt,
    endedAt: new Date().toISOString(),
    durationSec,
    distanceKm: Math.round((distM / 1000) * 1000) / 1000,
    calories: caloriesFor(met, weightKg, durationSec),
    steps,
    avgPaceSecPerKm: pace,
    bestPaceSecPerKm: splits.length ? Math.min(...splits.map((s) => s.sec)) : undefined,
    elevationGainM: elevationGainM(points),
    points,
    splits,
  };
}

/**
 * Accelerometer step detector (works in a WebView with no native pedometer).
 * Band-pass-ish: gravity removal + adaptive threshold + 250 ms refractory period.
 */
export class StepDetector {
  private gravity = 9.81;
  private lastPeak = 0;
  private rising = false;
  private threshold = 1.6;
  private recent: number[] = [];
  steps = 0;

  push(ax: number, ay: number, az: number, t = Date.now()): boolean {
    const mag = Math.sqrt(ax * ax + ay * ay + az * az);
    // low-pass gravity estimate
    this.gravity = this.gravity * 0.9 + mag * 0.1;
    const linear = mag - this.gravity;
    this.recent.push(linear);
    if (this.recent.length > 40) this.recent.shift();
    const mean = this.recent.reduce((a, b) => a + b, 0) / this.recent.length;
    const sd = Math.sqrt(this.recent.reduce((a, b) => a + (b - mean) ** 2, 0) / this.recent.length) || 1;
    this.threshold = Math.max(1.0, mean + sd * 0.9);

    if (!this.rising && linear > this.threshold) {
      this.rising = true;
      if (t - this.lastPeak > 250) {
        this.lastPeak = t;
        this.steps++;
        return true;
      }
    } else if (linear < this.threshold * 0.55) {
      this.rising = false;
    }
    return false;
  }

  reset() {
    this.steps = 0;
    this.recent = [];
    this.rising = false;
  }
}

/** Downsample a GPS trace for storage / rendering (Ramer–Douglas–Peucker on lat/lng). */
export function simplifyTrace(points: GeoPoint[], toleranceM = 4): GeoPoint[] {
  if (points.length < 3) return points;
  const keep = new Array(points.length).fill(false);
  keep[0] = keep[points.length - 1] = true;
  const stack: [number, number][] = [[0, points.length - 1]];
  while (stack.length) {
    const [first, last] = stack.pop()!;
    let maxD = 0;
    let index = -1;
    for (let i = first + 1; i < last; i++) {
      const d = perpendicularDistanceM(points[i], points[first], points[last]);
      if (d > maxD) {
        maxD = d;
        index = i;
      }
    }
    if (maxD > toleranceM && index > 0) {
      keep[index] = true;
      stack.push([first, index], [index, last]);
    }
  }
  return points.filter((_, i) => keep[i]);
}

function perpendicularDistanceM(p: GeoPoint, a: GeoPoint, b: GeoPoint): number {
  const latScale = 111320;
  const lngScale = 111320 * Math.cos((a.lat * Math.PI) / 180);
  const px = p.lng * lngScale, py = p.lat * latScale;
  const ax = a.lng * lngScale, ay = a.lat * latScale;
  const bx = b.lng * lngScale, by = b.lat * latScale;
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy;
  if (!len2) return Math.hypot(px - ax, py - ay);
  let t = ((px - ax) * dx + (py - ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}
