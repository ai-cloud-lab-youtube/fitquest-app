import { EXERCISES, EXERCISE_BY_ID } from './exercises.js';
import { buildBodyReport, caloriesFor, clamp, hrZones, round } from './anthro.js';
import { buildNutritionPlan } from './nutrition.js';
import type {
  Equipment,
  Exercise,
  Experience,
  Goal,
  InjuryFlag,
  MuscleGroup,
  PrescribedSet,
  Profile,
  Session,
  WeeklyPlan,
  WorkoutItem,
} from './types.js';

const uid = (p: string) => `${p}_${Math.random().toString(36).slice(2, 9)}`;

/* ------------------------------------------------------------------ */
/* Split selection                                                     */
/* ------------------------------------------------------------------ */

export function chooseSplit(days: number, exp: Experience, goal: Goal): { name: string; pattern: DayFocus[] } {
  const endurance = goal === 'endurance';
  if (endurance) {
    const base: DayFocus[] =
      days <= 3
        ? ['cardio_easy', 'full', 'cardio_intervals']
        : days === 4
          ? ['cardio_easy', 'full', 'cardio_intervals', 'cardio_long']
          : days === 5
            ? ['cardio_easy', 'full', 'cardio_intervals', 'cardio_easy', 'cardio_long']
            : ['cardio_easy', 'full', 'cardio_intervals', 'cardio_easy', 'push', 'cardio_long'];
    return { name: 'Endurance Base + Strength Support', pattern: base.slice(0, days) };
  }
  if (days <= 2) return { name: 'Full Body A/B', pattern: ['full', 'full'].slice(0, days) };
  if (days === 3)
    return exp === 'beginner'
      ? { name: 'Full Body 3×', pattern: ['full', 'full', 'full'] }
      : { name: 'Push / Pull / Legs', pattern: ['push', 'pull', 'legs'] };
  if (days === 4) return { name: 'Upper / Lower', pattern: ['upper', 'lower', 'upper', 'lower'] };
  if (days === 5) return { name: 'PPL + Upper / Lower', pattern: ['push', 'pull', 'legs', 'upper', 'lower'] };
  return { name: 'Push / Pull / Legs ×2', pattern: ['push', 'pull', 'legs', 'push', 'pull', 'legs'].slice(0, days) };
}

type DayFocus = 'push' | 'pull' | 'legs' | 'upper' | 'lower' | 'full' | 'cardio_easy' | 'cardio_intervals' | 'cardio_long';

const FOCUS_TITLE: Record<DayFocus, { title: string; focus: string; kind: Session['kind'] }> = {
  push: { title: 'Push Day', focus: 'Chest · Shoulders · Triceps', kind: 'strength' },
  pull: { title: 'Pull Day', focus: 'Back · Biceps · Posture', kind: 'strength' },
  legs: { title: 'Leg Day', focus: 'Quads · Glutes · Hamstrings', kind: 'strength' },
  upper: { title: 'Upper Body', focus: 'Chest · Back · Arms', kind: 'strength' },
  lower: { title: 'Lower Body', focus: 'Legs · Glutes · Core', kind: 'strength' },
  full: { title: 'Full Body', focus: 'Whole-body strength', kind: 'hybrid' },
  cardio_easy: { title: 'Zone 2 Cardio', focus: 'Aerobic base · Fat burning', kind: 'cardio' },
  cardio_intervals: { title: 'Interval Session', focus: 'VO₂ max · Speed', kind: 'cardio' },
  cardio_long: { title: 'Long Steady Session', focus: 'Endurance · Stamina', kind: 'cardio' },
};

const FOCUS_MUSCLES: Record<DayFocus, MuscleGroup[]> = {
  push: ['chest', 'shoulders', 'triceps'],
  pull: ['back', 'biceps'],
  legs: ['quads', 'glutes', 'hamstrings', 'calves'],
  upper: ['chest', 'back', 'shoulders', 'biceps', 'triceps'],
  lower: ['quads', 'glutes', 'hamstrings', 'calves', 'core'],
  full: ['chest', 'back', 'legs' as MuscleGroup, 'quads', 'glutes', 'core'],
  cardio_easy: ['cardio'],
  cardio_intervals: ['cardio'],
  cardio_long: ['cardio'],
};

/* ------------------------------------------------------------------ */
/* Filtering                                                           */
/* ------------------------------------------------------------------ */

export function availableExercises(p: Profile): Exercise[] {
  const eq = new Set<Equipment>(['none', ...p.equipment]);
  const injuries = new Set<InjuryFlag>(p.injuries.filter((i) => i !== 'none'));
  const levelRank: Record<Experience, number> = { beginner: 0, intermediate: 1, advanced: 2 };
  return EXERCISES.filter((e) => {
    if (!e.equipment.some((x) => eq.has(x))) return false;
    if (e.avoidWith?.some((i) => injuries.has(i))) return false;
    if (levelRank[e.level] > levelRank[p.experience] + (p.experience === 'beginner' ? 0 : 0)) return false;
    return true;
  });
}

function pickFor(pool: Exercise[], muscles: MuscleGroup[], count: number, used: Set<string>): Exercise[] {
  const out: Exercise[] = [];
  // 1. one per requested muscle, highest-priority muscle first
  for (const m of muscles) {
    if (out.length >= count) break;
    const cand = pool
      .filter((e) => !used.has(e.id) && (e.primary.includes(m) || e.secondary?.includes(m)))
      .sort((a, b) => b.met - a.met);
    if (cand[0]) {
      out.push(cand[0]);
      used.add(cand[0].id);
    }
  }
  // 2. top up with anything unused that hits the focus
  for (const e of pool) {
    if (out.length >= count) break;
    if (used.has(e.id)) continue;
    if (e.primary.some((m) => muscles.includes(m))) {
      out.push(e);
      used.add(e.id);
    }
  }
  // 3. still short → allow core / full body
  for (const e of pool) {
    if (out.length >= count) break;
    if (used.has(e.id)) continue;
    out.push(e);
    used.add(e.id);
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Set / rep schemes                                                   */
/* ------------------------------------------------------------------ */

export function schemeFor(goal: Goal, exp: Experience, week: number, block: WorkoutItem['block']): PrescribedSet {
  if (block === 'warmup') return { reps: 12, restSec: 20, rpe: 4 };
  if (block === 'cooldown') return { seconds: 40, restSec: 10, rpe: 2 };
  const table: Record<Goal, { reps: number; sets: number; rest: number; rpe: number }> = {
    build_muscle: { reps: 10, sets: 4, rest: 90, rpe: 8 },
    lose_fat: { reps: 14, sets: 3, rest: 50, rpe: 7 },
    get_fit: { reps: 12, sets: 3, rest: 60, rpe: 7 },
    endurance: { reps: 18, sets: 2, rest: 45, rpe: 6 },
    maintain: { reps: 12, sets: 3, rest: 60, rpe: 7 },
  };
  const t = table[goal];
  const expAdj = exp === 'beginner' ? -1 : exp === 'advanced' ? 1 : 0;
  const sets = clamp(t.sets + expAdj, 2, 5);
  // linear wave: weeks 1-3 build, week 4 deload
  const wave = week % 4 === 0 ? -2 : (week % 4) - 1;
  const reps = clamp(t.reps + wave, 5, 25);
  const rpe = week % 4 === 0 ? 5 : clamp(t.rpe + Math.floor((week % 4) / 2), 5, 9);
  const rest = week % 4 === 0 ? t.rest + 20 : t.rest;
  return { reps, restSec: rest, rpe };
}

export function setsFor(scheme: PrescribedSet, goal: Goal, exp: Experience): PrescribedSet[] {
  const n = clamp((exp === 'beginner' ? 3 : exp === 'advanced' ? 4 : 3) + (goal === 'build_muscle' ? 1 : 0), 2, 5);
  return Array.from({ length: n }, (_, i) => ({
    ...scheme,
    // first set is a ramp-up
    rpe: i === 0 ? Math.max(4, scheme.rpe - 1) : scheme.rpe,
  }));
}

/* ------------------------------------------------------------------ */
/* Session builders                                                    */
/* ------------------------------------------------------------------ */

function buildStrengthSession(
  p: Profile,
  focus: DayFocus,
  dayIndex: number,
  week: number,
  pool: Exercise[],
): Session {
  const meta = FOCUS_TITLE[focus];
  const minutes = p.sessionMinutes;
  const mainCount = clamp(Math.round((minutes - 14) / 7), 3, 7);
  const used = new Set<string>();

  const warmupPool = pool.filter((e) => ['arm_circles', 'cat_cow', 'march_in_place', 'jumping_jack', 'band_pull_apart'].includes(e.id));
  const warmups = (warmupPool.length ? warmupPool : pool).slice(0, 2);

  const cooldownPool = EXERCISES.filter((e) => ['child_pose', 'hamstring_stretch', 'chest_opener', 'cat_cow'].includes(e.id));
  const cooldowns = cooldownPool.slice(0, 2 + (p.age >= 45 ? 1 : 0));

  const mainPool = pool.filter(
    (e) => !warmups.includes(e) && !cooldownPool.includes(e) && e.mode === 'reps' && e.primary[0] !== 'cardio',
  );
  const mains = pickFor(mainPool.length ? mainPool : pool, FOCUS_MUSCLES[focus], mainCount, used);

  const items: WorkoutItem[] = [];
  for (const e of warmups) {
    items.push({
      exerciseId: e.id,
      name: e.name,
      block: 'warmup',
      sets: [e.mode === 'time' ? { seconds: 45, restSec: 10, rpe: 3 } : { reps: 12, restSec: 15, rpe: 3 }],
      note: 'Move easy — this is preparation, not work.',
    });
  }
  const scheme = schemeFor(p.goal, p.experience, week, 'main');
  for (const e of mains) {
    const sets = setsFor(scheme, p.goal, p.experience).map((s) => {
      if (e.mode === 'time') return { ...s, reps: undefined, seconds: clamp((s.reps ?? 12) * 3, 20, 60) };
      if (e.unilateral) return { ...s, perSide: true };
      return s;
    });
    items.push({
      exerciseId: e.id,
      name: e.name,
      block: 'main',
      sets,
      note: e.equipment.includes('dumbbells') || e.equipment.includes('barbell')
        ? 'Pick a load where the last 2 reps are hard but clean.'
        : undefined,
    });
  }
  // finisher: metabolic for fat loss / fitness, core otherwise
  const finisherId =
    p.goal === 'lose_fat' || p.goal === 'get_fit'
      ? pool.some((e) => e.id === 'burpee') ? 'burpee' : pool.some((e) => e.id === 'mountain_climber') ? 'mountain_climber' : 'jumping_jack'
      : pool.some((e) => e.id === 'plank') ? 'plank' : 'crunch';
  const fin = EXERCISE_BY_ID[finisherId];
  if (fin && minutes >= 30) {
    items.push({
      exerciseId: fin.id,
      name: fin.name,
      block: 'finisher',
      sets: [
        { seconds: 40, restSec: 20, rpe: 8 },
        { seconds: 40, restSec: 20, rpe: 8 },
        { seconds: 40, restSec: 0, rpe: 9 },
      ],
      note: 'Empty the tank — 3 rounds, 40 seconds on, 20 off.',
    });
  }
  for (const e of cooldowns) {
    items.push({
      exerciseId: e.id,
      name: e.name,
      block: 'cooldown',
      sets: [{ seconds: 45, restSec: 5, rpe: 2 }],
      note: 'Breathe deeply, never bounce.',
    });
  }

  const est = estimateSessionMinutes(items);
  return {
    id: uid('s'),
    dayIndex,
    title: meta.title,
    focus: meta.focus,
    kind: meta.kind,
    estimatedMinutes: est,
    estimatedCalories: caloriesFor(p.goal === 'lose_fat' ? 6.5 : 5.5, p.weightKg, est * 60),
    items,
  };
}

function buildCardioSession(p: Profile, focus: DayFocus, dayIndex: number, week: number): Session {
  const zones = hrZones(p.age);
  const meta = FOCUS_TITLE[focus];
  const heavy = p.weightKg / (p.heightCm / 100) ** 2 >= 30;
  const base = clamp(p.sessionMinutes, 20, 90);
  const bump = 1 + Math.min(week - 1, 6) * 0.06;

  let cardio: Session['cardio'];
  if (focus === 'cardio_intervals') {
    const rounds = clamp(4 + Math.floor(week / 2), 4, 10);
    cardio = {
      activity: heavy ? 'walk' : 'intervals',
      minutes: Math.round(10 + rounds * 1.5 + 8),
      style: 'intervals',
      targetHrLow: zones.intervals[0],
      targetHrHigh: zones.intervals[1],
      intervals: { workSec: heavy ? 60 : 45, restSec: heavy ? 120 : 75, rounds },
    };
  } else if (focus === 'cardio_long') {
    cardio = {
      activity: heavy ? 'walk' : 'mixed',
      minutes: Math.round(clamp(base * 1.4 * bump, 30, 100)),
      style: 'zone2',
      targetHrLow: zones.zone2[0],
      targetHrHigh: zones.zone2[1],
      distanceKm: round((base * 1.4 * bump) / (heavy ? 11 : 7), 1),
    };
  } else {
    cardio = {
      activity: heavy ? 'walk' : week % 2 === 0 ? 'run' : 'walk',
      minutes: Math.round(clamp(base * bump, 20, 70)),
      style: 'zone2',
      targetHrLow: zones.zone2[0],
      targetHrHigh: zones.zone2[1],
      distanceKm: round((base * bump) / (heavy ? 11 : 8), 1),
    };
  }

  const items: WorkoutItem[] = [
    { exerciseId: 'march_in_place', name: 'March in Place', block: 'warmup', sets: [{ seconds: 90, restSec: 0, rpe: 3 }] },
    { exerciseId: 'arm_circles', name: 'Arm Circles & Shoulder Warm-Up', block: 'warmup', sets: [{ seconds: 45, restSec: 0, rpe: 2 }] },
    {
      exerciseId: cardio.activity === 'walk' ? 'walk' : 'run',
      name: cardio.style === 'intervals' ? 'Interval Efforts' : cardio.activity === 'walk' ? 'Brisk Walk' : 'Steady Run',
      block: 'main',
      sets: [{ seconds: cardio.minutes * 60, restSec: 0, rpe: cardio.style === 'intervals' ? 9 : 6 }],
      note:
        cardio.style === 'intervals'
          ? `${cardio.intervals!.rounds} × ${cardio.intervals!.workSec}s hard / ${cardio.intervals!.restSec}s easy.`
          : `Stay in zone 2 (${cardio.targetHrLow}–${cardio.targetHrHigh} bpm). You should be able to talk in full sentences.`,
    },
    { exerciseId: 'hamstring_stretch', name: 'Standing Hamstring Stretch', block: 'cooldown', sets: [{ seconds: 45, restSec: 5, rpe: 2 }] },
    { exerciseId: 'child_pose', name: 'Child’s Pose', block: 'cooldown', sets: [{ seconds: 60, restSec: 0, rpe: 1 }] },
  ];

  const met = cardio.activity === 'walk' ? 4.3 : cardio.style === 'intervals' ? 10 : 9;
  return {
    id: uid('s'),
    dayIndex,
    title: meta.title,
    focus: meta.focus,
    kind: 'cardio',
    estimatedMinutes: cardio.minutes + 8,
    estimatedCalories: caloriesFor(met, p.weightKg, cardio.minutes * 60),
    items,
    cardio,
  };
}

export function estimateSessionMinutes(items: WorkoutItem[]): number {
  let sec = 0;
  for (const it of items) {
    for (const s of it.sets) {
      const work = s.seconds ?? (s.reps ?? 10) * 3.2 * (s.perSide ? 2 : 1);
      sec += work + s.restSec;
    }
    sec += 25; // transition
  }
  return Math.max(10, Math.round(sec / 60));
}

/* ------------------------------------------------------------------ */
/* The plan generator                                                  */
/* ------------------------------------------------------------------ */

export function generatePlan(p: Profile, week = 1): WeeklyPlan {
  const report = buildBodyReport(p);
  const pool = availableExercises(p);
  const { name, pattern } = chooseSplit(clamp(p.daysPerWeek, 1, 7), p.experience, p.goal);

  const sessions: Session[] = [];
  for (let d = 0; d < 7; d++) {
    if (d < pattern.length) {
      const focus = pattern[d];
      sessions.push(
        focus.startsWith('cardio')
          ? buildCardioSession(p, focus, d, week)
          : buildStrengthSession(p, focus, d, week, pool),
      );
    } else {
      // Rest days still carry a step target — NEAT is the hidden fat-loss lever.
      sessions.push({
        id: uid('s'),
        dayIndex: d,
        title: 'Active Recovery',
        focus: 'Walk · Mobility · Sleep',
        kind: 'rest',
        estimatedMinutes: 25,
        estimatedCalories: caloriesFor(3.5, p.weightKg, 25 * 60),
        items: [
          { exerciseId: 'walk', name: 'Easy Walk', block: 'main', sets: [{ seconds: 1200, restSec: 0, rpe: 3 }], note: 'Aim for your daily step target — this is recovery, not training.' },
          { exerciseId: 'cat_cow', name: 'Cat–Cow Mobility', block: 'cooldown', sets: [{ seconds: 60, restSec: 0, rpe: 1 }] },
          { exerciseId: 'child_pose', name: 'Child’s Pose', block: 'cooldown', sets: [{ seconds: 60, restSec: 0, rpe: 1 }] },
        ],
        cardio: { activity: 'walk', minutes: 20, style: 'easy' },
      });
    }
  }

  const nutrition = buildNutritionPlan(p, report);

  const progression = [
    'Weeks 1–3: add 1–2 reps per set each week, or +2.5 kg when you hit the top of the rep range with clean form.',
    'Week 4 is a deload — same moves, half the sets, RPE 5. This is when your body actually cashes in the gains.',
    'Log every set. If a lift stalls for 2 sessions, drop the load 10% and rebuild.',
    p.goal === 'lose_fat'
      ? 'Add 500 steps a day each week rather than cutting calories further.'
      : 'Add 5 minutes to your long cardio session every second week.',
    'Re-test your weight and waist every 7 days, same time of day, and let the plan re-tune itself.',
  ];

  return {
    id: uid('plan'),
    createdAt: new Date().toISOString(),
    programName: name,
    weeks: 12,
    split: name,
    goal: p.goal,
    sessions,
    progression,
    deloadWeek: 4,
    report,
    nutrition,
  };
}

export function stepTarget(p: Profile): number {
  const base = p.goal === 'lose_fat' ? 9000 : p.goal === 'endurance' ? 10000 : 7500;
  const ageAdj = p.age >= 60 ? -2000 : 0;
  const bmi = p.weightKg / (p.heightCm / 100) ** 2;
  const bmiAdj = bmi >= 32 ? -1500 : 0;
  return clamp(base + ageAdj + bmiAdj, 4000, 14000);
}
