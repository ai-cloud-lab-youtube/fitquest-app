import type { Achievement, GamificationState } from './types.js';

export const LEVELS = [
  { level: 1, name: 'Rookie', xp: 0 },
  { level: 2, name: 'Starter', xp: 300 },
  { level: 3, name: 'Mover', xp: 800 },
  { level: 4, name: 'Grinder', xp: 1600 },
  { level: 5, name: 'Athlete', xp: 2800 },
  { level: 6, name: 'Warrior', xp: 4500 },
  { level: 7, name: 'Beast', xp: 7000 },
  { level: 8, name: 'Titan', xp: 10500 },
  { level: 9, name: 'Machine', xp: 15000 },
  { level: 10, name: 'Legend', xp: 21000 },
];

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first_workout', name: 'First Blood', description: 'Complete your very first workout', icon: '🎬', xp: 100, tier: 'bronze' },
  { id: 'streak_3', name: 'Hat Trick', description: 'Train 3 days in a row', icon: '🔥', xp: 150, tier: 'bronze' },
  { id: 'streak_7', name: 'Week Warrior', description: '7-day streak', icon: '⚡', xp: 400, tier: 'silver' },
  { id: 'streak_30', name: 'Unbreakable', description: '30-day streak', icon: '💎', xp: 2000, tier: 'legend' },
  { id: 'steps_10k', name: 'Ten Thousand', description: 'Walk 10,000 steps in a day', icon: '👟', xp: 200, tier: 'bronze' },
  { id: 'steps_15k', name: 'Wanderer', description: '15,000 steps in a day', icon: '🧭', xp: 400, tier: 'silver' },
  { id: 'run_5k', name: 'Five K Club', description: 'Run 5 km in one session', icon: '🏃', xp: 500, tier: 'silver' },
  { id: 'run_10k', name: 'Double Digits', description: 'Run 10 km in one session', icon: '🏅', xp: 1200, tier: 'gold' },
  { id: 'walk_50k', name: 'Long Haul', description: '50 km walked in total', icon: '🛤️', xp: 800, tier: 'gold' },
  { id: 'workouts_10', name: 'Ten Down', description: 'Finish 10 workouts', icon: '🔟', xp: 500, tier: 'silver' },
  { id: 'workouts_50', name: 'Half Century', description: 'Finish 50 workouts', icon: '🏆', xp: 1500, tier: 'gold' },
  { id: 'early_bird', name: 'Early Bird', description: 'Finish a workout before 7 AM', icon: '🌅', xp: 200, tier: 'bronze' },
  { id: 'night_owl', name: 'Night Owl', description: 'Finish a workout after 10 PM', icon: '🌙', xp: 200, tier: 'bronze' },
  { id: 'volume_10t', name: 'Ten Tonnes', description: 'Lift 10,000 kg of total volume', icon: '🏋️', xp: 900, tier: 'gold' },
  { id: 'plank_2min', name: 'Iron Core', description: 'Hold a plank for 2 minutes', icon: '🧱', xp: 350, tier: 'silver' },
  { id: 'weight_logged', name: 'Data Driven', description: 'Log your weight 7 times', icon: '📊', xp: 200, tier: 'bronze' },
  { id: 'goal_minus5', name: 'Five Lighter', description: 'Lose 5 kg from your start weight', icon: '🪶', xp: 1200, tier: 'gold' },
  { id: 'voice_user', name: 'Talk To Me', description: 'Use 20 voice commands', icon: '🎙️', xp: 150, tier: 'bronze' },
];

export const ACHIEVEMENT_BY_ID = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a]));

export function levelFor(xp: number) {
  let cur = LEVELS[0];
  for (const l of LEVELS) if (xp >= l.xp) cur = l;
  const next = LEVELS.find((l) => l.xp > xp) ?? { ...cur, xp: cur.xp + 8000, level: cur.level + 1, name: 'Mythic' };
  return {
    level: cur.level,
    levelName: cur.name,
    currentLevelXp: cur.xp,
    nextLevelXp: next.xp,
  };
}

export interface XpStats {
  workoutsCompleted: number;
  totalMinutes: number;
  totalVolumeKg: number;
  totalSteps: number;
  totalDistanceKm: number;
  streakDays: number;
  longestStreak: number;
  voiceCommands: number;
  weightLogs: number;
  bestPlankSec: number;
  bestRunKm: number;
  weightLostKg: number;
  hadEarlyWorkout: boolean;
  hadLateWorkout: boolean;
  maxDailySteps: number;
}

export function xpFromStats(s: XpStats): number {
  return Math.round(
    s.workoutsCompleted * 120 +
      s.totalMinutes * 3 +
      s.totalVolumeKg / 100 +
      s.totalSteps / 100 +
      s.totalDistanceKm * 25 +
      s.streakDays * 40 +
      s.voiceCommands * 2 +
      s.weightLogs * 10,
  );
}

export function earnedBadges(s: XpStats): string[] {
  const out: string[] = [];
  const push = (id: string, cond: boolean) => cond && out.push(id);
  push('first_workout', s.workoutsCompleted >= 1);
  push('streak_3', s.longestStreak >= 3);
  push('streak_7', s.longestStreak >= 7);
  push('streak_30', s.longestStreak >= 30);
  push('steps_10k', s.maxDailySteps >= 10000);
  push('steps_15k', s.maxDailySteps >= 15000);
  push('run_5k', s.bestRunKm >= 5);
  push('run_10k', s.bestRunKm >= 10);
  push('walk_50k', s.totalDistanceKm >= 50);
  push('workouts_10', s.workoutsCompleted >= 10);
  push('workouts_50', s.workoutsCompleted >= 50);
  push('early_bird', s.hadEarlyWorkout);
  push('night_owl', s.hadLateWorkout);
  push('volume_10t', s.totalVolumeKg >= 10000);
  push('plank_2min', s.bestPlankSec >= 120);
  push('weight_logged', s.weightLogs >= 7);
  push('goal_minus5', s.weightLostKg >= 5);
  push('voice_user', s.voiceCommands >= 20);
  return out;
}

export function computeGamification(s: XpStats): GamificationState {
  const xp = xpFromStats(s);
  const lv = levelFor(xp);
  const badges = earnedBadges(s);
  const badgeXp = badges.reduce((a, b) => a + (ACHIEVEMENT_BY_ID[b]?.xp ?? 0), 0);
  const total = xp + badgeXp;
  const lv2 = levelFor(total);
  return {
    xp: total,
    ...lv2,
    streakDays: s.streakDays,
    longestStreak: s.longestStreak,
    badges,
    coins: Math.floor(total / 50),
  };
}

/** Streak from a list of ISO dates (YYYY-MM-DD), newest first not required. */
export function streakFromDates(dates: string[], today = new Date()): { current: number; longest: number } {
  const set = new Set(dates.map((d) => d.slice(0, 10)));
  const key = (d: Date) => d.toISOString().slice(0, 10);
  let current = 0;
  const cursor = new Date(today);
  // allow today to be unfinished
  if (!set.has(key(cursor))) cursor.setDate(cursor.getDate() - 1);
  while (set.has(key(cursor))) {
    current++;
    cursor.setDate(cursor.getDate() - 1);
  }
  const sorted = [...set].sort();
  let longest = 0;
  let run = 0;
  let prev: Date | null = null;
  for (const d of sorted) {
    const cur = new Date(d + 'T00:00:00Z');
    if (prev && (cur.getTime() - prev.getTime()) / 86400000 === 1) run++;
    else run = 1;
    longest = Math.max(longest, run);
    prev = cur;
  }
  return { current, longest: Math.max(longest, current) };
}
