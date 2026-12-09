/**
 * FitQuest shared domain types.
 * This package is pure TypeScript with ZERO runtime dependencies so it can be
 * bundled into the Android app (offline) and the Node API (authoritative) alike.
 */

export type Sex = 'male' | 'female' | 'other';
export type Units = 'metric' | 'imperial';

/** Self-declared body build. Drives macro split + exercise bias. */
export type BodyType = 'thin' | 'average' | 'fit' | 'muscular' | 'heavy';

export type Goal = 'lose_fat' | 'build_muscle' | 'get_fit' | 'endurance' | 'maintain';

export type Experience = 'beginner' | 'intermediate' | 'advanced';

export type DietPreference = 'veg' | 'nonveg' | 'vegan' | 'eggetarian';

export type Equipment =
  | 'none'
  | 'dumbbells'
  | 'barbell'
  | 'bands'
  | 'kettlebell'
  | 'pullup_bar'
  | 'bench'
  | 'machine';

export type InjuryFlag =
  | 'knees'
  | 'lower_back'
  | 'shoulders'
  | 'wrists'
  | 'neck'
  | 'ankles'
  | 'none';

export interface Profile {
  id?: string;
  name: string;
  age: number;
  sex: Sex;
  heightCm: number;
  weightKg: number;
  targetWeightKg?: number;
  waistCm?: number;
  neckCm?: number;
  hipCm?: number;
  bodyType: BodyType;
  goal: Goal;
  experience: Experience;
  daysPerWeek: number;
  sessionMinutes: number;
  equipment: Equipment[];
  diet: DietPreference;
  injuries: InjuryFlag[];
  activityLevel: ActivityLevel;
  units: Units;
  /** ISO date the user started; used for program week calculation. */
  startedAt?: string;
  createdAt?: string;
}

export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'athlete';

export type BmiCategory =
  | 'underweight'
  | 'normal'
  | 'overweight'
  | 'obese_1'
  | 'obese_2'
  | 'obese_3';

export interface BodyReport {
  bmi: number;
  bmiCategory: BmiCategory;
  bmiLabel: string;
  /** BMI position on a 13..42 gauge, 0..1 */
  bmiGauge: number;
  healthyWeightMinKg: number;
  healthyWeightMaxKg: number;
  weightDeltaKg: number;
  bmr: number;
  tdee: number;
  targetCalories: number;
  bodyFatPct: number;
  leanMassKg: number;
  fatMassKg: number;
  ffmi: number | null;
  waistToHeight: number | null;
  macros: Macros;
  waterLitres: number;
  proteinPerKg: number;
  idealWeeklyChangeKg: number;
  notes: string[];
  /** Athlete caveat: BMI misreads muscular builds. */
  muscularCaveat: boolean;
}

export interface Macros {
  proteinG: number;
  carbsG: number;
  fatG: number;
  fibreG: number;
  calories: number;
}

export type MuscleGroup =
  | 'chest'
  | 'back'
  | 'shoulders'
  | 'biceps'
  | 'triceps'
  | 'core'
  | 'glutes'
  | 'quads'
  | 'hamstrings'
  | 'calves'
  | 'full_body'
  | 'cardio';

export type Pose = {
  /** hip anchor in a 200x200 viewBox */
  hip: [number, number];
  /** torso lean, degrees from vertical, + = lean forward (to the right) */
  torso: number;
  /** [near limb, far limb] each [upperAngle, lowerAngle] absolute degrees from down-vertical */
  arm: [[number, number], [number, number]];
  leg: [[number, number], [number, number]];
  /** rotate whole figure (e.g. plank / floor work) */
  rotate?: number;
  /** head offset tweak */
  headTilt?: number;
};

export type Prop =
  | 'barbell'
  | 'dumbbells'
  | 'bench'
  | 'mat'
  | 'pullup_bar'
  | 'kettlebell'
  | 'band'
  | 'rope'
  | 'wall'
  | 'step';

export interface Exercise {
  id: string;
  name: string;
  aliases?: string[];
  primary: MuscleGroup[];
  secondary?: MuscleGroup[];
  equipment: Equipment[];
  level: Experience;
  /** Metabolic equivalent — used for calorie estimates. */
  met: number;
  /** how the workout player counts this move */
  mode: 'reps' | 'time' | 'distance';
  unilateral?: boolean;
  /** contraindications */
  avoidWith?: InjuryFlag[];
  steps: string[];
  cues: string[];
  mistakes: string[];
  breathing: string;
  /** two keyframes, animated in the UI */
  frames: [Pose, Pose];
  props?: Prop[];
  /** short line the voice coach shouts mid-set */
  shout?: string;
  regression?: string;
  progression?: string;
}

export interface PrescribedSet {
  reps?: number;
  seconds?: number;
  restSec: number;
  /** suggested load as % of bodyweight for loaded moves, else undefined */
  loadPctBw?: number;
  rpe: number;
  perSide?: boolean;
}

export interface WorkoutItem {
  exerciseId: string;
  name: string;
  sets: PrescribedSet[];
  block: 'warmup' | 'main' | 'finisher' | 'cooldown';
  note?: string;
}

export interface Session {
  id: string;
  dayIndex: number;
  title: string;
  focus: string;
  kind: 'strength' | 'cardio' | 'mobility' | 'rest' | 'hybrid';
  estimatedMinutes: number;
  estimatedCalories: number;
  items: WorkoutItem[];
  cardio?: CardioPrescription;
}

export interface CardioPrescription {
  activity: 'walk' | 'run' | 'intervals' | 'cycle' | 'mixed';
  minutes: number;
  /** zone 2 conversational, tempo, intervals */
  style: 'zone2' | 'tempo' | 'intervals' | 'easy';
  targetHrLow?: number;
  targetHrHigh?: number;
  intervals?: { workSec: number; restSec: number; rounds: number };
  distanceKm?: number;
}

export interface WeeklyPlan {
  id: string;
  createdAt: string;
  programName: string;
  weeks: number;
  split: string;
  goal: Goal;
  sessions: Session[];
  progression: string[];
  deloadWeek: number;
  report: BodyReport;
  nutrition: NutritionPlan;
}

export interface FoodItem {
  id: string;
  name: string;
  /** per 100 g (or per 100 ml for liquids) */
  per100: { kcal: number; protein: number; carbs: number; fat: number; fibre: number };
  diet: DietPreference[];
  category: 'protein' | 'carb' | 'fat' | 'veg' | 'fruit' | 'dairy' | 'snack' | 'drink';
  /** typical single serving in grams */
  servingG: number;
  region?: 'indian' | 'global';
  mealTags: ('breakfast' | 'lunch' | 'dinner' | 'snack')[];
}

export interface PlannedFood {
  foodId: string;
  name: string;
  grams: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface Meal {
  name: string;
  timeHint: string;
  targetKcal: number;
  foods: PlannedFood[];
  totals: { kcal: number; protein: number; carbs: number; fat: number };
}

export interface NutritionPlan {
  calories: number;
  macros: Macros;
  meals: Meal[];
  dayTotals: { kcal: number; protein: number; carbs: number; fat: number };
  hydrationLitres: number;
  tips: string[];
  swapSuggestions: { from: string; to: string; why: string }[];
  trainingDayAdjustment: string;
}

/* ---------- tracking ---------- */

export interface GeoPoint {
  lat: number;
  lng: number;
  t: number;
  accuracy?: number;
  altitude?: number;
}

export interface ActivityTrack {
  id: string;
  userId?: string;
  type: 'walk' | 'run' | 'cycle' | 'hike';
  startedAt: string;
  endedAt?: string;
  durationSec: number;
  distanceKm: number;
  calories: number;
  steps: number;
  avgPaceSecPerKm: number;
  bestPaceSecPerKm?: number;
  elevationGainM?: number;
  points: GeoPoint[];
  splits?: { km: number; sec: number }[];
}

export interface SetLog {
  exerciseId: string;
  setIndex: number;
  reps?: number;
  seconds?: number;
  weightKg?: number;
  rpe?: number;
  done: boolean;
}

export interface WorkoutLog {
  id: string;
  userId?: string;
  sessionId: string;
  title: string;
  date: string;
  durationSec: number;
  calories: number;
  volumeKg: number;
  sets: SetLog[];
  completed: boolean;
  mood?: 1 | 2 | 3 | 4 | 5;
  notes?: string;
}

export interface DailySummary {
  date: string;
  steps: number;
  activeMinutes: number;
  caloriesBurned: number;
  caloriesEaten: number;
  waterMl: number;
  distanceKm: number;
  workouts: number;
  weightKg?: number;
}

export interface Achievement {
  id: string;
  name: string;
  description: string;
  icon: string;
  xp: number;
  tier: 'bronze' | 'silver' | 'gold' | 'legend';
}

export interface GamificationState {
  xp: number;
  level: number;
  levelName: string;
  nextLevelXp: number;
  currentLevelXp: number;
  streakDays: number;
  longestStreak: number;
  badges: string[];
  coins: number;
}
