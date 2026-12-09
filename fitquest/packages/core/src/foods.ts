import type { DietPreference, FoodItem } from './types.js';

const F = (
  id: string,
  name: string,
  kcal: number,
  protein: number,
  carbs: number,
  fat: number,
  fibre: number,
  category: FoodItem['category'],
  diet: DietPreference[],
  servingG: number,
  mealTags: FoodItem['mealTags'],
  region: 'indian' | 'global' = 'global',
): FoodItem => ({
  id,
  name,
  per100: { kcal, protein, carbs, fat, fibre },
  category,
  diet,
  servingG,
  mealTags,
  region,
});

const VEG: DietPreference[] = ['veg', 'vegan', 'nonveg', 'eggetarian'];
const VEGAN: DietPreference[] = ['vegan', 'veg', 'nonveg', 'eggetarian'];
const DAIRY: DietPreference[] = ['veg', 'nonveg', 'eggetarian'];
const EGG: DietPreference[] = ['eggetarian', 'nonveg'];
const MEAT: DietPreference[] = ['nonveg'];

/** Values per 100 g / 100 ml, cooked where relevant. Sources: IFCT 2017 + USDA averages. */
export const FOODS: FoodItem[] = [
  // ---- proteins ----
  F('chicken_breast', 'Chicken breast (grilled)', 165, 31, 0, 3.6, 0, 'protein', MEAT, 150, ['lunch', 'dinner']),
  F('chicken_curry', 'Chicken curry (home style)', 150, 18, 5, 6.5, 1, 'protein', MEAT, 200, ['lunch', 'dinner'], 'indian'),
  F('fish_rohu', 'Rohu / white fish curry', 120, 17, 4, 4, 0.6, 'protein', MEAT, 150, ['lunch', 'dinner'], 'indian'),
  F('salmon', 'Salmon (baked)', 208, 20, 0, 13, 0, 'protein', MEAT, 150, ['lunch', 'dinner']),
  F('tuna', 'Tuna (canned in water)', 116, 26, 0, 1, 0, 'protein', MEAT, 100, ['lunch', 'snack']),
  F('eggs', 'Whole eggs (boiled)', 155, 13, 1.1, 11, 0, 'protein', EGG, 100, ['breakfast', 'snack']),
  F('egg_whites', 'Egg whites', 52, 11, 0.7, 0.2, 0, 'protein', EGG, 150, ['breakfast']),
  F('paneer', 'Paneer (low-fat)', 180, 18, 6, 9, 0, 'protein', DAIRY, 100, ['lunch', 'dinner'], 'indian'),
  F('tofu', 'Tofu (firm)', 144, 15, 3, 8, 1.5, 'protein', VEGAN, 150, ['lunch', 'dinner']),
  F('soya_chunks', 'Soya chunks (cooked)', 120, 18, 9, 0.5, 3, 'protein', VEGAN, 100, ['lunch', 'dinner'], 'indian'),
  F('rajma', 'Rajma / kidney beans (cooked)', 127, 8.7, 22, 0.5, 6.4, 'protein', VEGAN, 180, ['lunch', 'dinner'], 'indian'),
  F('chana', 'Chana / chickpeas (cooked)', 164, 8.9, 27, 2.6, 7.6, 'protein', VEGAN, 180, ['lunch', 'dinner'], 'indian'),
  F('moong_dal', 'Moong dal (cooked)', 105, 7, 18, 0.4, 4, 'protein', VEGAN, 200, ['lunch', 'dinner'], 'indian'),
  F('toor_dal', 'Toor dal (cooked)', 118, 7, 20, 1, 4, 'protein', VEGAN, 200, ['lunch', 'dinner'], 'indian'),
  F('lentils', 'Lentils (cooked)', 116, 9, 20, 0.4, 7.9, 'protein', VEGAN, 200, ['lunch', 'dinner']),
  F('black_beans', 'Black beans (cooked)', 132, 8.9, 24, 0.5, 8.7, 'protein', VEGAN, 180, ['lunch', 'dinner']),
  F('greek_yogurt', 'Greek yoghurt (0% fat)', 59, 10, 3.6, 0.4, 0, 'dairy', DAIRY, 170, ['breakfast', 'snack']),
  F('curd', 'Curd / dahi (toned milk)', 60, 3.5, 4.7, 3, 0, 'dairy', DAIRY, 200, ['breakfast', 'lunch', 'snack'], 'indian'),
  F('milk_toned', 'Milk (toned, 3% fat)', 60, 3.2, 4.8, 3, 0, 'dairy', DAIRY, 250, ['breakfast', 'snack'], 'indian'),
  F('whey', 'Whey protein isolate', 370, 80, 8, 3, 0, 'protein', DAIRY, 30, ['snack', 'breakfast']),
  F('peanut_butter', 'Peanut butter (no sugar)', 588, 25, 20, 50, 6, 'fat', VEGAN, 20, ['breakfast', 'snack']),

  // ---- carbs ----
  F('rice_cooked', 'Rice (cooked, white)', 130, 2.7, 28, 0.3, 0.4, 'carb', VEGAN, 200, ['lunch', 'dinner']),
  F('brown_rice', 'Brown rice (cooked)', 123, 2.7, 26, 1, 1.6, 'carb', VEGAN, 200, ['lunch', 'dinner']),
  F('roti', 'Whole-wheat roti / chapati', 264, 9, 46, 4, 8, 'carb', VEGAN, 40, ['lunch', 'dinner'], 'indian'),
  F('oats', 'Oats (dry rolled)', 379, 13, 67, 6.5, 10, 'carb', VEGAN, 60, ['breakfast']),
  F('poha', 'Poha (cooked with veg)', 130, 2.6, 24, 3, 1.4, 'carb', VEGAN, 200, ['breakfast'], 'indian'),
  F('upma', 'Upma (rava, cooked)', 145, 3.5, 22, 5, 2, 'carb', VEGAN, 200, ['breakfast'], 'indian'),
  F('idli', 'Idli (steamed)', 128, 4, 25, 0.6, 2, 'carb', VEGAN, 120, ['breakfast'], 'indian'),
  F('dosa', 'Plain dosa', 168, 4, 28, 4.5, 1.6, 'carb', VEGAN, 100, ['breakfast', 'dinner'], 'indian'),
  F('whole_bread', 'Whole-wheat bread', 247, 13, 41, 3.4, 7, 'carb', VEGAN, 60, ['breakfast', 'snack']),
  F('pasta', 'Whole-wheat pasta (cooked)', 149, 6, 30, 1, 4, 'carb', VEGAN, 200, ['lunch', 'dinner']),
  F('quinoa', 'Quinoa (cooked)', 120, 4.4, 21, 1.9, 2.8, 'carb', VEGAN, 180, ['lunch', 'dinner']),
  F('sweet_potato', 'Sweet potato (boiled)', 86, 1.6, 20, 0.1, 3, 'carb', VEGAN, 200, ['lunch', 'dinner', 'snack']),
  F('potato', 'Potato (boiled)', 87, 1.9, 20, 0.1, 1.8, 'carb', VEGAN, 200, ['lunch', 'dinner']),
  F('banana', 'Banana', 89, 1.1, 23, 0.3, 2.6, 'fruit', VEGAN, 120, ['breakfast', 'snack']),
  F('apple', 'Apple', 52, 0.3, 14, 0.2, 2.4, 'fruit', VEGAN, 180, ['snack']),
  F('orange', 'Orange', 47, 0.9, 12, 0.1, 2.4, 'fruit', VEGAN, 150, ['snack', 'breakfast']),
  F('papaya', 'Papaya', 43, 0.5, 11, 0.3, 1.7, 'fruit', VEGAN, 200, ['breakfast', 'snack'], 'indian'),
  F('berries', 'Mixed berries', 57, 0.7, 14, 0.3, 4, 'fruit', VEGAN, 120, ['breakfast', 'snack']),
  F('mango', 'Mango', 60, 0.8, 15, 0.4, 1.6, 'fruit', VEGAN, 150, ['snack'], 'indian'),
  F('dates', 'Dates (dried)', 282, 2.5, 75, 0.4, 8, 'fruit', VEGAN, 30, ['snack'], 'indian'),

  // ---- fats / nuts ----
  F('almonds', 'Almonds', 579, 21, 22, 50, 12.5, 'fat', VEGAN, 25, ['snack', 'breakfast']),
  F('walnuts', 'Walnuts', 654, 15, 14, 65, 6.7, 'fat', VEGAN, 20, ['snack']),
  F('peanuts', 'Roasted peanuts', 585, 26, 21, 49, 8, 'fat', VEGAN, 30, ['snack'], 'indian'),
  F('chia', 'Chia seeds', 486, 17, 42, 31, 34, 'fat', VEGAN, 15, ['breakfast', 'snack']),
  F('flax', 'Flax seeds (ground)', 534, 18, 29, 42, 27, 'fat', VEGAN, 15, ['breakfast']),
  F('olive_oil', 'Olive oil', 884, 0, 0, 100, 0, 'fat', VEGAN, 10, ['lunch', 'dinner']),
  F('ghee', 'Ghee', 900, 0, 0, 100, 0, 'fat', DAIRY, 8, ['lunch', 'dinner'], 'indian'),
  F('avocado', 'Avocado', 160, 2, 9, 15, 7, 'fat', VEGAN, 80, ['breakfast', 'lunch']),

  // ---- veg ----
  F('mixed_veg', 'Mixed vegetable sabzi', 65, 2.2, 8, 2.8, 3.2, 'veg', VEGAN, 180, ['lunch', 'dinner'], 'indian'),
  F('spinach', 'Palak / spinach (cooked)', 41, 3, 4, 1.5, 2.4, 'veg', VEGAN, 150, ['lunch', 'dinner'], 'indian'),
  F('broccoli', 'Broccoli (steamed)', 35, 2.4, 7, 0.4, 3.3, 'veg', VEGAN, 150, ['lunch', 'dinner']),
  F('salad', 'Cucumber-tomato-onion salad', 25, 1, 5, 0.2, 1.8, 'veg', VEGAN, 150, ['lunch', 'dinner']),
  F('carrot', 'Carrot (raw)', 41, 0.9, 10, 0.2, 2.8, 'veg', VEGAN, 100, ['snack', 'lunch']),
  F('bell_pepper', 'Bell pepper', 31, 1, 6, 0.3, 2.1, 'veg', VEGAN, 100, ['lunch', 'dinner']),
  F('cauliflower', 'Cauliflower (cooked)', 35, 2.5, 6, 0.5, 2.9, 'veg', VEGAN, 150, ['lunch', 'dinner']),

  // ---- snacks / drinks ----
  F('sprouts', 'Moong sprouts (raw)', 30, 3, 5, 0.2, 1.8, 'snack', VEGAN, 120, ['snack', 'breakfast'], 'indian'),
  F('roasted_chana', 'Roasted chana', 364, 20, 58, 6, 12, 'snack', VEGAN, 40, ['snack'], 'indian'),
  F('makhana', 'Roasted makhana (fox nuts)', 347, 9.7, 77, 0.5, 6, 'snack', VEGAN, 30, ['snack'], 'indian'),
  F('protein_bar', 'Protein bar', 350, 30, 35, 10, 6, 'snack', DAIRY, 60, ['snack']),
  F('dark_choc', 'Dark chocolate 85%', 592, 10, 22, 46, 12, 'snack', VEGAN, 15, ['snack']),
  F('buttermilk', 'Chaas / buttermilk', 40, 3.3, 4.8, 0.9, 0, 'drink', DAIRY, 250, ['lunch', 'snack'], 'indian'),
  F('coconut_water', 'Coconut water', 19, 0.7, 3.7, 0.2, 1.1, 'drink', VEGAN, 250, ['snack']),
  F('black_coffee', 'Black coffee', 2, 0.1, 0, 0, 0, 'drink', VEGAN, 200, ['breakfast', 'snack']),
];

export const FOOD_BY_ID: Record<string, FoodItem> = Object.fromEntries(FOODS.map((f) => [f.id, f]));

export function foodsFor(diet: DietPreference, meal: 'breakfast' | 'lunch' | 'dinner' | 'snack') {
  return FOODS.filter((f) => f.diet.includes(diet) && f.mealTags.includes(meal));
}

export const SWAPS: { from: string; to: string; why: string }[] = [
  { from: 'White rice', to: 'Brown rice or half rice + double sabzi', why: 'More fibre, steadier blood sugar, same calories.' },
  { from: 'Sugary cereal', to: 'Oats + whey / curd + fruit', why: 'Triples the protein and kills the 11 am crash.' },
  { from: 'Fruit juice', to: 'Whole fruit', why: 'Keeps the fibre, cuts the sugar spike.' },
  { from: 'Deep-fried samosa', to: 'Roasted chana or makhana', why: 'Same crunch, a third of the calories, plus protein.' },
  { from: 'Full-fat paneer', to: 'Low-fat paneer or tofu', why: 'Same protein for ~40% fewer calories.' },
  { from: 'Creamy pasta sauce', to: 'Tomato-based sauce + chicken/tofu', why: 'Cuts 200+ kcal per bowl and adds protein.' },
  { from: 'Sweetened chai ×4', to: 'Chai with less sugar, or black coffee', why: 'Saves 200–300 kcal a day without feeling deprived.' },
];
