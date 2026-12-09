import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  buildBodyReport,
  computeGamification,
  generatePlan,
  stepTarget,
  streakFromDates,
  type ActivityTrack,
  type DailySummary,
  type GamificationState,
  type Profile,
  type WorkoutLog,
  type XpStats,
} from '@fitquest/core';

export const todayKey = (d = new Date()) => {
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
};

export interface Settings {
  coachVoice: boolean;
  voiceRate: number;
  voicePitch: number;
  voiceLang: string;
  voiceName: string | null;
  autoAdvance: boolean;
  haptics: boolean;
  countdownBeeps: boolean;
  keepAwake: boolean;
  motivationEvery: number; // seconds between motivation lines mid-workout
  units: 'metric' | 'imperial';
  stepGoalOverride: number | null;
}

export interface FoodEntry {
  id: string;
  foodId: string;
  name: string;
  grams: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  meal: string;
  at: string;
}

export interface AuthState {
  token: string | null;
  refresh: string | null;
  email: string | null;
  name: string | null;
}

interface AppState {
  onboarded: boolean;
  profile: Profile | null;
  planWeek: number;
  plan: ReturnType<typeof generatePlan> | null;
  settings: Settings;
  logs: WorkoutLog[];
  tracks: ActivityTrack[];
  daily: Record<string, DailySummary>;
  foodLog: Record<string, FoodEntry[]>;
  weightLog: { date: string; kg: number }[];
  voiceCommandCount: number;
  auth: AuthState;
  lastSeen: string;
  toast: { id: number; text: string; kind: 'ok' | 'info' | 'warn' } | null;

  setProfile: (p: Profile) => void;
  patchProfile: (p: Partial<Profile>) => void;
  completeOnboarding: (p: Profile) => void;
  regenerate: (week?: number) => void;
  setSettings: (s: Partial<Settings>) => void;

  addWorkoutLog: (l: WorkoutLog) => void;
  addTrack: (t: ActivityTrack) => void;
  addSteps: (n: number, distanceKm?: number, calories?: number, activeMinutes?: number) => void;
  addWater: (ml: number) => void;
  addFood: (e: Omit<FoodEntry, 'id' | 'at'>) => void;
  removeFood: (date: string, id: string) => void;
  logWeight: (kg: number, date?: string) => void;
  bumpVoice: () => void;
  setAuth: (a: Partial<AuthState>) => void;
  signOut: () => void;
  showToast: (text: string, kind?: 'ok' | 'info' | 'warn') => void;
  clearToast: () => void;
  resetAll: () => void;
  importState: (json: string) => boolean;
}

const defaultSettings: Settings = {
  coachVoice: true,
  voiceRate: 1,
  voicePitch: 1,
  voiceLang: 'en-US',
  voiceName: null,
  autoAdvance: true,
  haptics: true,
  countdownBeeps: true,
  keepAwake: true,
  motivationEvery: 45,
  units: 'metric',
  stepGoalOverride: null,
};

const emptyDay = (date: string): DailySummary => ({
  date,
  steps: 0,
  activeMinutes: 0,
  caloriesBurned: 0,
  caloriesEaten: 0,
  waterMl: 0,
  distanceKm: 0,
  workouts: 0,
});

const uid = () => Math.random().toString(36).slice(2, 10);

export const useApp = create<AppState>()(
  persist(
    (set, get) => ({
      onboarded: false,
      profile: null,
      planWeek: 1,
      plan: null,
      settings: defaultSettings,
      logs: [],
      tracks: [],
      daily: {},
      foodLog: {},
      weightLog: [],
      voiceCommandCount: 0,
      auth: { token: null, refresh: null, email: null, name: null },
      lastSeen: todayKey(),
      toast: null,

      setProfile: (p) => set({ profile: p, plan: generatePlan(p, get().planWeek) }),

      patchProfile: (patch) => {
        const cur = get().profile;
        if (!cur) return;
        const next = { ...cur, ...patch };
        set({ profile: next, plan: generatePlan(next, get().planWeek) });
      },

      completeOnboarding: (p) => {
        const started = { ...p, startedAt: new Date().toISOString() };
        const day = todayKey();
        set({
          onboarded: true,
          profile: started,
          planWeek: 1,
          plan: generatePlan(started, 1),
          weightLog: [{ date: day, kg: started.weightKg }],
          daily: { ...get().daily, [day]: { ...emptyDay(day), weightKg: started.weightKg } },
        });
      },

      regenerate: (week) => {
        const p = get().profile;
        if (!p) return;
        const w = week ?? get().planWeek;
        set({ planWeek: w, plan: generatePlan(p, w) });
      },

      setSettings: (s) => set({ settings: { ...get().settings, ...s } }),

      addWorkoutLog: (l) => {
        const day = l.date.slice(0, 10);
        const d = get().daily[day] ?? emptyDay(day);
        set({
          logs: [l, ...get().logs].slice(0, 400),
          daily: {
            ...get().daily,
            [day]: {
              ...d,
              workouts: d.workouts + (l.completed ? 1 : 0),
              activeMinutes: d.activeMinutes + Math.round(l.durationSec / 60),
              caloriesBurned: d.caloriesBurned + l.calories,
            },
          },
        });
      },

      addTrack: (t) => {
        const day = t.startedAt.slice(0, 10);
        const d = get().daily[day] ?? emptyDay(day);
        set({
          tracks: [t, ...get().tracks].slice(0, 300),
          daily: {
            ...get().daily,
            [day]: {
              ...d,
              steps: Math.max(d.steps, 0) + t.steps,
              distanceKm: +(d.distanceKm + t.distanceKm).toFixed(2),
              activeMinutes: d.activeMinutes + Math.round(t.durationSec / 60),
              caloriesBurned: d.caloriesBurned + t.calories,
            },
          },
        });
      },

      addSteps: (n, distanceKm = 0, calories = 0, activeMinutes = 0) => {
        const day = todayKey();
        const d = get().daily[day] ?? emptyDay(day);
        set({
          daily: {
            ...get().daily,
            [day]: {
              ...d,
              steps: d.steps + n,
              distanceKm: +(d.distanceKm + distanceKm).toFixed(2),
              caloriesBurned: d.caloriesBurned + calories,
              activeMinutes: d.activeMinutes + activeMinutes,
            },
          },
        });
      },

      addWater: (ml) => {
        const day = todayKey();
        const d = get().daily[day] ?? emptyDay(day);
        set({ daily: { ...get().daily, [day]: { ...d, waterMl: Math.max(0, d.waterMl + ml) } } });
      },

      addFood: (e) => {
        const day = todayKey();
        const list = get().foodLog[day] ?? [];
        const entry: FoodEntry = { ...e, id: uid(), at: new Date().toISOString() };
        const d = get().daily[day] ?? emptyDay(day);
        set({
          foodLog: { ...get().foodLog, [day]: [...list, entry] },
          daily: { ...get().daily, [day]: { ...d, caloriesEaten: d.caloriesEaten + e.kcal } },
        });
      },

      removeFood: (date, id) => {
        const list = get().foodLog[date] ?? [];
        const gone = list.find((f) => f.id === id);
        const d = get().daily[date] ?? emptyDay(date);
        set({
          foodLog: { ...get().foodLog, [date]: list.filter((f) => f.id !== id) },
          daily: {
            ...get().daily,
            [date]: { ...d, caloriesEaten: Math.max(0, d.caloriesEaten - (gone?.kcal ?? 0)) },
          },
        });
      },

      logWeight: (kg, date = todayKey()) => {
        const rest = get().weightLog.filter((w) => w.date !== date);
        const next = [...rest, { date, kg }].sort((a, b) => a.date.localeCompare(b.date));
        const d = get().daily[date] ?? emptyDay(date);
        const p = get().profile;
        set({
          weightLog: next,
          daily: { ...get().daily, [date]: { ...d, weightKg: kg } },
          profile: p ? { ...p, weightKg: kg } : p,
          plan: p ? generatePlan({ ...p, weightKg: kg }, get().planWeek) : get().plan,
        });
      },

      bumpVoice: () => set({ voiceCommandCount: get().voiceCommandCount + 1 }),
      setAuth: (a) => set({ auth: { ...get().auth, ...a } }),
      signOut: () => set({ auth: { token: null, refresh: null, email: null, name: null } }),

      showToast: (text, kind = 'ok') => set({ toast: { id: Date.now(), text, kind } }),
      clearToast: () => set({ toast: null }),

      resetAll: () =>
        set({
          onboarded: false,
          profile: null,
          plan: null,
          planWeek: 1,
          logs: [],
          tracks: [],
          daily: {},
          foodLog: {},
          weightLog: [],
          voiceCommandCount: 0,
        }),

      importState: (json) => {
        try {
          const data = JSON.parse(json);
          if (!data.profile) return false;
          set({
            onboarded: true,
            profile: data.profile,
            plan: generatePlan(data.profile, data.planWeek ?? 1),
            planWeek: data.planWeek ?? 1,
            logs: data.logs ?? [],
            tracks: data.tracks ?? [],
            daily: data.daily ?? {},
            foodLog: data.foodLog ?? {},
            weightLog: data.weightLog ?? [],
            settings: { ...defaultSettings, ...(data.settings ?? {}) },
          });
          return true;
        } catch {
          return false;
        }
      },
    }),
    {
      name: 'fitquest-v1',
      version: 1,
      partialize: (s) => ({
        onboarded: s.onboarded,
        profile: s.profile,
        planWeek: s.planWeek,
        plan: s.plan,
        settings: s.settings,
        logs: s.logs,
        tracks: s.tracks.slice(0, 60).map((t) => ({ ...t, points: t.points.filter((_, i) => i % 3 === 0) })),
        daily: s.daily,
        foodLog: s.foodLog,
        weightLog: s.weightLog,
        voiceCommandCount: s.voiceCommandCount,
        auth: s.auth,
        lastSeen: s.lastSeen,
      }),
    },
  ),
);

/* ---------------- derived selectors ---------------- */

export function useToday(): DailySummary {
  const key = todayKey();
  return useApp((s) => s.daily[key]) ?? emptyDay(key);
}

export function useStepGoal(): number {
  const p = useApp((s) => s.profile);
  const override = useApp((s) => s.settings.stepGoalOverride);
  if (override) return override;
  return p ? stepTarget(p) : 8000;
}

export function collectStats(s: AppState): XpStats {
  const completed = s.logs.filter((l) => l.completed);
  const dates = [
    ...completed.map((l) => l.date.slice(0, 10)),
    ...s.tracks.map((t) => t.startedAt.slice(0, 10)),
  ];
  const { current, longest } = streakFromDates(dates);
  const startWeight = s.weightLog[0]?.kg ?? s.profile?.weightKg ?? 0;
  const lastWeight = s.weightLog[s.weightLog.length - 1]?.kg ?? startWeight;
  const maxDailySteps = Math.max(0, ...Object.values(s.daily).map((d) => d.steps));
  const bestPlankSec = Math.max(
    0,
    ...s.logs.flatMap((l) => l.sets.filter((x) => x.exerciseId.includes('plank')).map((x) => x.seconds ?? 0)),
  );
  return {
    workoutsCompleted: completed.length,
    totalMinutes: Math.round(completed.reduce((a, l) => a + l.durationSec, 0) / 60),
    totalVolumeKg: Math.round(completed.reduce((a, l) => a + l.volumeKg, 0)),
    totalSteps: Object.values(s.daily).reduce((a, d) => a + d.steps, 0),
    totalDistanceKm: +Object.values(s.daily).reduce((a, d) => a + d.distanceKm, 0).toFixed(1),
    streakDays: current,
    longestStreak: longest,
    voiceCommands: s.voiceCommandCount,
    weightLogs: s.weightLog.length,
    bestPlankSec,
    bestRunKm: Math.max(0, ...s.tracks.filter((t) => t.type === 'run').map((t) => t.distanceKm)),
    weightLostKg: Math.max(0, +(startWeight - lastWeight).toFixed(1)),
    hadEarlyWorkout: completed.some((l) => new Date(l.date).getHours() < 7),
    hadLateWorkout: completed.some((l) => new Date(l.date).getHours() >= 22),
    maxDailySteps,
  };
}

export function useGamification(): GamificationState {
  const s = useApp();
  return computeGamification(collectStats(s));
}

export function useReport() {
  const p = useApp((s) => s.profile);
  return p ? buildBodyReport(p) : null;
}

export function last7Days(daily: Record<string, DailySummary>): DailySummary[] {
  const out: DailySummary[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const k = todayKey(d);
    out.push(daily[k] ?? emptyDay(k));
  }
  return out;
}
