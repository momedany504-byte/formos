// Nutrition store — day plan, tier preference, adaptive TDEE cache.

import { create } from 'zustand';
import type { Goal } from '../types';
import { adaptiveTdee, type WeightPoint } from '../engines/nutritionEngine';

export interface DayPlanItem {
  foodId: string;
  grams: number;
  meal: 'breakfast' | 'lunch' | 'dinner' | 'snack';
}

export interface NutritionState {
  tier: 1 | 2 | 3 | null;
  dayPlan: DayPlanItem[];
  weightLog: WeightPoint[];
  tdeeEstimate: number | null;
  goal: Goal;
  waterMl: number;
  waterGoalMl: number;
  setTier: (t: 1 | 2 | 3 | null) => void;
  addToDay: (item: DayPlanItem) => void;
  removeFromDay: (foodId: string, meal: DayPlanItem['meal']) => void;
  logWeight: (kg: number) => void;
  setGoal: (g: Goal) => void;
  refreshAdaptive: () => void;
  addWater: (ml: number) => void;
  setWaterGoal: (ml: number) => void;
}

const LS = 'formos-nutrition';

function loadLocal() {
  try {
    return JSON.parse(localStorage.getItem(LS) ?? '{}');
  } catch {
    return {};
  }
}

function persist(s: NutritionState) {
  localStorage.setItem(
    LS,
    JSON.stringify({ tier: s.tier, dayPlan: s.dayPlan, weightLog: s.weightLog, tdeeEstimate: s.tdeeEstimate, goal: s.goal, waterMl: s.waterMl, waterGoalMl: s.waterGoalMl }),
  );
}

export const useNutrition = create<NutritionState>((set, get) => ({
  tier: null,
  dayPlan: [],
  weightLog: [],
  tdeeEstimate: null,
  goal: 'maintain',
  waterMl: 0,
  waterGoalMl: 2000,
  ...loadLocal(),
  setTier: (t) => {
    set({ tier: t });
    persist(get());
  },
  addToDay: (item) => {
    set((s) => ({ dayPlan: [...s.dayPlan, item] }));
    persist(get());
  },
  removeFromDay: (foodId, meal) => {
    set((s) => ({ dayPlan: s.dayPlan.filter((x) => !(x.foodId === foodId && x.meal === meal)) }));
    persist(get());
  },
  logWeight: (kg) => {
    const today = new Date().toISOString().slice(0, 10);
    set((s) => ({
      weightLog: [...s.weightLog.filter((w) => w.dateISO !== today), { dateISO: today, weightKg: kg }],
    }));
    persist(get());
    get().refreshAdaptive();
  },
  setGoal: (g) => {
    set({ goal: g });
    persist(get());
  },
  refreshAdaptive: () => {
    const s = get();
    const r = adaptiveTdee(s.weightLog, s.tdeeEstimate);
    if (r.state === 'ready' && r.tdeeEstimate !== null) {
      set({ tdeeEstimate: r.tdeeEstimate });
      persist(get());
    }
  },
  addWater: (ml) => {
    set((s) => ({ waterMl: s.waterMl + ml }));
    persist(get());
  },
  setWaterGoal: (ml) => {
    set({ waterGoalMl: ml });
    persist(get());
  },
}));