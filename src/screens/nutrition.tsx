// Nutrition Hub (§6) — tabs: daily log (BMR · adaptive TDEE · meals), live
// recipes from TheMealDB, and evidence-tiered supplements with branded search
// (Open Food Facts) + PubMed research. Everything cached on-device.
import { useEffect, useMemo, useState } from 'react';
import { Flame, BookOpen, Zap as ZapIcon, Search, Plus, RefreshCw, X } from 'lucide-react';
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
  PROTEIN_RANGE_G_PER_KG,
} from '../engines/nutritionEngine';
import { cacheFood } from '../services/foodSearch';
import { FoodSearchModal } from '../components/FoodSearchModal';
import { listRecipes, searchRecipes, getRecipe, type RecipeLight } from '../services/recipesService';
import { localSupplements, brandedSupplements, pubMedSearch, type Study } from '../services/supplementsService';
import foodsJson from '../data/foods_egypt.json';
import type { FoodLocal, Meal } from '../types';

const foods = foodsJson as FoodLocal[];
const MEALS: Meal[] = ['breakfast', 'lunch', 'dinner', 'snack'];

const POPULAR_CATEGORIES = ['Chicken', 'Beef', 'Seafood', 'Vegetarian', 'Pasta', 'Breakfast', 'Dessert'];

export function Nutrition() {
  const { t, bi, fmt, lang } = useLang();
  const settings = useSettings();
  const nut = useNutrition();
  const [tab, setTab] = useState<'today' | 'recipes' | 'supplements'>('today');
  const [weightInput, setWeightInput] = useState(String(settings.weightKg));
  const [bfInput, setBfInput] = useState(settings.bfPct !== undefined ? String(settings.bfPct) : '');
  const [foodModal, setFoodModal] = useState(false);
  const [mealForAdd, setMealForAdd] = useState<Meal>('breakfast');

  // Recipes tab state
  const [recipeQuery, setRecipeQuery] = useState('');
  const [recipes, setRecipes] = useState<RecipeLight[]>([]);
  const [recipesLoading, setRecipesLoading] = useState(false);
  const [openRecipe, setOpenRecipe] = useState<RecipeLight | null>(null);

  // Supplements tab state
  const [brandQuery, setBrandQuery] = useState('');
  const [branded, setBranded] = useState<any[]>([]);
  const [brandLoading, setBrandLoading] = useState(false);
  const [pubmedTerm, setPubmedTerm] = useState('');
  const [studies, setStudies] = useState<Study[]>([]);
  const [pubmedLoading, setPubmedLoading] = useState(false);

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

  const addFood = async (food: any, grams: number, meal: Meal) => {
    await cacheFood(food);
    nut.addToDay({ foodId: food.id, grams, meal });
    setFoodModal(false);
  };

  const handleWeight = () => {
    const kg = Number(weightInput);
    if (kg > 0) { nut.logWeight(kg); settings.set({ weightKg: kg }); }
  };

  const loadRecipes = async (q: string, category?: string) => {
    setRecipesLoading(true);
    try {
      setRecipes(q ? await searchRecipes(q) : await listRecipes(category));
    } finally {
      setRecipesLoading(false);
    }
  };

  const addRecipeToDay = async (recipe: any) => {
    const saved = await (globalThis as any).caches?.open('formos-recipes')?.match(`recipe:${recipe.id}`).then(async (r: any) => r ? await r.json() : null);
    let food: any = saved;
    if (!food) {
      food = {
        id: `recipe:${recipe.id}`,
        source: 'custom',
        name: { ar: recipe.name, en: recipe.name },
        brand: 'TheMealDB',
        per100g: { kcal: 0, proteinG: 0, carbsG: 0, fat: 0 },
      };
    }
    await cacheFood(food);
    nut.addToDay({ foodId: food.id, grams: 100, meal: 'breakfast' });
    setOpenRecipe(null);
  };

  const handlePubmed = async (term: string) => {
    setPubmedTerm(term);
    setPubmedLoading(true);
    try { setStudies(await pubMedSearch(term)); } finally { setPubmedLoading(false); }
  };

  return (
    <div className="stack" style={{ gap: '0.75rem' }}>
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
        <h1 style={{ fontSize: '1.15rem', fontWeight: 800, margin: 0 }}>{t('nutrition.title')}</h1>
        <div style={{ display: 'flex', gap: 4, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10, padding: 2 }}>
          {(['today', 'recipes', 'supplements'] as const).map((tKey) => (
            <button
              key={tKey}
              className={`chip ${tab === tKey ? (lang === 'ar' ? 'chip-warn' : 'chip-data') : ''}`}
              style={{ height: 32, padding: '0 0.75rem', fontSize: '0.75rem', background: tab === tKey ? 'var(--surface)' : 'transparent' }}
              onClick={() => setTab(tKey)}
            >
              {tKey === 'today' ? <Flame size={14} style={{ marginInlineEnd: 4 }} /> : tKey === 'recipes' ? <BookOpen size={14} style={{ marginInlineEnd: 4 }} /> : <ZapIcon size={14} style={{ marginInlineEnd: 4 }} />}
              {tKey === 'today' ? t('nutrition.meals') : tKey === 'recipes' ? t('recipes.title') : t('supplements.title')}
            </button>
          ))}
        </div>
      </div>

      {/* ── Today: log ── */}
      {tab === 'today' && (
        <>
        <div className="card stack" style={{ gap: 8 }}>
          <h2 style={{ fontSize: '0.9rem', fontWeight: 700 }}>{t('nutrition.bmr')}</h2>
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <label className="row" style={{ gap: 4 }}>
              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>BF%</span>
              <input className="num" style={{ width: 60 }} inputMode="decimal" value={bfInput} onChange={(e) => setBfInput(e.target.value)} placeholder="—" />
            </label>
            <span className="chip chip-data num">{t('nutrition.mifflin')}: {fmt(Math.round(bmrResult.mifflin))}</span>
            {bmrResult.katch !== null && (
              <span className="chip chip-ok num">{t('nutrition.katch')}: {fmt(Math.round(bmrResult.katch))}</span>
            )}
          </div>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span style={{ fontSize: '0.8rem' }}>{t('nutrition.tdee')}</span>
            <span className="chip num">{fmt(Math.round(tdeeVal))} kcal</span>
          </div>
        </div>

        <div className="card stack" style={{ gap: 8 }}>
          <h2 style={{ fontSize: '0.9rem', fontWeight: 700 }}>{t('nutrition.adaptive')}</h2>
          {adaptive.state === 'collecting' ? (
            <p style={{ fontSize: '0.78rem', color: 'var(--accent-warn)' }}>{t('nutrition.collecting')} ({fmt(adaptive.daysOfData)}/14)</p>
          ) : (
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <span className="num" style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--accent-data)' }}>{fmt(adaptive.tdeeEstimate ?? 0)} kcal</span>
              <span className="chip num" style={{ color: (adaptive.weeklyDeltaKg ?? 0) < 0 ? 'var(--accent-warn)' : 'var(--accent-ok)' }}>
                {(adaptive.weeklyDeltaKg ?? 0) >= 0 ? '+' : ''}{fmt(adaptive.weeklyDeltaKg ?? 0, { maximumFractionDigits: 2 })} kg/wk
              </span>
            </div>
          )}
          <label className="row" style={{ gap: 6 }}>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{t('onboarding.weight')}</span>
            <input className="num" style={{ width: 70 }} inputMode="decimal" value={weightInput} onChange={(e) => setWeightInput(e.target.value)} />
            <button onClick={handleWeight} style={{ fontSize: '0.72rem' }}>{t('common.save')}</button>
          </label>
        </div>

        <div className="card stack" style={{ gap: 8 }}>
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
            <span style={{ fontSize: '0.78rem' }}>{t('nutrition.protein')} ({fmt(PROTEIN_RANGE_G_PER_KG[0])}–{fmt(PROTEIN_RANGE_G_PER_KG[1])} g/kg)</span>
            <span className="chip chip-ok num">{fmt(protein)} g</span>
          </div>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span style={{ fontSize: '0.78rem' }}>{t('nutrition.adaptive')} → {calorieTarget.note}</span>
            <span className="chip num">{fmt(calorieTarget.target)} kcal</span>
          </div>
          <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{t('nutrition.dietBreak')}: {t('nutrition.dietBreakNote')} {dietBreakDue(6) ? '⚠' : ''}</p>
        </div>

        <div className="card stack" style={{ gap: 8 }}>
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 style={{ fontSize: '0.9rem', fontWeight: 700, margin: 0 }}>{t('nutrition.foods')}</h2>
            <button className="btn-primary" style={{ height: 34, padding: '0 0.9rem' }} onClick={() => { setMealForAdd('breakfast'); setFoodModal(true); }}>
              <Plus size={14} style={{ marginInlineEnd: 4 }} /> {t('dashboard.addFood')}
            </button>
          </div>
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
                  <span className="row num" style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>{fmt(Math.round(mealTotals.kcal))} kcal · P{fmt(Math.round(mealTotals.proteinG))} · C{fmt(Math.round(mealTotals.carbsG))} · F{fmt(Math.round(mealTotals.fatG))}</span>
                </div>
                {items.map((d) => {
                  const f = foods.find((x) => x.id === d.foodId);
                  if (!f) return null;
                  return (
                    <div key={`${d.foodId}_${meal}`} className="row num" style={{ justifyContent: 'space-between', fontSize: '0.75rem' }}>
                      <span className="cell-wrap">{bi(f.name)}</span>
                      <span className="row" style={{ gap: 6 }}>
                        <span>{fmt(d.grams)} g</span>
                        <button style={{ fontSize: '0.6rem', padding: '0 0.3rem' }} onClick={() => nut.removeFromDay(d.foodId, meal)}>✕</button>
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
              <span>{fmt(Math.round(dayTotals.kcal))} kcal · P{fmt(Math.round(dayTotals.proteinG))} · C{fmt(Math.round(dayTotals.carbsG))} · F{fmt(Math.round(dayTotals.fatG))}</span>
            </div>
          )}
        </div>
        </>
      )}

      {/* ── Recipes ── */}
      {tab === 'recipes' && (
        <>
        <div className="card stack" style={{ gap: 8 }}>
          <div className="row" style={{ gap: 6, alignItems: 'center' }}>
            <input className="num grow" placeholder={t('recipes.search')} value={recipeQuery} onChange={(e) => setRecipeQuery(e.target.value)} />
            <button className="btn-primary btn-sm" onClick={() => void loadRecipes(recipeQuery)} disabled={recipesLoading}>
              {recipesLoading ? <RefreshCw size={14} style={{ animation: 'spin 1s linear infinite' }} /> : <Search size={14} />}
            </button>
          </div>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap', alignItems: 'center', marginTop: 6 }}>
            {POPULAR_CATEGORIES.map((c) => (
              <button key={c} className="chip" onClick={() => void loadRecipes('', c)} style={{ cursor: 'pointer' }}>{c}</button>
            ))}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', gap: 10, marginTop: 10 }}>
            {recipes.length === 0 && !recipesLoading && (
              <p style={{ gridColumn: '1 / -1', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.8rem' }}>{t('dashboard.empty')}</p>
            )}
            {recipes.map((r) => (
              <div key={r.id} className="card stack" style={{ gap: 6, padding: '0.6rem', cursor: 'pointer' }} onClick={() => { setOpenRecipe(r); }}>
                {r.image ? <img src={r.image} alt="" style={{ width: '100%', height: 170, objectFit: 'cover', borderRadius: 10 }} /> : <BookOpen size={40} style={{ color: 'var(--text-muted)', opacity: 0.3 }} />}
                <strong style={{ fontSize: '0.85rem' }} className="cell-wrap">{r.name}</strong>
              </div>
            ))}
            {recipesLoading && <p style={{ gridColumn: '1 / -1', textAlign: 'center', color: 'var(--text-muted)' }}>{t('common.loading')}</p>}
          </div>
        </div>
        <RecipeModal open={!!openRecipe} recipe={openRecipe} onClose={() => setOpenRecipe(null)} onAdd={addRecipeToDay} />
        </>
      )}

      {/* ── Supplements ── */}
      {tab === 'supplements' && (
        <>
        <div className="card stack" style={{ gap: 8 }}>
          <h2 style={{ fontSize: '0.9rem', fontWeight: 700 }}>{t('supplements.title')}</h2>
          <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{t('nutrition.supplementsNote')}</p>
          {(['HIGH', 'MODERATE', 'LOW'] as const).map((tier) => {
            const items = localSupplements.filter((s) => s.evidence === tier);
            if (!items.length) return null;
            return (
              <div key={tier} className="stack" style={{ gap: 6 }}>
                <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ fontSize: '0.75rem', fontWeight: 700 }}>{t(`common.evidence.${tier.toLowerCase()}` as 'common.evidence.high')}</strong>
                  <span className={`chip ${tier === 'HIGH' ? 'chip-ok' : tier === 'MODERATE' ? 'chip-data' : 'chip-warn'}`}>{tier}</span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 8 }}>
                  {items.map((s) => (
                    <div key={s.id} className="card stack" style={{ gap: 6, padding: '0.75rem' }}>
                      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'start', gap: 6 }}>
                        <strong style={{ fontSize: '0.85rem' }} className="cell-wrap">{bi(s.name)}</strong>
                        <span className={`chip ${s.evidence === 'HIGH' ? 'chip-ok' : s.evidence === 'MODERATE' ? 'chip-data' : 'chip-warn'}`} style={{ fontSize: '0.65rem' }}>{s.evidence}</span>
                      </div>
                      <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }} className="cell-wrap">{lang === 'ar' ? s.summary.ar : s.summary.en}</span>
                      <details style={{ fontSize: '0.68rem', color: 'var(--text-muted)', marginTop: 6 }}>
                        <summary style={{ cursor: 'pointer', color: 'var(--accent-data)' }}>{t('supplements.pubmed')}</summary>
                        <div style={{ marginTop: 6 }}>
                          {pubmedTerm === s.id && pubmedLoading ? (
                            <p style={{ fontSize: '0.7rem' }}>{t('supplements.pubmed.loading')}</p>
                          ) : pubmedTerm === s.id ? (
                            <ul style={{ paddingInlineStart: 16, gap: 4 }}>
                              {studies.length === 0 && <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>No studies found.</p>}
                              {studies.map((st) => (
                                <li key={st.id} style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }} className="cell-wrap">
                                  {st.title} {st.date ? `— ${st.date}` : ''}
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <button
                              className="btn-sm"
                              onClick={() => { pubmedTerm === s.id ? setPubmedTerm('') : void handlePubmed(`${bi(s.name)} ${s.name.en}`); }}
                              style={{ textAlign: 'start', padding: 0, background: 'none', border: 'none', color: 'inherit', font: 'inherit' }}
                            >
                              {pubmedTerm === s.id ? 'إخفاء' : 'عرض الأبحاث'}
                            </button>
                          )}
                        </div>
                      </details>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        <div className="card stack" style={{ gap: 8 }}>
          <h2 style={{ fontSize: '0.9rem', fontWeight: 700 }}>{t('supplements.branded')}</h2>
          <div className="row" style={{ gap: 6 }}>
            <input className="num grow" placeholder="whey protein, creatine…" value={brandQuery} onChange={(e) => setBrandQuery(e.target.value)} />
            <button className="btn-primary btn-sm" onClick={() => { setBrandLoading(true); void brandedSupplements(brandQuery).then((r) => { setBranded(r); setBrandLoading(false); }); }}>
              {brandLoading ? <RefreshCw size={14} style={{ animation: 'spin 1s linear infinite' }} /> : <Search size={14} />}
            </button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', gap: 10, marginTop: 10 }}>
            {branded.length === 0 && !brandLoading && <p style={{ gridColumn: '1 / -1', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.8rem' }}>Search for a branded supplement.</p>}
            {branded.map((food) => (
              <div key={food.id} className="card stack" style={{ gap: 6, padding: '0.6rem' }}>
                <div style={{ aspectRatio: '1 / 1', background: 'var(--bg-oled)', border: '1px solid var(--border)', borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {food.image ? <img src={food.image} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <div style={{ color: 'var(--text-muted)', opacity: 0.5, fontSize: 24 }}>📦</div>}
                </div>
                <strong style={{ fontSize: '0.8rem' }} className="cell-wrap">{food.name[lang]}</strong>
                {food.brand && <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>{food.brand}</span>}
                <span dir="ltr" className="num-ratio" style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{t('food.per100g')}: {fmt(Math.round(food.per100g.kcal))} kcal · P{food.per100g.proteinG} · C{food.per100g.carbsG} · F{food.per100g.fat}</span>
                <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>{t('supplements.perScoop')} (~30g): P{fmt(Math.round(food.per100g.proteinG * 0.3))}g</span>
                <button className="btn-primary btn-sm" onClick={() => { void cacheFood(food); nut.addToDay({ foodId: food.id, grams: 30, meal: 'snack' }); }} style={{ width: '100%', height: 32, fontSize: '0.75rem' }}>{t('food.add')}</button>
              </div>
            ))}
            {brandLoading && <p style={{ gridColumn: '1 / -1', textAlign: 'center', color: 'var(--text-muted)' }}>{t('common.loading')}</p>}
          </div>
        </div>
        </>
      )}
      <FoodSearchModal open={foodModal} onClose={() => setFoodModal(false)} onAdd={addFood} defaultMeal={mealForAdd} />
    </div>
  );
}

function RecipeModal({ open, recipe, onClose, onAdd }: { open: boolean; recipe: RecipeLight | null; onClose: () => void; onAdd: (r: any) => void }) {
  const { t } = useLang();
  const [detail, setDetail] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || !recipe) { setDetail(null); return; }
    setLoading(true);
    void getRecipe(recipe.id).then((d) => { setDetail(d); setLoading(false); });
  }, [open, recipe?.id]);

  if (!open) return null;
  return (
    <>
      <div className="fixed inset-0 z-[50] bg-black/55 backdrop-blur-sm" onClick={onClose} />
      <div className="fixed z-[51] top-1/2 left-1/2 translate-x-[-50%] translate-y-[-50%] w-full max-w-lg p-1" style={{
        background: 'var(--elevated)', border: '1px solid var(--border)', borderRadius: 16, boxShadow: '0 25px 50px -12px rgba(0,0,0,0.6)', display: 'flex', flexDirection: 'column', overflow: 'hidden',
      }}>
        <div className="row" style={{ justifyContent: 'space-between', padding: '0.75rem 1rem', borderBottom: '1px solid var(--border)' }}>
          <h2 style={{ fontSize: '1rem', fontWeight: 800 }}>{t('recipes.details')}</h2>
          <button className="btn-icon" onClick={onClose}><X size={18} /></button>
        </div>
        <div style={{ padding: '0.75rem 1rem', overflowY: 'auto', maxHeight: 500, display: 'flex', flexDirection: 'column', gap: 8 }}>
          {!detail && !loading && <p style={{ textAlign: 'center', color: 'var(--text-muted)' }}>{t('common.loading')}</p>}
          {loading && <p style={{ textAlign: 'center', color: 'var(--text-muted)' }}>{t('common.loading')}</p>}
          {detail && (
            <>
              {detail.image && <img src={detail.image} alt="" style={{ width: '100%', height: 220, objectFit: 'cover', borderRadius: 12 }} />}
              <strong style={{ fontSize: '1rem' }} className="cell-wrap">{detail.name}</strong>
              {detail.category || detail.area && (
                <div className="row" style={{ gap: 8, fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                  {detail.category && <span className="chip chip-data" style={{ fontSize: '0.68rem' }}>{detail.category}</span>}
                  {detail.area && <span className="chip" style={{ fontSize: '0.68rem' }}>{detail.area}</span>}
                </div>
              )}
              <div className="stack" style={{ gap: 4 }}>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>{t('recipes.ingredients')}</span>
                {detail.ingredients.map((ing: any, i: number) => (
                  <div key={i} className="row" style={{ gap: 8, fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    <span style={{ width: 140 }} className="cell-wrap">{ing.name}</span>
                    <span>{ing.measure}</span>
                  </div>
                ))}
              </div>
              <div className="stack" style={{ gap: 4 }}>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>{t('recipes.instructions')}</span>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', lineHeight: 1.6, whiteSpace: 'pre-line' }} className="cell-wrap">{detail.instructions}</p>
              </div>
              <button className="btn-primary" onClick={() => { onAdd(detail); onClose(); }} style={{ width: '100%', height: 40 }}>{t('recipes.addToday')}</button>
            </>
          )}
        </div>
      </div>
    </>
  );
}