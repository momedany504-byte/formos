import { describe, it, expect } from 'vitest';
import {
  mifflinBmr,
  katchBmr,
  bmr,
  adaptiveTdee,
  proteinTarget,
  goalVolumeBias,
  isoMacroSwaps,
  shoppingList,
  PROTEIN_DEFAULT_G_PER_KG,
  type WeightPoint,
} from './nutritionEngine';
import type { FoodLocal } from '../types';

describe('BMR formulas', () => {
  it('Mifflin male 80kg/180cm/25y → 1805', () => {
    expect(mifflinBmr({ sex: 'male', weightKg: 80, heightCm: 180, ageYears: 25 })).toBe(1805);
  });
  it('Mifflin female 60kg/165cm/30y → 1320.25', () => {
    expect(mifflinBmr({ sex: 'female', weightKg: 60, heightCm: 165, ageYears: 30 })).toBeCloseTo(1320.25);
  });
  it('Katch-McArdle LBM 60 → 1666', () => {
    expect(katchBmr(60)).toBe(1666);
  });
  it('uses Katch when BF% known', () => {
    const r = bmr({ sex: 'male', weightKg: 80, heightCm: 180, ageYears: 25, bfPct: 25, activity: 1.4 });
    expect(r.used).toBe('katch');
    expect(r.katch).toBeCloseTo(80 * 0.75 * 21.6 + 370);
  });
  it('falls back to Mifflin without BF%', () => {
    const r = bmr({ sex: 'male', weightKg: 80, heightCm: 180, ageYears: 25, activity: 1.4 });
    expect(r.used).toBe('mifflin');
    expect(r.katch).toBeNull();
  });
});

describe('adaptiveTdee', () => {
  // First 7 days at 80.0 kg, last 7 days at 79.3 kg → −0.7 kg/week.
  const pts: WeightPoint[] = Array.from({ length: 14 }, (_, i) => ({
    dateISO: new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10),
    weightKg: i < 7 ? 80 : 79.3,
  }));

  it('collecting state under 14 days', () => {
    const r = adaptiveTdee(pts.slice(0, 10), 2000);
    expect(r.state).toBe('collecting');
    expect(r.tdeeEstimate).toBeNull();
  });

  it('ready at 14+ days with damping α=0.5', () => {
    const r = adaptiveTdee(pts, 2200);
    expect(r.state).toBe('ready');
    // Losing 0.7 kg/week → implied = (−0.7×7700)/7 = −770 → estimate = 2200 + 0.5×(−770) = 1815
    expect(r.tdeeEstimate).toBe(1815);
    expect(r.weeklyDeltaKg).toBe(-0.7);
  });

  it('stable weight keeps estimate', () => {
    const stable: WeightPoint[] = Array.from({ length: 15 }, (_, i) => ({
      dateISO: new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10),
      weightKg: 80,
    }));
    const r = adaptiveTdee(stable, 2400);
    expect(r.tdeeEstimate).toBe(2400);
  });
});

describe('protein', () => {
  it('default 1.8 g/kg', () => {
    expect(proteinTarget(80)).toBe(144);
    expect(PROTEIN_DEFAULT_G_PER_KG).toBe(1.8);
  });
});

describe('goal-coupled volume', () => {
  it('cut → MEV–MAV, maintain → MAV, bulk → MRV-leaning', () => {
    expect(goalVolumeBias('cut')).toBe('mev_mav');
    expect(goalVolumeBias('maintain')).toBe('mav');
    expect(goalVolumeBias('bulk')).toBe('mav_mrv');
  });
});

const FOODS: FoodLocal[] = [
  { id: 'chicken', name: { ar: 'فراخ', en: 'Chicken' }, per100g: { kcal: 165, proteinG: 31, carbsG: 0, fatG: 3.6 }, budgetTier: 2, source: 'usda' },
  { id: 'tuna', name: { ar: 'تونة', en: 'Tuna' }, per100g: { kcal: 116, proteinG: 26, carbsG: 0, fatG: 1 }, budgetTier: 3, source: 'usda' },
  { id: 'rice', name: { ar: 'أرز', en: 'Rice' }, per100g: { kcal: 130, proteinG: 2.7, carbsG: 28, fatG: 0.3 }, budgetTier: 1, source: 'usda' },
  { id: 'eggs', name: { ar: 'بيض', en: 'Eggs' }, per100g: { kcal: 143, proteinG: 13, carbsG: 0.7, fatG: 9.5 }, budgetTier: 1, source: 'usda' },
];

describe('isoMacroSwaps', () => {
  const meal = { kcal: 300, proteinG: 30, carbsG: 5, fatG: 10 };

  it('respects ±5% kcal and ±3g protein tolerance', () => {
    const swaps = isoMacroSwaps(meal, FOODS, 1);
    for (const s of swaps) {
      expect(Math.abs(s.kcal - meal.kcal)).toBeLessThanOrEqual(meal.kcal * 0.05 + 0.001);
      expect(Math.abs(s.proteinG - meal.proteinG)).toBeLessThanOrEqual(3);
    }
  });

  it('filters by budget tier', () => {
    const tier2 = isoMacroSwaps(meal, FOODS, 2);
    expect(tier2.every((s) => s.food.budgetTier === 2)).toBe(true);
    const tier3 = isoMacroSwaps(meal, FOODS, 3);
    expect(tier3.every((s) => s.food.budgetTier === 3)).toBe(true);
  });

  it('excludes listed foods', () => {
    const swaps = isoMacroSwaps(meal, FOODS, null, ['eggs', 'rice', 'chicken']);
    expect(swaps.every((s) => s.food.id === 'tuna')).toBe(true);
  });

  it('recomputes grams', () => {
    const swaps = isoMacroSwaps(meal, FOODS, 2);
    if (swaps.length) {
      const s = swaps[0];
      expect(s.grams).toBeGreaterThan(0);
      expect(s.grams % 5).toBe(0); // rounded to 5g steps
    }
  });
});

describe('shoppingList', () => {
  it('aggregates grams per food', () => {
    const list = shoppingList([
      { food: FOODS[0], grams: 100 },
      { food: FOODS[0], grams: 150 },
      { food: FOODS[2], grams: 200 },
    ]);
    expect(list.find((l) => l.foodId === 'chicken')!.grams).toBe(250);
    expect(list.find((l) => l.foodId === 'rice')!.grams).toBe(200);
  });
});