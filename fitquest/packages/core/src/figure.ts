import type { Exercise, MuscleGroup, Pose } from './types.js';

/**
 * Forward-kinematics figure engine.
 * Poses are joint ANGLES, so every frame is anatomically consistent and we can
 * interpolate between keyframes for smooth animation. Output is a flat list of
 * vector primitives — the React component renders them as SVG elements, and the
 * same function can emit a static SVG string (docs, store screenshots, OG cards).
 */

export const SEG = {
  torso: 46,
  upperArm: 26,
  forearm: 24,
  thigh: 32,
  shin: 32,
  foot: 12,
  headR: 9.5,
  neck: 13,
};

export const GROUND_Y = 176;

export type Shape =
  | { kind: 'line'; x1: number; y1: number; x2: number; y2: number; w: number; color: string; opacity?: number }
  | { kind: 'circle'; cx: number; cy: number; r: number; fill: string; opacity?: number; stroke?: string; w?: number }
  | { kind: 'rect'; x: number; y: number; w: number; h: number; rx: number; fill: string; opacity?: number }
  | { kind: 'path'; d: string; fill?: string; stroke?: string; w?: number; opacity?: number };

export interface Skeleton {
  hip: [number, number];
  neck: [number, number];
  head: [number, number];
  elbow: [[number, number], [number, number]];
  hand: [[number, number], [number, number]];
  knee: [[number, number], [number, number]];
  ankle: [[number, number], [number, number]];
  toe: [[number, number], [number, number]];
}

const rad = (d: number) => (d * Math.PI) / 180;
const down = (p: [number, number], angle: number, len: number): [number, number] => [
  p[0] + Math.sin(rad(angle)) * len,
  p[1] + Math.cos(rad(angle)) * len,
];
const up = (p: [number, number], angle: number, len: number): [number, number] => [
  p[0] + Math.sin(rad(angle)) * len,
  p[1] - Math.cos(rad(angle)) * len,
];

export function skeleton(pose: Pose): Skeleton {
  const hip = pose.hip;
  const neck = up(hip, pose.torso, SEG.torso);
  const head = up(neck, pose.torso + (pose.headTilt ?? 0), SEG.neck);
  const elbow = pose.arm.map((a) => down(neck, a[0], SEG.upperArm)) as Skeleton['elbow'];
  const hand = pose.arm.map((a, i) => down(elbow[i], a[1], SEG.forearm)) as Skeleton['hand'];
  const knee = pose.leg.map((l) => down(hip, l[0], SEG.thigh)) as Skeleton['knee'];
  const ankle = pose.leg.map((l, i) => down(knee[i], l[1], SEG.shin)) as Skeleton['ankle'];
  const toe = ankle.map((a) => [a[0] + SEG.foot, a[1] + 2] as [number, number]) as Skeleton['toe'];
  return { hip, neck, head, elbow, hand, knee, ankle, toe };
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function lerpPose(a: Pose, b: Pose, t: number): Pose {
  return {
    hip: [lerp(a.hip[0], b.hip[0], t), lerp(a.hip[1], b.hip[1], t)],
    torso: lerp(a.torso, b.torso, t),
    headTilt: lerp(a.headTilt ?? 0, b.headTilt ?? 0, t),
    arm: [
      [lerp(a.arm[0][0], b.arm[0][0], t), lerp(a.arm[0][1], b.arm[0][1], t)],
      [lerp(a.arm[1][0], b.arm[1][0], t), lerp(a.arm[1][1], b.arm[1][1], t)],
    ],
    leg: [
      [lerp(a.leg[0][0], b.leg[0][0], t), lerp(a.leg[0][1], b.leg[0][1], t)],
      [lerp(a.leg[1][0], b.leg[1][0], t), lerp(a.leg[1][1], b.leg[1][1], t)],
    ],
  };
}

/** Smooth ping-pong phase: 0 → 1 → 0 with ease-in-out. */
export function poseAt(frames: [Pose, Pose], phase: number): Pose {
  const t = (1 - Math.cos(phase * Math.PI * 2)) / 2;
  return lerpPose(frames[0], frames[1], t);
}

export const PALETTE = {
  body: '#E8EDF7',
  bodyFar: '#7C89A8',
  torso: '#CBD5F5',
  accent: '#A3E635',
  accent2: '#22D3EE',
  equip: '#94A3B8',
  equipDark: '#475569',
  ground: '#1E2740',
  glow: '#A3E635',
};

const LEG_MUSCLES: MuscleGroup[] = ['quads', 'glutes', 'hamstrings', 'calves'];
const ARM_MUSCLES: MuscleGroup[] = ['chest', 'back', 'shoulders', 'biceps', 'triceps'];

export interface FigureOptions {
  accent?: string;
  showGround?: boolean;
  highlight?: boolean;
  scale?: number;
}

export function figureShapes(ex: Exercise, phase: number, opts: FigureOptions = {}): Shape[] {
  const accent = opts.accent ?? PALETTE.accent;
  const s = skeleton(poseAt(ex.frames, phase));
  const out: Shape[] = [];
  const props = ex.props ?? [];

  const highlightLegs = opts.highlight !== false && ex.primary.some((m) => LEG_MUSCLES.includes(m));
  const highlightArms = opts.highlight !== false && ex.primary.some((m) => ARM_MUSCLES.includes(m));
  const highlightCore = opts.highlight !== false && ex.primary.includes('core');

  // ---------- environment ----------
  if (opts.showGround !== false) {
    out.push({ kind: 'rect', x: 8, y: GROUND_Y, w: 184, h: 3, rx: 1.5, fill: PALETTE.ground });
    const cx = (s.ankle[0][0] + s.ankle[1][0]) / 2;
    out.push({ kind: 'circle', cx, cy: GROUND_Y + 3, r: 26, fill: '#000', opacity: 0.22 });
  }
  if (props.includes('mat'))
    out.push({ kind: 'rect', x: 22, y: GROUND_Y - 5, w: 156, h: 7, rx: 3.5, fill: '#3B4B72', opacity: 0.85 });
  if (props.includes('wall'))
    out.push({ kind: 'rect', x: 62, y: 30, w: 8, h: GROUND_Y - 30, rx: 3, fill: '#334063', opacity: 0.9 });
  if (props.includes('bench')) {
    const by = Math.max(s.hip[1] + 8, GROUND_Y - 40);
    out.push({ kind: 'rect', x: 52, y: by, w: 104, h: 9, rx: 4, fill: '#3B4B72' });
    out.push({ kind: 'rect', x: 62, y: by + 9, w: 7, h: GROUND_Y - by - 9, rx: 2, fill: PALETTE.equipDark });
    out.push({ kind: 'rect', x: 140, y: by + 9, w: 7, h: GROUND_Y - by - 9, rx: 2, fill: PALETTE.equipDark });
  }
  if (props.includes('step'))
    out.push({ kind: 'rect', x: 78, y: GROUND_Y - 12, w: 52, h: 12, rx: 3, fill: '#3B4B72' });
  if (props.includes('pullup_bar')) {
    const barY = Math.min(s.hand[0][1], s.hand[1][1]) - 4;
    out.push({ kind: 'rect', x: 46, y: barY - 5, w: 108, h: 6, rx: 3, fill: PALETTE.equip });
    out.push({ kind: 'rect', x: 48, y: barY - 5, w: 5, h: -(barY - 24), rx: 2, fill: PALETTE.equipDark });
    out.push({ kind: 'rect', x: 147, y: barY - 5, w: 5, h: -(barY - 24), rx: 2, fill: PALETTE.equipDark });
  }

  const limb = (
    a: [number, number],
    b: [number, number],
    w: number,
    color: string,
    opacity?: number,
  ) => out.push({ kind: 'line', x1: a[0], y1: a[1], x2: b[0], y2: b[1], w, color, opacity });

  // ---------- far side limbs (depth) ----------
  limb(s.hip, s.knee[1], 11, PALETTE.bodyFar);
  limb(s.knee[1], s.ankle[1], 9, PALETTE.bodyFar);
  limb(s.ankle[1], s.toe[1], 6, PALETTE.bodyFar);
  limb(s.neck, s.elbow[1], 9, PALETTE.bodyFar);
  limb(s.elbow[1], s.hand[1], 7.5, PALETTE.bodyFar);

  // ---------- torso ----------
  limb(s.hip, s.neck, 19, PALETTE.torso);
  // hip block
  out.push({ kind: 'circle', cx: s.hip[0], cy: s.hip[1], r: 9.5, fill: PALETTE.torso });

  // ---------- near side limbs ----------
  const legColor = highlightLegs ? accent : PALETTE.body;
  const armColor = highlightArms ? accent : PALETTE.body;
  limb(s.hip, s.knee[0], 12, legColor);
  limb(s.knee[0], s.ankle[0], 10, legColor);
  limb(s.ankle[0], s.toe[0], 6.5, PALETTE.body);
  limb(s.neck, s.elbow[0], 10, armColor);
  limb(s.elbow[0], s.hand[0], 8.5, armColor);
  out.push({ kind: 'circle', cx: s.hand[0][0], cy: s.hand[0][1], r: 4.6, fill: PALETTE.body });
  out.push({ kind: 'circle', cx: s.hand[1][0], cy: s.hand[1][1], r: 4.2, fill: PALETTE.bodyFar });

  // ---------- core highlight ----------
  if (highlightCore) {
    const mx = (s.hip[0] + s.neck[0]) / 2;
    const my = (s.hip[1] + s.neck[1]) / 2;
    out.push({ kind: 'circle', cx: mx, cy: my, r: 11, fill: accent, opacity: 0.5 });
  }

  // ---------- head ----------
  out.push({ kind: 'circle', cx: s.head[0], cy: s.head[1], r: SEG.headR, fill: PALETTE.body });
  // small face direction marker
  const face = up(s.head, (ex.frames[0].torso ?? 0) + 90, 4);
  out.push({ kind: 'circle', cx: face[0], cy: face[1], r: 2.1, fill: '#0B1020', opacity: 0.55 });

  // ---------- equipment in hands ----------
  const h0 = s.hand[0];
  const h1 = s.hand[1];
  if (props.includes('dumbbells')) {
    for (const h of [h1, h0]) {
      out.push({ kind: 'rect', x: h[0] - 9, y: h[1] - 4, w: 18, h: 8, rx: 3, fill: PALETTE.equip });
      out.push({ kind: 'rect', x: h[0] - 11, y: h[1] - 6, w: 5, h: 12, rx: 2, fill: PALETTE.equipDark });
      out.push({ kind: 'rect', x: h[0] + 6, y: h[1] - 6, w: 5, h: 12, rx: 2, fill: PALETTE.equipDark });
    }
  }
  if (props.includes('kettlebell')) {
    const cx = (h0[0] + h1[0]) / 2;
    const cy = (h0[1] + h1[1]) / 2 + 6;
    out.push({ kind: 'circle', cx, cy, r: 9, fill: PALETTE.equipDark });
    out.push({ kind: 'path', d: `M ${cx - 6} ${cy - 7} Q ${cx} ${cy - 17} ${cx + 6} ${cy - 7}`, stroke: PALETTE.equip, w: 3.5, fill: 'none' });
  }
  if (props.includes('barbell')) {
    // across the shoulders for squats, in the hands otherwise
    const isSquat = ex.id.includes('squat');
    const cx = isSquat ? s.neck[0] : (h0[0] + h1[0]) / 2;
    const cy = isSquat ? s.neck[1] - 2 : (h0[1] + h1[1]) / 2;
    out.push({ kind: 'line', x1: cx - 40, y1: cy, x2: cx + 40, y2: cy, w: 4, color: PALETTE.equip });
    for (const dx of [-40, 40]) {
      out.push({ kind: 'rect', x: cx + dx - 5, y: cy - 13, w: 10, h: 26, rx: 3, fill: PALETTE.equipDark });
    }
  }
  if (props.includes('band')) {
    out.push({
      kind: 'path',
      d: `M ${h1[0]} ${h1[1]} Q ${(h0[0] + h1[0]) / 2} ${(h0[1] + h1[1]) / 2 + 6} ${h0[0]} ${h0[1]}`,
      stroke: accent,
      w: 3,
      fill: 'none',
      opacity: 0.9,
    });
  }
  if (props.includes('rope')) {
    const midX = (h0[0] + h1[0]) / 2;
    const bottom = GROUND_Y - 2 + Math.sin(phase * Math.PI * 2) * 10;
    out.push({
      kind: 'path',
      d: `M ${h1[0]} ${h1[1]} Q ${midX} ${bottom + 26} ${h0[0]} ${h0[1]}`,
      stroke: PALETTE.accent2,
      w: 2.4,
      fill: 'none',
      opacity: 0.85,
    });
  }

  return out;
}

/** Static SVG markup — used for docs, Play Store screenshots and share cards. */
export function renderStaticSvg(ex: Exercise, phase = 0.25, size = 200, opts: FigureOptions = {}): string {
  const shapes = figureShapes(ex, phase, opts)
    .map((s) => {
      const o = s.opacity != null ? ` opacity="${s.opacity}"` : '';
      switch (s.kind) {
        case 'line':
          return `<line x1="${f(s.x1)}" y1="${f(s.y1)}" x2="${f(s.x2)}" y2="${f(s.y2)}" stroke="${s.color}" stroke-width="${s.w}" stroke-linecap="round"${o}/>`;
        case 'circle':
          return `<circle cx="${f(s.cx)}" cy="${f(s.cy)}" r="${f(s.r)}" fill="${s.fill}"${s.stroke ? ` stroke="${s.stroke}" stroke-width="${s.w ?? 1}"` : ''}${o}/>`;
        case 'rect':
          return `<rect x="${f(s.x)}" y="${f(s.y)}" width="${f(s.w)}" height="${f(Math.abs(s.h))}" rx="${s.rx}" fill="${s.fill}"${o}/>`;
        case 'path':
          return `<path d="${s.d}" fill="${s.fill ?? 'none'}"${s.stroke ? ` stroke="${s.stroke}" stroke-width="${s.w ?? 2}" stroke-linecap="round"` : ''}${o}/>`;
      }
    })
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="${size}" height="${size}"><rect width="200" height="200" rx="18" fill="#111A2E"/>${shapes}</svg>`;
}

const f = (n: number) => Math.round(n * 10) / 10;
