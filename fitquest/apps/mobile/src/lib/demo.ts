import { FOOD_BY_ID, generatePlan, type ActivityTrack, type Profile, type WorkoutLog } from '@fitquest/core';
import { todayKey, useApp, type FoodEntry } from './store';

/**
 * Believable demo history so a first-time visitor lands on a populated product,
 * not an empty shell. Deterministic (seeded PRNG) so screenshots stay stable.
 */
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

export const DEMO_PROFILE: Profile = {
  name: 'Aarav',
  age: 28,
  sex: 'male',
  heightCm: 176,
  weightKg: 78.4,
  targetWeightKg: 73,
  waistCm: 88,
  neckCm: 39,
  bodyType: 'average',
  goal: 'lose_fat',
  experience: 'intermediate',
  daysPerWeek: 4,
  sessionMinutes: 45,
  equipment: ['dumbbells', 'bench', 'pullup_bar'],
  diet: 'nonveg',
  injuries: ['none'],
  activityLevel: 'light',
  units: 'metric',
  startedAt: new Date(Date.now() - 34 * 864e5).toISOString(),
};

export function loadDemo() {
  const rand = rng(20261113);
  const p = DEMO_PROFILE;
  const plan = generatePlan(p, 3);
  const daily: Record<string, any> = {};
  const logs: WorkoutLog[] = [];
  const tracks: ActivityTrack[] = [];
  const foodLog: Record<string, FoodEntry[]> = {};
  const weightLog: { date: string; kg: number }[] = [];

  let weight = 82.1;
  for (let i = 33; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = todayKey(d);
    const dow = (d.getDay() + 6) % 7;
    const trained = dow < 4 && rand() > 0.16;
    const walked = rand() > 0.25;

    weight = +(weight - 0.09 - rand() * 0.07 + (rand() > 0.85 ? 0.28 : 0)).toFixed(1);
    weightLog.push({ date: key, kg: weight });

    const steps = Math.round(5200 + rand() * 7200 + (walked ? 3400 : 0));
    const distanceKm = +(steps * 0.00075).toFixed(2);
    const workoutCals = trained ? Math.round(280 + rand() * 200) : 0;
    const walkCals = Math.round(steps * 0.042);

    daily[key] = {
      date: key,
      steps,
      distanceKm,
      activeMinutes: (trained ? 42 + Math.round(rand() * 14) : 0) + (walked ? 28 : 8),
      caloriesBurned: workoutCals + walkCals,
      caloriesEaten: Math.round(1980 + rand() * 420),
      waterMl: Math.round(1800 + rand() * 1600),
      workouts: trained ? 1 : 0,
      weightKg: weight,
    };

    if (trained) {
      const session = plan.sessions[dow];
      logs.push({
        id: `demo_log_${i}`,
        sessionId: session.id,
        title: session.title,
        date: new Date(d.setHours(18, 30, 0, 0)).toISOString(),
        durationSec: (38 + Math.round(rand() * 16)) * 60,
        calories: workoutCals,
        volumeKg: Math.round(2400 + rand() * 3200),
        completed: true,
        mood: (3 + Math.round(rand() * 2)) as 3 | 4 | 5,
        sets: session.items
          .filter((it) => it.block === 'main')
          .flatMap((it) =>
            it.sets.map((st, si) => ({
              exerciseId: it.exerciseId,
              setIndex: si,
              reps: st.reps,
              seconds: st.seconds,
              weightKg: it.exerciseId.includes('squat') ? 24 : 14,
              rpe: st.rpe,
              done: true,
            })),
          ),
      });
    }

    if (walked && i % 2 === 0) {
      const type = rand() > 0.62 ? 'run' : 'walk';
      const km = type === 'run' ? +(3.4 + rand() * 3.6).toFixed(2) : +(2.1 + rand() * 2.4).toFixed(2);
      const paceSec = type === 'run' ? 330 + Math.round(rand() * 70) : 660 + Math.round(rand() * 90);
      const dur = Math.round(km * paceSec);
      const baseLat = 19.076 + rand() * 0.01;
      const baseLng = 72.8777 + rand() * 0.01;
      const pts = Array.from({ length: 26 }, (_, k) => ({
        lat: baseLat + Math.sin(k / 3.4) * 0.0045 + k * 0.00042,
        lng: baseLng + Math.cos(k / 4.1) * 0.0052 + k * 0.00035,
        t: d.getTime() + k * (dur / 26) * 1000,
        accuracy: 6,
        altitude: 12 + Math.sin(k / 5) * 4,
      }));
      tracks.push({
        id: `demo_track_${i}`,
        type: type as 'run' | 'walk',
        startedAt: new Date(d.getTime()).toISOString(),
        endedAt: new Date(d.getTime() + dur * 1000).toISOString(),
        durationSec: dur,
        distanceKm: km,
        calories: Math.round(km * (type === 'run' ? 62 : 42)),
        steps: Math.round(km * (type === 'run' ? 1250 : 1420)),
        avgPaceSecPerKm: paceSec,
        elevationGainM: Math.round(rand() * 34),
        points: pts,
        splits: Array.from({ length: Math.floor(km) }, (_, k) => ({ km: k + 1, sec: paceSec + Math.round((rand() - 0.5) * 40) })),
      });
    }

    // a couple of realistic food entries per day
    const picks = ['oats', 'eggs', 'chicken_breast', 'rice_cooked', 'roti', 'curd', 'banana', 'almonds', 'mixed_veg'];
    const entries: FoodEntry[] = picks.slice(0, 5 + Math.round(rand() * 3)).map((id, k) => {
      const f = FOOD_BY_ID[id];
      const g = f.servingG;
      const fac = g / 100;
      return {
        id: `demo_food_${i}_${k}`,
        foodId: id,
        name: f.name,
        grams: g,
        kcal: Math.round(f.per100.kcal * fac),
        protein: +(f.per100.protein * fac).toFixed(1),
        carbs: +(f.per100.carbs * fac).toFixed(1),
        fat: +(f.per100.fat * fac).toFixed(1),
        meal: k < 2 ? 'Breakfast' : k < 4 ? 'Lunch' : 'Dinner',
        at: new Date(d.getTime() + (8 + k * 3) * 3600000).toISOString(),
      };
    });
    foodLog[key] = entries;
    daily[key].caloriesEaten = entries.reduce((a, e) => a + e.kcal, 0);
  }

  const today = todayKey();
  // make "today" partially complete so the dashboard shows live progress
  if (daily[today]) {
    daily[today].steps = 6480;
    daily[today].distanceKm = 4.86;
    daily[today].waterMl = 1250;
    daily[today].workouts = 0;
    daily[today].caloriesBurned = 318;
    daily[today].caloriesEaten = (foodLog[today] ?? []).slice(0, 3).reduce((a, e) => a + e.kcal, 0);
    foodLog[today] = (foodLog[today] ?? []).slice(0, 3);
  }

  useApp.setState({
    onboarded: true,
    profile: { ...p, weightKg: weightLog[weightLog.length - 1].kg },
    plan: generatePlan({ ...p, weightKg: weightLog[weightLog.length - 1].kg }, 3),
    planWeek: 3,
    logs,
    tracks,
    daily,
    foodLog,
    weightLog,
    voiceCommandCount: 26,
  });
}
