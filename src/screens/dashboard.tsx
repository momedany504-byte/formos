// Home Dashboard (§2) — MyFitnessPal / FatSecret daily diary loop.
// Top hero: Remaining Calories Ring + goal equation + macro bars.
// Desktop: 2-column balanced workspace (diary main · action cards side).
// Mobile: single stacked column. Empty state offers a one-click sample day.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Play, Droplets, Flame, Activity, ChevronRight } from 'lucide-react';
import { useLang } from '../i18n/useLang';
import { useSettings } from '../state/settingsStore';
import { useNutrition } from '../state/nutritionStore';
import { useProgram } from '../state/programStore';
import { readinessMultiplier, volumeLandmarks } from '../engines/fatigueEngine';
import { adaptiveTdee, tdee as tdeeOf, goalCalorieTarget, proteinTarget } from '../engines/nutritionEngine';
import { ReadinessRing } from '../components/ReadinessRing';
import { VolumeBar } from '../components/VolumeBar';
import musclesJson from '../data/muscles.json';
import exercisesJson from '../data/exercises.json';
import foodsJson from '../data/foods_egypt.json';
import { listCachedFoods, toFoodLocal, cacheFood, type SearchFood } from '../services/foodSearch';
import { FoodSearchModal } from '../components/FoodSearchModal';
import type { Exercise, FoodLocal, Meal, Muscle } from '../types';

const muscles = musclesJson as Muscle[];
const exercises = exercisesJson as Exercise[];
const localFoods = foodsJson as FoodLocal[];

const MEALS: Meal[] = ['breakfast', 'lunch', 'dinner', 'snack'];
const MEAL_LABEL: Record<Meal, 'dashboard.meal.breakfast' | 'dashboard.meal.lunch' | 'dashboard.meal.dinner' | 'dashboard.meal.snack'> = {
  breakfast: 'dashboard.meal.breakfast',
  lunch: 'dashboard.meal.lunch',
  dinner: 'dashboard.meal.dinner',
  snack: 'dashboard.meal.snack',
};

const SAMPLE_DAY: { foodId: string; grams: number; meal: Meal }[] = [
  { foodId: 'eggs_whole', grams: 60, meal: 'breakfast' },
  { foodId: 'ful_medames', grams: 150, meal: 'breakfast' },
  { foodId: 'baladi_bread', grams: 60, meal: 'breakfast' },
  { foodId: 'chicken_breast_frozen', grams: 150, meal: 'lunch' },
  { foodId: 'rice_white', grams: 200, meal: 'lunch' },
  { foodId: 'milk_full', grams: 240, meal: 'snack' },
];

function clamp(v: number, min = 0, max = 100) { return Math.min(max, Math.max(min, v)); }

export function Dashboard() {
  const { t, bi, fmt, lang } = useLang();
  const nav = useNavigate();
  const settings = useSettings();
  const nut = useNutrition();
  const { program } = useProgram();
  useEffect(() => {
    if (!settings.onboarded) nav('/onboarding');
  }, [settings.onboarded, nav]);

  const [openMeals, setOpenMeals] = useState<Record<Meal, boolean>>({ breakfast: true, lunch: false, dinner: false, snack: false });
  const [proLabOpen, setProLabOpen] = useState(false);
  const [foodModal, setFoodModal] = useState(false);
  const [mealForAdd, setMealForAdd] = useState<Meal>('breakfast');
  const [cachedFoods, setCachedFoods] = useState<SearchFood[]>([]);
  const [waterGoalInput, setWaterGoalInput] = useState(String(nut.waterGoalMl));
  const [weightInput, setWeightInput] = useState(String(settings.weightKg));
  const [sampleToast, setSampleToast] = useState(false);

  useEffect(() => {
    void listCachedFoods().then(setCachedFoods);
  }, []);

  const adaptive = useMemo(() => adaptiveTdee(nut.weightLog, nut.tdeeEstimate), [nut.weightLog, nut.tdeeEstimate]);
  const tdee = adaptive.state === 'ready' ? (adaptive.tdeeEstimate ?? tdeeOf({ sex: settings.sex, weightKg: settings.weightKg, heightCm: settings.heightCm, ageYears: settings.ageYears, activity: settings.activity })) : tdeeOf({ sex: settings.sex, weightKg: settings.weightKg, heightCm: settings.heightCm, ageYears: settings.ageYears, activity: settings.activity });
  const target = goalCalorieTarget(tdee, nut.goal).target;
  const proteinTargetG = proteinTarget(settings.weightKg);
  const carbsTarget = Math.round((target * 0.45) / 4);
  const fatTarget = Math.round((target * 0.25) / 9);

  const resolveFood = useCallback((id: string): FoodLocal | null => {
    const local = localFoods.find((f) => f.id === id);
    if (local) return local;
    const c = cachedFoods.find((f) => f.id === id);
    return c ? toFoodLocal(c) : null;
  }, [cachedFoods]);

  const dayItems = useMemo(
    () =>
      nut.dayPlan
        .map((d) => ({ ...d, food: resolveFood(d.foodId) }))
        .filter((d): d is { foodId: string; grams: number; meal: Meal; food: FoodLocal } => !!d.food),
    [nut.dayPlan, resolveFood],
  );

  const totals = useMemo(() => {
    const out = { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 };
    for (const d of dayItems) {
      const k = d.grams / 100;
      out.kcal += d.food.per100g.kcal * k;
      out.proteinG += d.food.per100g.proteinG * k;
      out.carbsG += d.food.per100g.carbsG * k;
      out.fatG += d.food.per100g.fatG * k;
    }
    return out;
  }, [dayItems]);

  const remaining = target - totals.kcal;

  const weekly: Record<string, number> = {};
  const prog = program as any;
  for (const day of prog?.days ?? []) {
    for (const exId of day.exercises) {
      const ex = exercises.find((e) => e.id === exId);
      for (const p of ex?.primaryMuscles ?? []) weekly[p.muscleId] = (weekly[p.muscleId] ?? 0) + (prog?.sets ?? 3);
    }
  }
  const lm = volumeLandmarks(settings.experience);

  const mealItems = (meal: Meal) => dayItems.filter((d) => d.meal === meal);
  const mealKcal = (meal: Meal) => mealItems(meal).reduce((s, d) => s + d.food.per100g.kcal * (d.grams / 100), 0);

  const addFood = async (food: SearchFood, grams: number, meal: Meal) => {
    await cacheFood(food);
    nut.addToDay({ foodId: food.id, grams, meal });
    setFoodModal(false);
  };

  const toggleMeal = (m: Meal) => setOpenMeals((prev) => ({ ...prev, [m]: !prev[m] }));
  const loadSample = () => {
    SAMPLE_DAY.forEach((s) => nut.addToDay({ foodId: s.foodId, grams: s.grams, meal: s.meal }));
    setSampleToast(true);
    setTimeout(() => setSampleToast(false), 2000);
  };

  const handleWeight = () => {
    const kg = Number(weightInput);
    if (kg > 0) { nut.logWeight(kg); settings.set({ weightKg: kg }); }
  };

  return (
    <div className="bento">
      {/* ── Hero: Remaining Calories + Macros ── */}
      <div className="hero card-glow stack" style={{ gridColumn: '1 / -1', gap: '0.75rem' }}>
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <div className="stack" style={{ gap: 4 }}>
            <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 600, letterSpacing: '0.05em', textTransform: 'uppercase' }}>{t('dashboard.title')}</span>
            <h1 style={{ fontSize: '1.4rem', fontWeight: 800, letterSpacing: '-0.02em', margin: 0 }}>
              {new Date().toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', { weekday: 'long', month: 'short', day: 'numeric' })}
            </h1>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <ReadinessRing multiplier={readinessMultiplier({ sleepQuality: 2, nutritionAdherence: 2 }).multiplier} size={72} />
            <div style={{ textAlign: 'right', direction: 'rtl' }}>
              <div className="num" style={{ fontSize: '1.25rem', fontWeight: 800 }}>{fmt(Math.max(0, remaining))}</div>
              <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>{t('dashboard.remaining')} kcal</div>
            </div>
          </div>
        </div>
        {/* Equation: الهدف - الأكل + التمرين = المتبقي (numbers isolated LTR) */}
        <div className="row" style={{ alignItems: 'center', gap: 6, fontSize: '0.78rem', color: 'var(--text-muted)' }}>
          <strong style={{ fontSize: '0.8rem' }}>{t('dashboard.goal')}</strong>
          <span dir="ltr" className="num-ratio" style={{ fontWeight: 700 }}>{fmt(target)}</span>
          <span>−</span>
          <strong>{t('dashboard.consumed')}</strong>
          <span dir="ltr" className="num-ratio" style={{ fontWeight: 700 }}>{fmt(Math.round(totals.kcal))}</span>
          <span>+</span>
          <strong>{t('dashboard.burned')}</strong>
          <span dir="ltr" className="num-ratio" style={{ fontWeight: 700 }}>{fmt(0)}</span>
          <span>=</span>
          <strong style={{ color: remaining < 0 ? 'var(--accent-error)' : 'var(--accent-ok)' }}>{t('dashboard.remaining')}</strong>
          <span dir="ltr" className="num-ratio" style={{ fontWeight: 700, color: remaining < 0 ? 'var(--accent-error)' : 'var(--accent-ok)' }}>{fmt(Math.max(0, remaining))}</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginTop: 8 }}>
          {[
            { label: t('dashboard.macro.protein'), consumed: totals.proteinG, target: proteinTargetG, accent: 'var(--accent-ok)' },
            { label: t('dashboard.macro.carbs'), consumed: totals.carbsG, target: carbsTarget, accent: 'var(--accent-data)' },
            { label: t('dashboard.macro.fat'), consumed: totals.fatG, target: fatTarget, accent: 'var(--accent-warn)' },
          ].map((m) => (
            <div key={m.label} className="stack" style={{ gap: 4 }}>
              <div className="row" style={{ justifyContent: 'space-between', fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                <span>{m.label}</span>
                <span dir="ltr" className="num-ratio" style={{ fontWeight: 700 }}>{fmt(Math.round(m.consumed))} / {fmt(m.target)} g</span>
              </div>
              <div className="segmented-band" style={{ height: 7 }}>
                <div className="segment" style={{ insetInlineStart: '0%', top: 0, bottom: 0, width: `${clamp((m.consumed / Math.max(1, m.target)) * 100)}%`, background: m.accent, opacity: 0.85 }} />
              </div>
            </div>
          ))}
        </div>
      </div>

      {nut.dayPlan.length === 0 && (
        <div className="card-glow stack" style={{ gridColumn: '1 / -1', alignItems: 'center', textAlign: 'center', padding: '3rem 1rem', gap: 8 }}>
          <Flame size={32} style={{ color: 'var(--text-muted)', opacity: 0.45 }} />
          <span style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>{t('dashboard.empty')}</span>
          <button className="btn-primary" onClick={loadSample} style={{ height: 40, padding: '0 1.5rem' }}>
            <Plus size={16} style={{ marginInlineEnd: 6 }} /> {t('dashboard.loadSample')}
          </button>
        </div>
      )}

      {/* ── Main column: Daily Food Diary ── */}
      <div className="stack" style={{ gridColumn: 'span 8', gap: '0.75rem', display: 'flex', flexDirection: 'column' }}>
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: '0.8rem', fontWeight: 800 }}>{t('dashboard.mealsTitle')}</span>
          <button className="btn-primary" style={{ height: 36, padding: '0 1rem', fontSize: '0.8rem' }} onClick={() => { setMealForAdd('breakfast'); setFoodModal(true); }}>
            <Plus size={16} style={{ marginInlineEnd: 6 }} /> {t('dashboard.addFood')}
          </button>
        </div>
        {MEALS.map((meal) => {
          const items = mealItems(meal);
          const open = openMeals[meal] ?? false;
          return (
            <div key={meal} className="card-glow stack" style={{ gap: 8 }}>
              <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <button onClick={() => toggleMeal(meal)} style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', padding: 0, font: 'inherit' }}>
                  <ChevronRight size={14} style={{ transform: open ? 'rotate(90deg)' : 'none' }} />
                  <strong style={{ fontSize: '0.85rem' }}>{t(MEAL_LABEL[meal])}</strong>
                  <span className="num-ratio" style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 700 }}>{fmt(Math.round(mealKcal(meal)))} kcal</span>
                </button>
                {items.length > 0 && (
                  <button className="btn-icon btn-danger" style={{ padding: 0 }} onClick={() => {
                    items.forEach((d) => nut.removeFromDay(d.foodId, d.meal));
                  }}>
                    {t('common.delete')}
                  </button>
                )}
              </div>
              <div style={{ display: open ? 'contents' : 'none' }}>
                {items.length === 0 && (
                  <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', padding: '1rem 0' }}>{t('dashboard.empty')}</p>
                )}
                {items.map((d) => (
                  <div key={`${d.foodId}_${d.meal}`} className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 8, padding: '4px 0', fontSize: '0.75rem' }}>
                    <div className="grow cell-wrap row" style={{ gap: 8, alignItems: 'center' }}>
                      <span style={{ fontWeight: 600 }} className="cell-wrap">{bi(d.food.name)}</span>
                      <span className={`chip ${d.food.source === 'usda' ? 'chip-data' : d.food.source === 'openfoodfacts' || d.food.source === 'custom' ? 'chip-warn' : 'chip-ok'}`} style={{ fontSize: '0.65rem' }}>
                        {d.food.source === 'usda' ? 'USDA' : d.food.source === 'custom' ? t('food.source.custom') : d.food.source === 'openfoodfacts' ? t('food.source.off') : 'محلي'}
                      </span>
                      <span dir="ltr" className="num-ratio" style={{ color: 'var(--text-muted)' }}>{fmt(Math.round(d.food.per100g.kcal * (d.grams / 100)))} kcal · P{fmt(Math.round(d.food.per100g.proteinG * (d.grams / 100)))} · C{fmt(Math.round(d.food.per100g.carbsG * (d.grams / 100)))} · F{fmt(Math.round(d.food.per100g.fatG * (d.grams / 100)))}</span>
                    </div>
                    <div className="row" style={{ gap: 6, alignItems: 'center' }}>
                      <input className="num" style={{ width: 52 }} inputMode="numeric" value={String(d.grams)} onChange={(e) => {
                        const g = Number(e.target.value);
                        if (g > 0) { nut.removeFromDay(d.foodId, d.meal); nut.addToDay({ foodId: d.foodId, grams: g, meal: d.meal }); }
                      }} />
                      <span className="num" style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{t('food.grams')}</span>
                      <button className="btn-icon btn-danger" onClick={() => nut.removeFromDay(d.foodId, d.meal)}>✕</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* ── Side column: Daily Action Cards ── */}
      <div className="stack" style={{ gridColumn: 'span 4', gap: '0.75rem' }}>
        {/* Today's Workout */}
        <div className="card-glow stack" style={{ gap: 8 }}>
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <strong style={{ fontSize: '0.85rem' }}>{t('dashboard.workout')}</strong>
            <span className={`chip ${program ? 'chip-ok' : 'chip-warn'}`} style={{ fontSize: '0.68rem' }}>{program ? 'نشط' : 'مخطط'}</span>
          </div>
          <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', margin: 0 }}>
            {program ? bi({ ar: program.nameAr, en: program.nameEn }) : t('dashboard.noSession')} · {program?.days?.length ?? 0} {t('common.day')}(s)
          </p>
          <button className="btn-primary" onClick={() => nav('/gym', { state: { dayIndex: 0 } }) } style={{ height: 40, width: '100%' }}>
            <Play size={16} style={{ marginInlineEnd: 6 }} /> {t('dashboard.startWorkout')}
          </button>
        </div>

        {/* Water Intake */}
        <div className="card-glow stack" style={{ gap: 8 }}>
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <strong style={{ fontSize: '0.85rem' }}>{t('dashboard.water')}</strong>
            <span className="num-ratio" style={{ fontSize: '0.8rem', fontWeight: 700 }}>{nut.waterMl}ml / {nut.waterGoalMl}ml</span>
          </div>
          <div className="segmented-band" style={{ height: 10 }}>
            <div className="segment" style={{ insetInlineStart: '0%', top: 0, bottom: 0, width: `${clamp((nut.waterMl / Math.max(1, nut.waterGoalMl)) * 100)}%`, background: 'var(--accent-data)', opacity: 0.85 }} />
          </div>
          <div className="row" style={{ gap: 6 }}>
            <button className="btn-primary btn-sm" onClick={() => nut.addWater(250)} style={{ flex: 1 }}><Droplets size={14} style={{ marginInlineEnd: 4 }} /> +250ml</button>
            <button className="btn-primary btn-sm" onClick={() => nut.addWater(500)} style={{ flex: 1 }}><Droplets size={14} style={{ marginInlineEnd: 4 }} /> +500ml</button>
          </div>
          <div className="row" style={{ gap: 8, marginTop: 4 }}>
            <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{t('dashboard.waterGoal')}</span>
            <input className="num" style={{ width: 70 }} inputMode="numeric" value={waterGoalInput} onChange={(e) => setWaterGoalInput(e.target.value)} />
            <button className="btn-sm" onClick={() => { const g = Number(waterGoalInput); if (g > 0) nut.setWaterGoal(g); }}>{t('common.save')}</button>
          </div>
        </div>

        {/* Weight Check-in */}
        <div className="card-glow stack" style={{ gap: 8 }}>
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <strong style={{ fontSize: '0.85rem' }}>{t('dashboard.weight')}</strong>
            <span className={`chip ${adaptive.state === 'ready' ? 'chip-ok' : 'chip-warn'}`} style={{ fontSize: '0.68rem' }}>{adaptive.state === 'ready' ? t('dashboard.recovery.ready') : t('dashboard.tdee.collecting')}</span>
          </div>
          <div className="row" style={{ gap: 6 }}>
            <input className="num" style={{ width: 70 }} inputMode="decimal" value={weightInput} onChange={(e) => setWeightInput(e.target.value)} />
            <span className="num" style={{ color: 'var(--text-muted)' }}>{t('common.kg')}</span>
            <button className="btn-primary" onClick={handleWeight} style={{ height: 36 }}>{t('common.save')}</button>
          </div>
          {adaptive.state === 'ready' && (
            <div className="row" style={{ gap: 6, fontSize: '0.72rem', color: 'var(--text-muted)' }}>
              <strong style={{ color: (adaptive.weeklyDeltaKg ?? 0) < 0 ? 'var(--accent-warn)' : 'var(--accent-ok)' }}>{(adaptive.weeklyDeltaKg ?? 0) >= 0 ? '+' : ''}{fmt(adaptive.weeklyDeltaKg ?? 0, { maximumFractionDigits: 2 })} kg/wk</strong>
              <span>{t('dashboard.weightTrend')}</span>
            </div>
          )}
          <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', margin: 0 }}>{t('nutrition.collecting')}</p>
        </div>
      </div>

      {/* ── Pro Lab (collapsible) ── */}
      <div className="card-glow stack" style={{ gridColumn: '1 / -1', gap: 8 }}>
        <button
          onClick={() => setProLabOpen((v) => !v)}
          style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', padding: 0, font: 'inherit' }}
        >
          <Activity size={14} style={{ color: 'var(--accent-data)' }} />
          <strong style={{ fontSize: '0.85rem' }}>{t('dashboard.proLab')}</strong>
        </button>
        <div style={proLabOpen ? undefined : { display: 'none' }}>
          <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
            <div style={{ minWidth: 140 }}>
              <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>{t('dashboard.readiness')}</div>
              <ReadinessRing multiplier={readinessMultiplier({ sleepQuality: 2, nutritionAdherence: 2 }).multiplier} size={56} />
            </div>
            <div style={{ minWidth: 140 }}>
              <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>{t('dashboard.recoveryPct')}</div>
              <div className="num" style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--accent-data)' }}>{Math.round(((readinessMultiplier({ sleepQuality: 2, nutritionAdherence: 2 }).multiplier - 0.8) / 0.4) * 100)}%</div>
            </div>
            <div style={{ minWidth: 140 }}>
              <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>{t('dashboard.volumeLandmarks')}</div>
              <div className="row" style={{ gap: 6, fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                <span>MEV {fmt(lm.mev)}</span> · <span>MAV {fmt(lm.mav)}</span> · <span>MRV {fmt(lm.mrv)}</span>
              </div>
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: 8, marginTop: 8 }}>
            {muscles.slice(0, 6).map((m) => (
              <VolumeBar key={m.id} muscleName={bi(m.name)} sets={weekly[m.id] ?? 0} level={settings.experience} />
            ))}
          </div>
        </div>
      </div>

      <FoodSearchModal open={foodModal} onClose={() => setFoodModal(false)} onAdd={addFood} defaultMeal={mealForAdd} />
      {sampleToast && (
        <div className="toast">{t('food.added')}</div>
      )}
    </div>
  );
}