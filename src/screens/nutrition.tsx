// Nutrition Hub (§9.7) — BMR (both equations), adaptive TDEE with collecting state,
// goal-coupled volume, Egyptian meal plan by budget tier, iso-macro swaps, weekly
// shopping list, carb timing, supplements encyclopedia (informational only).

import { useMemo, useState } from 'react';
import { useLang } from '../i18n/useLang';
import { useSettings } from '../state/settingsStore';
import { useNutrition } from '../state/nutritionStore';
import {
  bmr,
  tdee as tdeeOf,
  adaptiveTdee,
  proteinTarget,
  goalCalorieTarget,
  dietBreakDue,
  isoMacroSwaps,
  shoppingList,
  CARB_TIMING,
  PROTEIN_RANGE_G_PER_KG,
} from '../engines/nutritionEngine';
import foodsJson from '../data/foods_egypt.json';
import supplementsJson from '../data/supplements.json';
import type { FoodLocal } from '../types';

const foods = foodsJson as FoodLocal[];
const supplements = supplementsJson as { id: string; name: { ar: string; en: string }; evidence: 'HIGH' | 'MODERATE' | 'LOW'; summary: { ar: string; en: string } }[];

const MEALS = ['breakfast', 'lunch', 'dinner', 'snack'] as const;

export function Nutrition() {
  const { t, bi, fmt, lang } = useLang();
  const settings = useSettings();
  const nut = useNutrition();
  const [tier, setTier] = useState<1 | 2 | 3 | null>(nut.tier ?? 1);
  const [swapMeal, setSwapMeal] = useState<{ kcal: number; proteinG: number; carbsG: number; fatG: number } | null>(null);
  const [weightInput, setWeightInput] = useState(String(settings.weightKg));
  const [bfInput, setBfInput] = useState(settings.bfPct !== undefined ? String(settings.bfPct) : '');

  const profile = useMemo(
    () => ({
      sex: settings.sex,
      weightKg: settings.weightKg,
      heightCm: settings.heightCm,
      ageYears: settings.ageYears,
      bfPct: bfInput === '' ? undefined : Number(bfInput),
      activity: settings.activity,
    }),
    [settings, bfInput],
  );

  const bmrResult = useMemo(() => bmr(profile), [profile]);
  const tdeeVal = useMemo(() => tdeeOf(profile), [profile]);
  const adaptive = useMemo(() => adaptiveTdee(nut.weightLog, nut.tdeeEstimate), [nut.weightLog, nut.tdeeEstimate]);
  const protein = proteinTarget(settings.weightKg);
  const calorieTarget = goalCalorieTarget(adaptive.tdeeEstimate ?? tdeeVal, nut.goal);

  const tierFoods = useMemo(() => foods.filter((f) => tier === null || f.budgetTier === tier), [tier]);

  const dayTotals = useMemo(() => {
    const totals = { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 };
    for (const item of nut.dayPlan) {
      const f = foods.find((x) => x.id === item.foodId);
      if (!f) continue;
      const k = item.grams / 100;
      totals.kcal += f.per100g.kcal * k;
      totals.proteinG += f.per100g.proteinG * k;
      totals.carbsG += f.per100g.carbsG * k;
      totals.fatG += f.per100g.fatG * k;
    }
    return totals;
  }, [nut.dayPlan]);

  const swaps = useMemo(
    () => (swapMeal ? isoMacroSwaps(swapMeal, foods, tier, nut.dayPlan.map((d) => d.foodId)) : []),
    [swapMeal, tier, nut.dayPlan],
  );

  const list = useMemo(
    () => shoppingList(nut.dayPlan.map((d) => ({ food: foods.find((f) => f.id === d.foodId)!, grams: d.grams })).filter((x) => x.food)),
    [nut.dayPlan],
  );

  const addFood = (food: FoodLocal, meal: (typeof MEALS)[number], grams = 100) => {
    nut.addToDay({ foodId: food.id, grams, meal });
  };

  return (
    <div className="stack">
      <h1 style={{ fontSize: '1.15rem', fontWeight: 800 }}>{t('nutrition.title')}</h1>

      {/* BMR card */}
      <div className="card stack">
        <h2 style={{ fontSize: '0.9rem', fontWeight: 700 }}>{t('nutrition.bmr')}</h2>
        <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
          <label className="row" style={{ gap: 4 }}>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>BF%</span>
            <input className="num" style={{ width: 60 }} inputMode="decimal" value={bfInput} onChange={(e) => setBfInput(e.target.value)} placeholder="—" />
          </label>
          <span className="chip chip-data num">
            {t('nutrition.mifflin')}: {fmt(Math.round(bmrResult.mifflin))}
          </span>
          {bmrResult.katch !== null && (
            <span className="chip chip-ok num">
              {t('nutrition.katch')}: {fmt(Math.round(bmrResult.katch))}
            </span>
          )}
        </div>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <span style={{ fontSize: '0.8rem' }}>{t('nutrition.tdee')}</span>
          <span className="chip num">{fmt(Math.round(tdeeVal))} kcal</span>
        </div>
      </div>

      {/* Adaptive TDEE */}
      <div className="card stack">
        <h2 style={{ fontSize: '0.9rem', fontWeight: 700 }}>{t('nutrition.adaptive')}</h2>
        {adaptive.state === 'collecting' ? (
          <p style={{ fontSize: '0.78rem', color: 'var(--accent-warn)' }}>
            {t('nutrition.collecting')} ({fmt(adaptive.daysOfData)}/14)
          </p>
        ) : (
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span className="num" style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--accent-data)' }}>
              {fmt(adaptive.tdeeEstimate ?? 0)} kcal
            </span>
            <span className="chip num" style={{ color: (adaptive.weeklyDeltaKg ?? 0) < 0 ? 'var(--accent-warn)' : 'var(--accent-ok)' }}>
              {(adaptive.weeklyDeltaKg ?? 0) >= 0 ? '+' : ''}
              {fmt(adaptive.weeklyDeltaKg ?? 0, { maximumFractionDigits: 2 })} kg/wk
            </span>
          </div>
        )}
        <label className="row" style={{ gap: 6 }}>
          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{t('onboarding.weight')}</span>
          <input className="num" style={{ width: 70 }} inputMode="decimal" value={weightInput} onChange={(e) => setWeightInput(e.target.value)} />
          <button
            style={{ fontSize: '0.72rem' }}
            onClick={() => {
              const kg = Number(weightInput);
              if (kg > 0) {
                nut.logWeight(kg);
                settings.set({ weightKg: kg });
              }
            }}
          >
            {t('common.save')}
          </button>
        </label>
      </div>

      {/* Goal coupling */}
      <div className="card stack">
        <h2 style={{ fontSize: '0.9rem', fontWeight: 700 }}>{t('nutrition.goalVolume')}</h2>
        <div className="row">
          {(['cut', 'maintain', 'bulk'] as const).map((g) => (
            <button key={g} className={`chip ${nut.goal === g ? 'chip-data' : ''}`} onClick={() => nut.setGoal(g)}>
              {t(`onboarding.goal.${g}` as 'onboarding.goal.cut')}
            </button>
          ))}
        </div>
        <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
          {nut.goal === 'cut' ? t('nutrition.cutNote') : nut.goal === 'maintain' ? t('nutrition.maintainNote') : t('nutrition.bulkNote')}
        </p>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <span style={{ fontSize: '0.78rem' }}>
            {t('nutrition.protein')} ({fmt(PROTEIN_RANGE_G_PER_KG[0])}–{fmt(PROTEIN_RANGE_G_PER_KG[1])} g/kg)
          </span>
          <span className="chip chip-ok num">{fmt(protein)} g</span>
        </div>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <span style={{ fontSize: '0.78rem' }}>{t('nutrition.adaptive')} → {calorieTarget.note}</span>
          <span className="chip num">{fmt(calorieTarget.target)} kcal</span>
        </div>
        <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
          {t('nutrition.dietBreak')}: {t('nutrition.dietBreakNote')}
          {dietBreakDue(6) ? ' ⚠' : ''}
        </p>
      </div>

      {/* Foods + tier */}
      <div className="card stack">
        <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <h2 style={{ fontSize: '0.9rem', fontWeight: 700 }}>{t('nutrition.foods')}</h2>
          <div className="row">
            {([1, 2, 3] as const).map((tr) => (
              <button
                key={tr}
                className={`chip ${tier === tr ? 'chip-data' : ''}`}
                onClick={() => {
                  setTier(tr);
                  nut.setTier(tr);
                }}
              >
                {t(`nutrition.tier${tr}` as 'nutrition.tier1')}
              </button>
            ))}
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 6 }}>
          {tierFoods.slice(0, 24).map((f) => (
            <div key={f.id} className="card" style={{ padding: '0.5rem' }}>
              <strong style={{ fontSize: '0.75rem' }} className="cell-wrap">
                {bi(f.name)}
              </strong>
              <div className="num" style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>
                {fmt(f.per100g.kcal)} kcal · P{fmt(f.per100g.proteinG)} · C{fmt(f.per100g.carbsG)} · F{fmt(f.per100g.fatG)}
              </div>
              <div className="row" style={{ marginTop: 4, gap: 4 }}>
                {MEALS.map((m) => (
                  <button key={m} style={{ fontSize: '0.6rem', padding: '0.1rem 0.4rem' }} onClick={() => addFood(f, m)}>
                    +{m === 'breakfast' ? '🌅' : m === 'lunch' ? '☀️' : m === 'dinner' ? '🌙' : '🍎'}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Day plan + swaps */}
      <div className="card stack">
        <h2 style={{ fontSize: '0.9rem', fontWeight: 700 }}>{t('nutrition.meals')}</h2>
        {nut.dayPlan.length === 0 && (
          <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>—</p>
        )}
        {MEALS.map((meal) => {
          const items = nut.dayPlan.filter((d) => d.meal === meal);
          if (!items.length) return null;
          const mealTotals = items.reduce(
            (acc, d) => {
              const f = foods.find((x) => x.id === d.foodId);
              if (!f) return acc;
              const k = d.grams / 100;
              return { kcal: acc.kcal + f.per100g.kcal * k, proteinG: acc.proteinG + f.per100g.proteinG * k, carbsG: acc.carbsG + f.per100g.carbsG * k, fatG: acc.fatG + f.per100g.fatG * k };
            },
            { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 },
          );
          return (
            <div key={meal} className="stack" style={{ gap: 2 }}>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <strong style={{ fontSize: '0.78rem' }}>{meal}</strong>
                <span className="row num" style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                  <span>{fmt(Math.round(mealTotals.kcal))} kcal</span>
                  <span>P{fmt(Math.round(mealTotals.proteinG))}</span>
                  <button
                    className="chip"
                    style={{ fontSize: '0.62rem', cursor: 'pointer' }}
                    onClick={() => setSwapMeal(mealTotals)}
                  >
                    {t('nutrition.swap')}
                  </button>
                </span>
              </div>
              {items.map((d) => {
                const f = foods.find((x) => x.id === d.foodId);
                if (!f) return null;
                return (
                  <div key={`${d.foodId}_${meal}`} className="row num" style={{ justifyContent: 'space-between', fontSize: '0.75rem' }}>
                    <span className="cell-wrap">{bi(f.name)}</span>
                    <span className="row" style={{ gap: 6 }}>
                      <span>{fmt(d.grams)} g</span>
                      <button style={{ fontSize: '0.6rem', padding: '0 0.3rem' }} onClick={() => nut.removeFromDay(d.foodId, meal)}>
                        ✕
                      </button>
                    </span>
                  </div>
                );
              })}
            </div>
          );
        })}
        {nut.dayPlan.length > 0 && (
          <div className="row num" style={{ justifyContent: 'space-between', borderTop: '1px solid var(--border)', paddingTop: 6, fontSize: '0.8rem' }}>
            <strong>{t('common.day')}</strong>
            <span>
              {fmt(Math.round(dayTotals.kcal))} kcal · P{fmt(Math.round(dayTotals.proteinG))} · C{fmt(Math.round(dayTotals.carbsG))} · F{fmt(Math.round(dayTotals.fatG))}
            </span>
          </div>
        )}

        {swapMeal && (
          <div className="stack" style={{ borderTop: '1px solid var(--border)', paddingTop: 6 }}>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <strong style={{ fontSize: '0.8rem' }}>{t('nutrition.swapsFor')}</strong>
              <button style={{ fontSize: '0.68rem' }} onClick={() => setSwapMeal(null)}>
                {t('common.close')}
              </button>
            </div>
            {swaps.length === 0 ? (
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{t('nutrition.noSwaps')}</p>
            ) : (
              swaps.slice(0, 6).map((s) => (
                <div key={s.food.id} className="row num" style={{ justifyContent: 'space-between', fontSize: '0.75rem' }}>
                  <span className="cell-wrap">
                    {bi(s.food.name)} <span style={{ color: 'var(--text-muted)' }}>({t(`nutrition.tier${s.food.budgetTier}` as 'nutrition.tier1')})</span>
                  </span>
                  <span className="row" style={{ gap: 6 }}>
                    <span>
                      {fmt(s.grams)}g · {fmt(s.kcal)} kcal · P{fmt(s.proteinG)}
                    </span>
                    <button
                      style={{ fontSize: '0.62rem' }}
                      onClick={() => {
                        nut.addToDay({ foodId: s.food.id, grams: s.grams, meal: 'snack' });
                        setSwapMeal(null);
                      }}
                    >
                      {t('common.add')}
                    </button>
                  </span>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Shopping list */}
      {list.length > 0 && (
        <div className="card stack">
          <h2 style={{ fontSize: '0.9rem', fontWeight: 700 }}>{t('nutrition.shopping')}</h2>
          {([1, 2, 3] as const).map((tr) => {
            const items = list.filter((l) => l.tier === tr);
            if (!items.length) return null;
            return (
              <div key={tr} className="stack" style={{ gap: 2 }}>
                <strong style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{t(`nutrition.tier${tr}` as 'nutrition.tier1')}</strong>
                {items.map((l) => {
                  const f = foods.find((x) => x.id === l.foodId);
                  return (
                    <div key={l.foodId} className="row num" style={{ justifyContent: 'space-between', fontSize: '0.75rem' }}>
                      <span>{f ? bi(f.name) : l.foodId}</span>
                      <span>{fmt(l.grams)} g</span>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      )}

      {/* Carb timing */}
      <div className="card stack">
        <h2 style={{ fontSize: '0.9rem', fontWeight: 700 }}>{t('nutrition.carbTiming')}</h2>
        <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{t('nutrition.carbTimingNote')}</p>
        <div className="row" style={{ flexWrap: 'wrap', fontSize: '0.68rem' }}>
          <span className="chip chip-ok">{CARB_TIMING.totalDominates.confidence}</span>
          <span className="chip chip-data">{CARB_TIMING.preWorkout.confidence}</span>
          <span className="chip chip-warn">{CARB_TIMING.intraWorkout.confidence}</span>
        </div>
      </div>

      {/* Supplements */}
      <div className="card stack">
        <h2 style={{ fontSize: '0.9rem', fontWeight: 700 }}>{t('nutrition.supplements')}</h2>
        <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{t('nutrition.supplementsNote')}</p>
        {supplements.map((s) => (
          <div key={s.id} className="stack" style={{ gap: 2 }}>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <strong style={{ fontSize: '0.78rem' }}>{bi(s.name)}</strong>
              <span className={`chip ${s.evidence === 'HIGH' ? 'chip-ok' : s.evidence === 'MODERATE' ? 'chip-data' : 'chip-warn'}`} style={{ fontSize: '0.62rem' }}>
                {s.evidence}
              </span>
            </div>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }} className="cell-wrap">
              {lang === 'ar' ? s.summary.ar : s.summary.en}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}