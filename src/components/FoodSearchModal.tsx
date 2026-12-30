// Unified Live Food Search modal (§3) — filter tabs, parallel OFF + USDA
// search, thumbnails with Lucide fallback, dir="ltr" macros, quantity
// selector, cache-on-use, and "+ Custom Food" saved locally.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Image, Package, FlaskConical, Monitor, UserPlus, Plus, Search, X, RefreshCw } from 'lucide-react';
import { useLang } from '../i18n/useLang';
import { searchFoods, saveCustomFood, listCachedFoods, type SearchFood } from '../services/foodSearch';
import type { Meal } from '../types';
import { useDebounce } from '../services/useDebounce';

type Tab = 'all' | 'off' | 'usda' | 'my' | 'custom';

const TAB_LABELS: Record<Tab, 'food.tab.all' | 'food.tab.products' | 'food.tab.raw' | 'food.tab.my' | 'food.tab.custom'> = {
  all: 'food.tab.all',
  off: 'food.tab.products',
  usda: 'food.tab.raw',
  my: 'food.tab.my',
  custom: 'food.tab.custom',
};

const SOURCE_ICON: Record<string, typeof Image> = {
  off: Package,
  usda: FlaskConical,
  custom: UserPlus,
  local: Monitor,
};

export interface FoodSearchModalProps {
  open: boolean;
  onClose: () => void;
  onAdd: (food: SearchFood, grams: number, meal: Meal) => void;
  defaultMeal: Meal;
}

export function FoodSearchModal({ open, onClose, onAdd, defaultMeal }: FoodSearchModalProps) {
  const { t, lang, fmt } = useLang();
  const [tab, setTab] = useState<Tab>('all');
  const [query, setQuery] = useState('');
  const [grams, setGrams] = useState<Record<string, number>>({});
  const [meal] = useState<Meal>(defaultMeal);
  const [custom, setCustom] = useState({ nameAr: '', nameEn: '', brand: '', kcal: '', protein: '', carbs: '', fat: '' });
  const [myFoods, setMyFoods] = useState<SearchFood[]>([]);
  const [results, setResults] = useState<SearchFood[]>([]);
  const [loading, setLoading] = useState(false);
  const [addedId, setAddedId] = useState<string | null>(null);
  const queryRef = useRef(query);

  useEffect(() => {
    queryRef.current = query;
  }, [query]);

  const runSearch = useCallback(async (q: string) => {
    if (!q.trim()) { setResults([]); return; }
    setLoading(true);
    try {
      const all = await searchFoods({ query: q, pageSize: 20 });
      let filtered = all;
      if (tab === 'off') filtered = all.filter((f) => f.source === 'off');
      else if (tab === 'usda') filtered = all.filter((f) => f.source === 'usda');
      setResults(filtered);
    } finally {
      setLoading(false);
    }
  }, [tab]);

  const debounced = useDebounce(runSearch, 150);

  useEffect(() => {
    if (tab !== 'my') return;
    void listCachedFoods().then(setMyFoods);
  }, [tab]);

  useEffect(() => {
    if (!open) return;
    setGrams({});
    setAddedId(null);
    if (tab === 'all' || tab === 'off' || tab === 'usda') debounced(queryRef.current);
    return () => { /* noop */ };
  }, [open, tab, debounced, queryRef.current]);

  if (!open) return null;

  const handleAdd = (food: SearchFood) => {
    const g = grams[food.id] || 100;
    onAdd(food, g, meal);
    setAddedId(food.id);
    setTimeout(() => setAddedId(null), 1200);
  };

  const handleCustomSave = async () => {
    const saved = await saveCustomFood({
      name: { ar: custom.nameAr || custom.nameEn, en: custom.nameEn || custom.nameAr },
      brand: custom.brand || undefined,
      per100g: {
        kcal: Number(custom.kcal) || 0,
        proteinG: Number(custom.protein) || 0,
        carbsG: Number(custom.carbs) || 0,
        fat: Number(custom.fat) || 0,
      },
    });
    setMyFoods((prev) => [saved, ...prev]);
    setCustom({ nameAr: '', nameEn: '', brand: '', kcal: '', protein: '', carbs: '', fat: '' });
    handleAdd(saved);
  };

  const chips = () => {
    if (tab === 'my') return myFoods;
    if (tab === 'custom') return [];
    return results;
  };

  return (
    <>
      <div className="fixed inset-0 z-[50] bg-black/55 backdrop-blur-sm" onClick={onClose} />
      <div
        className="fixed z-[51] top-1/2 left-1/2 translate-x-[-50%] translate-y-[-50%] w-full max-w-2xl p-1"
        style={{
          background: 'var(--elevated)',
          border: '1px solid var(--border)',
          borderRadius: 16,
          boxShadow: '0 25px 50px -12px rgba(0,0,0,0.6)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        <div className="row" style={{ justifyContent: 'space-between', padding: '0.75rem 1rem', borderBottom: '1px solid var(--border)' }}>
          <h2 style={{ fontSize: '1rem', fontWeight: 800 }}>{t('dashboard.addFoodModal')}</h2>
          <button className="btn-icon" onClick={onClose}><X size={18} /></button>
        </div>

        <div style={{ padding: '0.75rem 1rem', borderBottom: '1px solid var(--border)', display: 'flex', gap: 6, overflowX: 'auto', scrollbarWidth: 'none' }}>
          {(['all', 'off', 'usda', 'my', 'custom'] as Tab[]).map((tKey) => (
            <button
              key={tKey}
              className={`chip ${tab === tKey ? (lang === 'ar' ? 'chip-warn' : 'chip-data') : ''}`}
              style={{ flexShrink: 0, height: 32, padding: '0 0.75rem', fontSize: '0.75rem', background: tab === tKey ? 'var(--surface)' : 'transparent' }}
              onClick={() => { setTab(tKey); if (tKey !== 'custom') setGrams({}); }}
            >
              {tab === 'custom' ? <Plus size={14} style={{ marginInlineEnd: 4 }} /> : null}
              <span dir="auto">{t(TAB_LABELS[tKey])}</span>
            </button>
          ))}
        </div>

        <div style={{ padding: '0.75rem 1rem', borderBottom: '1px solid var(--border)' }}>
          <div className="row" style={{ gap: 6 }}>
            <input
              className="num grow"
              placeholder={t('food.search')}
              value={query}
              onChange={(e) => { setQuery(e.target.value); debounced(e.target.value); }}
              style={{ padding: '0.5rem 0.85rem' }}
            />
            {loading && <RefreshCw size={16} style={{ color: 'var(--accent-data)', animation: 'spin 1s linear infinite' }} />}
          </div>
          {tab === 'all' && query.trim() && results.length === 0 && !loading && (
            <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: 4 }}>{t('errors.generic')}</p>
          )}
        </div>

        <div style={{ padding: '0.75rem 1rem', overflowY: 'auto', maxHeight: 460, display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10 }}>
          {tab === 'custom' ? (
            <div style={{ gridColumn: '1 / -1', display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                <input className="num grow" placeholder={`${t('food.custom.name')} (${t('common.arabic')})`} value={custom.nameAr} onChange={(e) => setCustom({ ...custom, nameAr: e.target.value })} />
                <input className="num grow" placeholder={`${t('food.custom.name')} (${t('common.english')})`} value={custom.nameEn} onChange={(e) => setCustom({ ...custom, nameEn: e.target.value })} />
                <input className="num grow" placeholder={t('food.custom.brand')} value={custom.brand} onChange={(e) => setCustom({ ...custom, brand: e.target.value })} />
              </div>
              <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                <input className="num" placeholder="kcal" value={custom.kcal} onChange={(e) => setCustom({ ...custom, kcal: e.target.value })} style={{ flex: 1 }} />
                <input className="num" placeholder="P" value={custom.protein} onChange={(e) => setCustom({ ...custom, protein: e.target.value })} style={{ flex: 1 }} />
                <input className="num" placeholder="C" value={custom.carbs} onChange={(e) => setCustom({ ...custom, carbs: e.target.value })} style={{ flex: 1 }} />
                <input className="num" placeholder="F" value={custom.fat} onChange={(e) => setCustom({ ...custom, fat: e.target.value })} style={{ flex: 1 }} />
              </div>
              <button className="btn-primary" onClick={handleCustomSave} style={{ width: '100%', height: 40 }}>{t('food.custom.save')}</button>
            </div>
          ) : chips().length === 0 ? (
            <div style={{ gridColumn: '1 / -1', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '3rem 1rem', color: 'var(--text-muted)' }}>
              {tab === 'my' ? <UserPlus size={32} style={{ opacity: 0.4 }} /> : <Search size={32} style={{ opacity: 0.4 }} />}
              <p style={{ marginTop: 6, fontSize: '0.8rem' }}>{tab === 'my' ? t('dashboard.empty') : 'لا توجد نتائج'}</p>
            </div>
          ) : (
            chips().map((food) => (
              <div key={food.id} className="card stack" style={{ gap: 6, padding: '0.6rem', position: 'relative' }}>
                <div style={{ aspectRatio: '1 / 1', background: 'var(--bg-oled)', border: '1px solid var(--border)', borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                  {(() => { const Icon = SOURCE_ICON[food.source]; return food.image ? <img src={food.image} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <Icon size={24} style={{ color: 'var(--text-muted)', opacity: 0.5 }} />; })()}
                </div>
                <div className="stack" style={{ gap: 2 }}>
                  <div className="row" style={{ justifyContent: 'space-between' }}>
                    <strong style={{ fontSize: '0.8rem' }} className="cell-wrap">{food.name[lang] || food.name.en || food.name.ar}</strong>
                    <span className={`chip ${food.source === 'usda' ? 'chip-data' : 'chip-warn'}`} style={{ fontSize: '0.65rem' }}>{food.source === 'usda' ? 'USDA' : t('food.source.off')}</span>
                  </div>
                  {food.brand && <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>{food.brand}</span>}
                  <span dir="ltr" className="num-ratio" style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                    {t('food.per100g')}: {fmt(Math.round(food.per100g.kcal))} kcal · P{food.per100g.proteinG} · C{food.per100g.carbsG} · F{food.per100g.fat}
                  </span>
                  <div className="row" style={{ gap: 6, alignItems: 'center' }}>
                    <input className="num" type="number" min="1" value={grams[food.id] ?? 100} onChange={(e) => setGrams({ ...grams, [food.id]: Number(e.target.value) || 100 })} style={{ width: 60 }} />
                    <span className="num" style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{t('food.grams')}</span>
                    <button className="btn-primary btn-sm" disabled={addedId === food.id} onClick={() => handleAdd(food)} style={{ height: 32, padding: '0 0.75rem', fontSize: '0.75rem' }}>
                      {addedId === food.id ? t('food.added') : t('food.add')}
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </>
  );
}