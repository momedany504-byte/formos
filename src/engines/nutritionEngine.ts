// nutritionEngine — pure TS. Mifflin-St Jeor / Katch-McArdle BMR, adaptive TDEE (α=0.5,
// 14-day minimum), protein targets, goal-coupled volume, diet breaks, iso-macro swaps.

import type { FoodLocal, Goal } from '../types';

export interface Profile {
  sex: 'male' | 'female';
  weightKg: number;
  heightCm: number;
  ageYears: number;
  bfPct?: number;
  activity: number; // 1.2–1.9
}

/** Mifflin-St Jeor. Male 80/180/25 → 1805. */
export function mifflinBmr(p: Pick<Profile, 'sex' | 'weightKg' | 'heightCm' | 'ageYears'>): number {
  const base = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.ageYears;
  return p.sex === 'male' ? base + 5 : base - 161;
}

/** Katch-McArdle when BF% known. LBM 60 → 1666. */
export function katchBmr(leanMassKg: number): number {
  return 370 + 21.6 * leanMassKg;
}

export function leanMassKg(p: Profile): number | null {
  if (p.bfPct === undefined) return null;
  return p.weightKg * (1 - p.bfPct / 100);
}

export function bmr(p: Profile): { mifflin: number; katch: number | null; used: 'mifflin' | 'katch' } {
  const m = mifflinBmr(p);
  const lbm = leanMassKg(p);
  const k = lbm !== null ? katchBmr(lbm) : null;
  // Katch-McArdle preferred when BF% is known (more individualized).
  return k !== null ? { mifflin: m, katch: k, used: 'katch' } : { mifflin: m, katch: null, used: 'mifflin' };
}

export function tdee(p: Profile): number {
  return bmr(p).mifflin * p.activity; // displayed BMR feeds TDEE; katch shown alongside
}

// ---- Adaptive TDEE ----

export interface WeightPoint {
  dateISO: string;
  weightKg: number;
}

export interface AdaptiveResult {
  state: 'collecting' | 'ready';
  daysOfData: number;
  tdeeEstimate: number | null;
  weeklyDeltaKg: number | null;
}

const ALPHA = 0.5; // damping
const MIN_DAYS = 14;
const KCAL_PER_KG = 7700;

/** Weekly 7-day moving average; implied kcal/day = (Δkg/week × 7700)/7; EMA update α=0.5. */
export function adaptiveTdee(points: WeightPoint[], currentEstimate: number | null): AdaptiveResult {
  const sorted = [...points].sort((a, b) => a.dateISO.localeCompare(b.dateISO));
  const days = sorted.length;
  if (days < MIN_DAYS) {
    return { state: 'collecting', daysOfData: days, tdeeEstimate: null, weeklyDeltaKg: null };
  }
  // 7-day moving averages: first week vs last week; Δ per week between them.
  const avg = (arr: WeightPoint[]) => arr.reduce((s, p) => s + p.weightKg, 0) / arr.length;
  const firstWeek = avg(sorted.slice(0, 7));
  const lastWeek = avg(sorted.slice(-7));
  const spanDays =
    (new Date(sorted[sorted.length - 1].dateISO).getTime() - new Date(sorted[0].dateISO).getTime()) / (24 * 3600 * 1000);
  // The two 7-day windows' centers are (spanDays − 6) days apart.
  const weeksBetween = Math.max(1, Math.round((spanDays - 6) / 7));
  const weeklyDelta = (lastWeek - firstWeek) / weeksBetween;
  const implied = (weeklyDelta * KCAL_PER_KG) / 7; // kcal/day implied by the weight trend
  const base = currentEstimate ?? tdeeFromPoints(sorted);
  // Damped EMA update: TDEE_est = (1−α)·TDEE_est + α·(TDEE_est + implied), α = 0.5.
  const estimate = (1 - ALPHA) * base + ALPHA * (base + implied);
  return { state: 'ready', daysOfData: days, tdeeEstimate: Math.round(estimate), weeklyDeltaKg: Number(weeklyDelta.toFixed(2)) };
}

function tdeeFromPoints(sorted: WeightPoint[]): number {
  // Fallback when no prior estimate exists: use the latest weight with a mid activity factor.
  const w = sorted[sorted.length - 1].weightKg;
  return 1550 * (w / 75); // rough neutral; replaced as soon as data accrues
}

// ---- Protein ----

export const PROTEIN_RANGE_G_PER_KG: [number, number] = [1.62, 2.2]; // Morton 2018
export const PROTEIN_DEFAULT_G_PER_KG = 1.8;

export function proteinTarget(weightKg: number, gPerKg = PROTEIN_DEFAULT_G_PER_KG): number {
  return Math.round(weightKg * gPerKg);
}

// ---- Goal-coupled volume ----

export type VolumeBias = 'mev_mav' | 'mav' | 'mav_mrv';

export function goalVolumeBias(goal: Goal): VolumeBias {
  switch (goal) {
    case 'cut':
      return 'mev_mav'; // hold volume near MEV–MAV, expect slower progression
    case 'maintain':
      return 'mav';
    case 'bulk':
      return 'mav_mrv'; // +10–15% surplus may push toward MRV with deload vigilance
  }
}

export const SURPLUS_RANGE_PCT: [number, number] = [10, 15];
export const DEFICIT_RANGE_PCT: [number, number] = [10, 20];

export function goalCalorieTarget(tdeeKcal: number, goal: Goal): { target: number; note: string } {
  if (goal === 'bulk') {
    const pct = (SURPLUS_RANGE_PCT[0] + SURPLUS_RANGE_PCT[1]) / 2;
    return { target: Math.round(tdeeKcal * (1 + pct / 100)), note: `+${pct}%` };
  }
  if (goal === 'cut') {
    const pct = (DEFICIT_RANGE_PCT[0] + DEFICIT_RANGE_PCT[1]) / 2;
    return { target: Math.round(tdeeKcal * (1 - pct / 100)), note: `−${pct}%` };
  }
  return { target: Math.round(tdeeKcal), note: '0%' };
}

// ---- Diet breaks ----

export const DIET_BREAK_CADENCE_WEEKS: [number, number] = [4, 12];
export const DIET_BREAK_DURATION_DAYS: [number, number] = [7, 14];

export function dietBreakDue(weeksOnPlan: number): boolean {
  return weeksOnPlan >= DIET_BREAK_CADENCE_WEEKS[0];
}

// ---- Iso-macro swaps ----

export interface MealMacro {
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

export const SWAP_KCAL_TOLERANCE = 0.05; // ±5%
export const SWAP_PROTEIN_TOLERANCE_G = 3; // ±3g

export interface SwapFood {
  food: FoodLocal;
  grams: number;
  kcal: number;
  proteinG: number;
}

/** Given a meal, swap foods within the chosen budgetTier (±5% kcal, ±3g protein), recompute grams. */
export function isoMacroSwaps(
  meal: MealMacro,
  foods: FoodLocal[],
  tier: 1 | 2 | 3 | null,
  excludeIds: string[] = [],
): SwapFood[] {
  const pool = foods.filter((f) => !excludeIds.includes(f.id) && (tier === null || f.budgetTier === tier));
  const out: SwapFood[] = [];
  for (const f of pool) {
    const p = f.per100g;
    if (p.kcal <= 0) continue;
    // Solve grams so protein lands within ±3g of the meal's protein, then check kcal ±5%.
    const targetProtein = Math.max(0, meal.proteinG);
    const gramsByProtein = p.proteinG > 0 ? (targetProtein / p.proteinG) * 100 : 0;
    const gramsByKcal = (meal.kcal / p.kcal) * 100;
    // Pick the gram amount that best satisfies both constraints (protein-weighted).
    const grams = Math.round((gramsByProtein * 0.6 + gramsByKcal * 0.4) / 5) * 5;
    if (grams <= 0) continue;
    const kcal = (p.kcal * grams) / 100;
    const proteinG = (p.proteinG * grams) / 100;
    const kcalOk = Math.abs(kcal - meal.kcal) <= meal.kcal * SWAP_KCAL_TOLERANCE + 1e-9;
    const proteinOk = Math.abs(proteinG - meal.proteinG) <= SWAP_PROTEIN_TOLERANCE_G;
    if (kcalOk && proteinOk) {
      out.push({ food: f, grams, kcal: Math.round(kcal), proteinG: Number(proteinG.toFixed(1)) });
    }
  }
  // Best first: closest to the meal's kcal.
  out.sort((a, b) => Math.abs(a.kcal - meal.kcal) - Math.abs(b.kcal - meal.kcal));
  return out;
}

// ---- Carb timing guidance (static, evidence-graded copy) ----

export const CARB_TIMING = {
  totalDominates: { confidence: 'HIGH' as const },
  preWorkout: { confidence: 'MODERATE' as const, when: 'glycogen-depleted or long sessions' },
  intraWorkout: { confidence: 'LOW' as const, when: 'sessions >90min, or on cut only if performance drops' },
  anabolicWindow: { confidence: 'HIGH' as const, note: 'wide, not 30 minutes' },
};

/** Weekly shopping list: aggregate grams per tier from a day plan. */
export function shoppingList(dayFoods: { food: FoodLocal; grams: number }[]): { tier: 1 | 2 | 3; foodId: string; grams: number }[] {
  const map = new Map<string, { tier: 1 | 2 | 3; grams: number }>();
  for (const { food, grams } of dayFoods) {
    const cur = map.get(food.id);
    if (cur) cur.grams += grams;
    else map.set(food.id, { tier: food.budgetTier, grams });
  }
  return [...map.entries()].map(([foodId, v]) => ({ tier: v.tier, foodId, grams: Math.round(v.grams) }));
}