import { FOODS, FOOD_BY_ID, SWAPS } from './foods.js';
import { clamp, round } from './anthro.js';
import type { BodyReport, FoodItem, Meal, NutritionPlan, PlannedFood, Profile } from './types.js';

type MealKey = 'breakfast' | 'lunch' | 'dinner' | 'snack';

const MEAL_LAYOUT: { key: MealKey; name: string; timeHint: string; share: number }[] = [
  { key: 'breakfast', name: 'Breakfast', timeHint: '7:30 – 9:00 AM', share: 0.26 },
  { key: 'lunch', name: 'Lunch', timeHint: '12:30 – 2:00 PM', share: 0.32 },
  { key: 'snack', name: 'Pre / Post Workout Snack', timeHint: '5:00 – 6:00 PM', share: 0.14 },
  { key: 'dinner', name: 'Dinner', timeHint: '8:00 – 9:30 PM', share: 0.28 },
];

const PROTEIN_ANCHORS: Record<MealKey, string[]> = {
  breakfast: ['eggs', 'egg_whites', 'greek_yogurt', 'whey', 'paneer', 'tofu', 'curd', 'moong_dal'],
  lunch: ['chicken_breast', 'chicken_curry', 'fish_rohu', 'paneer', 'tofu', 'rajma', 'chana', 'soya_chunks', 'toor_dal', 'lentils'],
  snack: ['greek_yogurt', 'whey', 'sprouts', 'roasted_chana', 'curd', 'protein_bar', 'peanuts', 'tuna'],
  dinner: ['chicken_breast', 'fish_rohu', 'salmon', 'paneer', 'tofu', 'soya_chunks', 'moong_dal', 'black_beans', 'lentils'],
};

const CARB_ANCHORS: Record<MealKey, string[]> = {
  breakfast: ['oats', 'whole_bread', 'poha', 'idli', 'upma', 'dosa'],
  lunch: ['rice_cooked', 'roti', 'brown_rice', 'quinoa', 'pasta', 'sweet_potato'],
  snack: ['banana', 'apple', 'dates', 'whole_bread', 'makhana', 'orange'],
  dinner: ['roti', 'brown_rice', 'quinoa', 'sweet_potato', 'rice_cooked', 'potato'],
};

const FAT_ANCHORS: Record<MealKey, string[]> = {
  breakfast: ['peanut_butter', 'almonds', 'chia', 'flax', 'walnuts'],
  lunch: ['olive_oil', 'ghee', 'peanuts', 'avocado'],
  snack: ['almonds', 'walnuts', 'peanuts', 'dark_choc'],
  dinner: ['olive_oil', 'ghee', 'avocado'],
};

function usable(id: string, p: Profile): FoodItem | undefined {
  const f = FOOD_BY_ID[id];
  return f && f.diet.includes(p.diet) ? f : undefined;
}

function firstUsable(ids: string[], p: Profile, offset = 0): FoodItem | undefined {
  for (let i = 0; i < ids.length; i++) {
    const f = usable(ids[(i + offset) % ids.length], p);
    if (f) return f;
  }
  return undefined;
}

function toPlanned(f: FoodItem, grams: number): PlannedFood {
  const k = grams / 100;
  return {
    foodId: f.id,
    name: f.name,
    grams: Math.round(grams),
    kcal: Math.round(f.per100.kcal * k),
    protein: round(f.per100.protein * k, 1),
    carbs: round(f.per100.carbs * k, 1),
    fat: round(f.per100.fat * k, 1),
  };
}

const snap = (g: number, step = 5) => Math.max(step, Math.round(g / step) * step);

function totalsOf(foods: PlannedFood[]) {
  return foods.reduce(
    (a, f) => ({
      kcal: a.kcal + f.kcal,
      protein: round(a.protein + f.protein, 1),
      carbs: round(a.carbs + f.carbs, 1),
      fat: round(a.fat + f.fat, 1),
    }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0 },
  );
}

/**
 * Builds a day of real, weighable food that lands on the macro target.
 * Strategy: anchor protein first (the hardest macro to hit), then carbs, then fat,
 * then fill volume with vegetables. Everything is capped to sane portion sizes.
 */
export function buildNutritionPlan(p: Profile, report: BodyReport, dayIndex = 0): NutritionPlan {
  const { macros } = report;
  const meals: Meal[] = [];

  for (const layout of MEAL_LAYOUT) {
    const targetKcal = Math.round(macros.calories * layout.share);
    const targetP = macros.proteinG * layout.share;
    const targetC = macros.carbsG * layout.share;
    const targetF = macros.fatG * layout.share;

    const planned: PlannedFood[] = [];

    // ---- protein anchor ----
    const proteinFood = firstUsable(PROTEIN_ANCHORS[layout.key], p, dayIndex);
    if (proteinFood) {
      const perG = proteinFood.per100.protein / 100;
      let grams = perG > 0.02 ? targetP / perG : proteinFood.servingG;
      grams = clamp(grams, proteinFood.servingG * 0.4, proteinFood.servingG * 2.2);
      planned.push(toPlanned(proteinFood, snap(grams, proteinFood.id === 'whey' ? 5 : 10)));
    }

    // top-up protein if the anchor could not carry the meal
    let cur = totalsOf(planned);
    if (cur.protein < targetP * 0.8) {
      const extra = firstUsable(
        layout.key === 'snack' ? ['whey', 'greek_yogurt', 'curd', 'roasted_chana'] : ['egg_whites', 'greek_yogurt', 'curd', 'tofu', 'lentils', 'moong_dal'],
        p,
        dayIndex + 1,
      );
      if (extra && !planned.some((x) => x.foodId === extra.id)) {
        const need = targetP - cur.protein;
        const perG = extra.per100.protein / 100;
        const grams = clamp(perG > 0 ? need / perG : extra.servingG, extra.servingG * 0.3, extra.servingG * 1.6);
        planned.push(toPlanned(extra, snap(grams, 10)));
        cur = totalsOf(planned);
      }
    }

    // ---- carb anchor ----
    const carbFood = firstUsable(CARB_ANCHORS[layout.key], p, dayIndex);
    if (carbFood) {
      const needC = Math.max(0, targetC - cur.carbs);
      const perG = carbFood.per100.carbs / 100;
      let grams = perG > 0.02 ? needC / perG : carbFood.servingG;
      grams = clamp(grams, carbFood.servingG * 0.35, carbFood.servingG * 2.2);
      planned.push(toPlanned(carbFood, snap(grams, 10)));
      cur = totalsOf(planned);
    }

    // ---- vegetables for volume + fibre (lunch & dinner) ----
    if (layout.key === 'lunch' || layout.key === 'dinner') {
      const veg = firstUsable(['mixed_veg', 'broccoli', 'spinach', 'cauliflower', 'salad'], p, dayIndex);
      if (veg) {
        planned.push(toPlanned(veg, veg.servingG));
        cur = totalsOf(planned);
      }
      if (layout.key === 'lunch') {
        const salad = firstUsable(['salad', 'carrot', 'cucumber' in FOOD_BY_ID ? 'cucumber' : 'salad'], p, dayIndex + 2);
        if (salad && !planned.some((x) => x.foodId === salad.id)) {
          planned.push(toPlanned(salad, 100));
          cur = totalsOf(planned);
        }
      }
    }

    // ---- fruit at breakfast / snack ----
    if (layout.key === 'breakfast' || layout.key === 'snack') {
      const fruit = firstUsable(['banana', 'apple', 'berries', 'papaya', 'orange', 'mango'], p, dayIndex + 1);
      if (fruit && !planned.some((x) => x.foodId === fruit.id)) {
        const needC = Math.max(0, targetC - cur.carbs);
        const perG = fruit.per100.carbs / 100;
        const grams = clamp(needC / Math.max(perG, 0.05), fruit.servingG * 0.4, fruit.servingG * 1.2);
        planned.push(toPlanned(fruit, snap(grams, 10)));
        cur = totalsOf(planned);
      }
    }

    // ---- fat topper ----
    const fatFood = firstUsable(FAT_ANCHORS[layout.key], p, dayIndex);
    if (fatFood) {
      const needF = Math.max(0, targetF - cur.fat);
      const perG = fatFood.per100.fat / 100;
      const grams = clamp(perG > 0.05 ? needF / perG : 0, fatFood.servingG * 0.3, fatFood.servingG * 1.5);
      if (grams >= 3) {
        planned.push(toPlanned(fatFood, snap(grams, fatFood.category === 'fat' && fatFood.per100.fat > 80 ? 2 : 5)));
        cur = totalsOf(planned);
      }
    }

    // ---- calorie trim / boost: nudge the carb portion ----
    const idx = planned.findIndex((x) => FOOD_BY_ID[x.foodId]?.category === 'carb');
    if (idx >= 0) {
      const diff = targetKcal - cur.kcal;
      if (Math.abs(diff) > 60) {
        const f = FOOD_BY_ID[planned[idx].foodId];
        const deltaG = (diff / Math.max(f.per100.kcal, 1)) * 100;
        const newG = clamp(planned[idx].grams + deltaG, f.servingG * 0.3, f.servingG * 2.6);
        planned[idx] = toPlanned(f, snap(newG, 10));
        cur = totalsOf(planned);
      }
    }

    meals.push({
      name: layout.name,
      timeHint: layout.timeHint,
      targetKcal,
      foods: planned,
      totals: cur,
    });
  }

  const dayTotals = totalsOf(meals.flatMap((m) => m.foods));

  const tips: string[] = [
    `Hit ${macros.proteinG} g protein first — spread it over 4 meals (~${Math.round(macros.proteinG / 4)} g each) so muscle protein synthesis stays elevated.`,
    `Drink ${report.waterLitres} L water. Add 500 ml for every hour you train.`,
    'Eat the protein and vegetables on your plate before the carbs — it flattens the glucose curve.',
    'Keep dinner 2–3 hours before bed for deeper sleep and better recovery.',
    p.goal === 'build_muscle'
      ? 'On training days put most carbs in the meal before and after your workout.'
      : 'On rest days you can pull ~150 kcal of carbs out; keep protein identical.',
    'Weigh your food for 2 weeks to calibrate your eyes. After that, portion estimates work fine.',
    `Fibre target: ${macros.fibreG} g/day — that is roughly 4 servings of veg plus 2 fruits.`,
  ];
  if (p.diet === 'vegan')
    tips.push('Vegan: combine dal + rice/roti for complete protein, and consider B12, vitamin D and algae omega-3.');
  if (p.diet === 'veg')
    tips.push('Vegetarian: paneer, curd, soya and dal carry your protein. Soya chunks are the cheapest protein per gram available.');
  if (report.bmi >= 30) tips.push('Prioritise protein and fibre at every meal — they are the two strongest satiety levers.');

  return {
    calories: macros.calories,
    macros,
    meals,
    dayTotals,
    hydrationLitres: report.waterLitres,
    tips,
    swapSuggestions: SWAPS.slice(0, 5),
    trainingDayAdjustment:
      p.goal === 'build_muscle'
        ? '+150 kcal from carbs around training (e.g. one banana + 20 g oats).'
        : p.goal === 'lose_fat'
          ? 'Keep the same calories on training days; the workout is the deficit, not extra food.'
          : 'Eat normally; add electrolytes if you sweat for over 60 minutes.',
  };
}

/** Rebuild a single meal with different foods (the "swap meal" button). */
export function reshuffleMeal(p: Profile, report: BodyReport, mealIndex: number, seed: number): Meal {
  const full = buildNutritionPlan(p, report, seed);
  return full.meals[clamp(mealIndex, 0, full.meals.length - 1)];
}

export function searchFoods(q: string, diet?: Profile['diet']): FoodItem[] {
  const s = q.toLowerCase().trim();
  return FOODS.filter((f) => (!diet || f.diet.includes(diet)) && (!s || f.name.toLowerCase().includes(s))).slice(0, 40);
}
