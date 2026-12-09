import type {
  ActivityLevel,
  BodyReport,
  BodyType,
  BmiCategory,
  Goal,
  Macros,
  Profile,
  Sex,
} from './types.js';

export const ACTIVITY_FACTOR: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  athlete: 1.9,
};

export const ACTIVITY_LABEL: Record<ActivityLevel, string> = {
  sedentary: 'Desk job, little movement',
  light: 'Light — 1–3 workouts / week',
  moderate: 'Moderate — 3–5 workouts / week',
  active: 'Active — 6–7 workouts / week',
  athlete: 'Athlete — 2 sessions a day / physical job',
};

export const GOAL_LABEL: Record<Goal, string> = {
  lose_fat: 'Lose fat',
  build_muscle: 'Build muscle',
  get_fit: 'Get fit & toned',
  endurance: 'Build endurance',
  maintain: 'Maintain & stay healthy',
};

export const BODYTYPE_LABEL: Record<BodyType, string> = {
  thin: 'Thin / hard gainer',
  average: 'Average',
  fit: 'Fit / athletic',
  muscular: 'Muscular / stocky',
  heavy: 'Heavy / carrying extra weight',
};

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const round = (v: number, dp = 0) => {
  const f = 10 ** dp;
  return Math.round(v * f) / f;
};

export const kgFromLb = (lb: number) => lb * 0.45359237;
export const lbFromKg = (kg: number) => kg / 0.45359237;
export const cmFromFeetInches = (ft: number, inch: number) => (ft * 12 + inch) * 2.54;

/** BMI = kg / m^2 */
export function calcBmi(weightKg: number, heightCm: number): number {
  const m = heightCm / 100;
  if (!m || m <= 0) return 0;
  return round(weightKg / (m * m), 1);
}

export function bmiCategory(bmi: number): BmiCategory {
  if (bmi < 18.5) return 'underweight';
  if (bmi < 25) return 'normal';
  if (bmi < 30) return 'overweight';
  if (bmi < 35) return 'obese_1';
  if (bmi < 40) return 'obese_2';
  return 'obese_3';
}

export const BMI_LABEL: Record<BmiCategory, string> = {
  underweight: 'Underweight',
  normal: 'Healthy range',
  overweight: 'Overweight',
  obese_1: 'Obese class I',
  obese_2: 'Obese class II',
  obese_3: 'Obese class III',
};

export const BMI_COLOR: Record<BmiCategory, string> = {
  underweight: '#38bdf8',
  normal: '#22c55e',
  overweight: '#facc15',
  obese_1: '#fb923c',
  obese_2: '#f87171',
  obese_3: '#ef4444',
};

/** Mifflin–St Jeor resting metabolic rate. */
export function bmrMifflin(p: Pick<Profile, 'sex' | 'weightKg' | 'heightCm' | 'age'>): number {
  const base = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age;
  const adj = p.sex === 'male' ? 5 : p.sex === 'female' ? -161 : -78;
  return Math.round(base + adj);
}

/** Katch–McArdle: better for lean/muscular people when body-fat is known. */
export function bmrKatch(leanMassKg: number): number {
  return Math.round(370 + 21.6 * leanMassKg);
}

/** Deurenberg body-fat estimate from BMI, age and sex. ±4–5% typical error. */
export function estimateBodyFat(bmi: number, age: number, sex: Sex): number {
  const s = sex === 'male' ? 1 : 0;
  const adult = 1.2 * bmi + 0.23 * age - 10.8 * s - 5.4;
  // Deurenberg overestimates for very muscular users; caller dampens it.
  return round(clamp(adult, 3, 60), 1);
}

/** US Navy tape method — much better than BMI when a waist measurement exists. */
export function navyBodyFat(p: Profile): number | null {
  const { waistCm, neckCm, hipCm, heightCm, sex } = p;
  if (!waistCm || !neckCm || !heightCm) return null;
  if (sex === 'female' && !hipCm) return null;
  const log10 = (x: number) => Math.log(x) / Math.LN10;
  let bf: number;
  if (sex === 'female') {
    bf = 163.205 * log10(waistCm + (hipCm as number) - neckCm) - 97.684 * log10(heightCm) - 78.387;
  } else {
    bf = 86.01 * log10(waistCm - neckCm) - 70.041 * log10(heightCm) + 36.76;
  }
  if (!isFinite(bf)) return null;
  return round(clamp(bf, 3, 60), 1);
}

export function macroSplit(goal: Goal, bodyType: BodyType): { p: number; c: number; f: number } {
  // protein / carb / fat share of calories
  const table: Record<Goal, { p: number; c: number; f: number }> = {
    lose_fat: { p: 0.35, c: 0.35, f: 0.3 },
    build_muscle: { p: 0.3, c: 0.45, f: 0.25 },
    get_fit: { p: 0.3, c: 0.4, f: 0.3 },
    endurance: { p: 0.25, c: 0.55, f: 0.2 },
    maintain: { p: 0.3, c: 0.4, f: 0.3 },
  };
  const m = { ...table[goal] };
  if (bodyType === 'thin') {
    m.c += 0.05;
    m.f -= 0.05;
  }
  if (bodyType === 'heavy') {
    m.p += 0.05;
    m.c -= 0.05;
  }
  if (bodyType === 'muscular') m.p += 0.03, (m.c -= 0.03);
  return m;
}

export function proteinPerKg(goal: Goal, bodyType: BodyType, bodyFatPct: number): number {
  let base = 1.6;
  if (goal === 'build_muscle') base = 1.9;
  if (goal === 'lose_fat') base = 2.0;
  if (goal === 'endurance') base = 1.5;
  if (bodyType === 'muscular' || bodyFatPct < 15) base += 0.2;
  if (bodyType === 'heavy') base = 1.8; // scaled on adjusted weight below
  return round(base, 1);
}

/**
 * The one function the whole product hangs off: profile in → complete body report out.
 */
export function buildBodyReport(p: Profile): BodyReport {
  const notes: string[] = [];
  const bmi = calcBmi(p.weightKg, p.heightCm);
  const cat = bmiCategory(bmi);
  const m = p.heightCm / 100;

  const healthyWeightMinKg = round(18.5 * m * m, 1);
  const healthyWeightMaxKg = round(24.9 * m * m, 1);

  const muscular = p.bodyType === 'muscular' || p.bodyType === 'fit';
  let bodyFatPct = navyBodyFat(p) ?? estimateBodyFat(bmi, p.age, p.sex);
  if (p.bodyType === 'muscular' && !navyBodyFat(p)) {
    bodyFatPct = round(clamp(bodyFatPct * 0.72, 6, 45), 1);
    notes.push('Muscular build detected — BMI overstates fat for you, so we leaned on a body-fat estimate instead.');
  }
  if (p.bodyType === 'thin' && bmi < 18.5) {
    notes.push('You are below the healthy BMI band. We will run a slow lean-gain: small surplus, heavy compound lifts, more calories from carbs.');
  }

  const leanMassKg = round(p.weightKg * (1 - bodyFatPct / 100), 1);
  const fatMassKg = round(p.weightKg - leanMassKg, 1);

  // Katch for lean athletes, Mifflin otherwise; average when both plausible.
  const mifflin = bmrMifflin(p);
  const katch = bmrKatch(leanMassKg);
  const bmr = bodyFatPct < 18 || p.bodyType === 'muscular' ? Math.round((mifflin + katch) / 2) : mifflin;

  const tdee = Math.round(bmr * ACTIVITY_FACTOR[p.activityLevel]);

  // Calorie target by goal, with safety floors.
  let targetCalories = tdee;
  let idealWeeklyChangeKg = 0;
  switch (p.goal) {
    case 'lose_fat': {
      const deficitPct = bmi >= 30 ? 0.22 : bmi >= 25 ? 0.18 : 0.12;
      targetCalories = Math.round(tdee * (1 - deficitPct));
      idealWeeklyChangeKg = -round((tdee - targetCalories) * 7 / 7700, 2);
      break;
    }
    case 'build_muscle': {
      const surplusPct = p.bodyType === 'thin' ? 0.16 : p.experience === 'beginner' ? 0.12 : 0.08;
      targetCalories = Math.round(tdee * (1 + surplusPct));
      idealWeeklyChangeKg = round((targetCalories - tdee) * 7 / 7700, 2);
      break;
    }
    case 'get_fit':
      targetCalories = Math.round(tdee * (bmi >= 27 ? 0.92 : 1));
      idealWeeklyChangeKg = bmi >= 27 ? -0.3 : 0;
      break;
    case 'endurance':
      targetCalories = Math.round(tdee * 1.03);
      break;
    default:
      targetCalories = tdee;
  }

  const floor = p.sex === 'female' ? 1200 : 1500;
  if (targetCalories < floor) {
    targetCalories = floor;
    notes.push(`Calories were raised to the safe floor of ${floor} kcal. Never eat below this without medical supervision.`);
  }

  // Heavy users: protein on adjusted body weight so the target stays realistic.
  const proteinWeight = bmi >= 30 ? round(leanMassKg + 0.25 * (p.weightKg - leanMassKg), 1) : p.weightKg;
  const ppk = proteinPerKg(p.goal, p.bodyType, bodyFatPct);
  let proteinG = Math.round(ppk * proteinWeight);
  const split = macroSplit(p.goal, p.bodyType);
  let fatG = Math.round((targetCalories * split.f) / 9);
  const minFat = Math.round(0.6 * p.weightKg);
  if (fatG < minFat) fatG = minFat;
  let carbsG = Math.max(0, Math.round((targetCalories - proteinG * 4 - fatG * 9) / 4));
  // Re-balance if protein alone blew the budget.
  let calories = proteinG * 4 + carbsG * 4 + fatG * 9;
  if (Math.abs(calories - targetCalories) > 60) {
    proteinG = Math.round((targetCalories * split.p) / 4);
    fatG = Math.round((targetCalories * split.f) / 9);
    carbsG = Math.max(0, Math.round((targetCalories - proteinG * 4 - fatG * 9) / 4));
    calories = proteinG * 4 + carbsG * 4 + fatG * 9;
  }

  const macros: Macros = {
    proteinG,
    carbsG,
    fatG,
    fibreG: Math.round(clamp(targetCalories / 1000 * 14, 22, 45)),
    calories,
  };

  const ffmi = round(leanMassKg / (m * m), 1);
  const waistToHeight = p.waistCm ? round(p.waistCm / p.heightCm, 2) : null;

  const weightDeltaKg =
    p.targetWeightKg != null
      ? round(p.targetWeightKg - p.weightKg, 1)
      : bmi > 25
        ? round(healthyWeightMaxKg - p.weightKg, 1)
        : bmi < 18.5
          ? round(healthyWeightMinKg - p.weightKg, 1)
          : 0;

  const waterLitres = round(clamp(p.weightKg * 0.033 + (p.activityLevel === 'active' || p.activityLevel === 'athlete' ? 0.7 : 0.3), 2, 5), 1);

  if (waistToHeight && waistToHeight > 0.5)
    notes.push(`Waist-to-height ratio ${waistToHeight} is above 0.5 — this tracks heart risk better than BMI. Aim to bring it under 0.5.`);
  if (p.age >= 45) notes.push('Over 45: keep a 5-minute joint-mobility warm-up before every session and add balance work twice a week.');
  if (p.age <= 17) notes.push('Under 18: prioritise technique and bodyweight mastery over heavy loading, and eat enough to grow.');
  if (p.injuries.filter((i) => i !== 'none').length)
    notes.push(`Flagged: ${p.injuries.filter((i) => i !== 'none').join(', ')}. Risky moves were swapped out of your plan automatically.`);
  if (cat === 'obese_2' || cat === 'obese_3')
    notes.push('Start with low-impact cardio (walking, cycling) to protect joints. Get a doctor’s clearance before intense training.');

  return {
    bmi,
    bmiCategory: cat,
    bmiLabel: BMI_LABEL[cat],
    bmiGauge: clamp((bmi - 13) / (42 - 13), 0, 1),
    healthyWeightMinKg,
    healthyWeightMaxKg,
    weightDeltaKg,
    bmr,
    tdee,
    targetCalories,
    bodyFatPct,
    leanMassKg,
    fatMassKg,
    ffmi,
    waistToHeight,
    macros,
    waterLitres,
    proteinPerKg: ppk,
    idealWeeklyChangeKg,
    notes,
    muscularCaveat: muscular && bmi >= 25,
  };
}

/** Age-predicted HR max (Tanaka) and zone-2 band. */
export function hrZones(age: number) {
  const max = Math.round(208 - 0.7 * age);
  return {
    max,
    zone2: [Math.round(max * 0.6), Math.round(max * 0.7)] as [number, number],
    tempo: [Math.round(max * 0.8), Math.round(max * 0.88)] as [number, number],
    intervals: [Math.round(max * 0.9), Math.round(max * 0.95)] as [number, number],
  };
}

/** Calories for an activity: MET × 3.5 × kg / 200 per minute. */
export function caloriesFor(met: number, weightKg: number, seconds: number): number {
  return Math.round(((met * 3.5 * weightKg) / 200) * (seconds / 60));
}

/** Rough stride length from height; used when no pedometer sensor exists. */
export function strideLengthM(heightCm: number, running: boolean): number {
  return (heightCm / 100) * (running ? 0.65 : 0.415);
}
