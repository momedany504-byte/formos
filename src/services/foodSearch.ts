// Unified Live Food Search (§3) — Open Food Facts (branded/packaged, incl.
// Egyptian/Arab brands, real images, barcode lookup) + USDA FoodData Central
// (lab-verified whole/raw foods), queried in parallel with debounce +
// AbortController. Selected items are cached-on-use into IndexedDB
// (assetCache → formos-assets-db) so they appear in “My Foods” and work
// 100% offline forever.
import { useCallback, useEffect, useRef, useState } from 'react';
import { assetCache, type CachedFood } from '../db/assetCache';
import type { FoodLocal } from '../types';

const OFF_SEARCH = 'https://world.openfoodfacts.org/cgi/search.pl';
const OFF_PRODUCT = (barcode: string) => `https://world.openfoodfacts.org/api/v2/product/${barcode}.json`;
const USDA_SEARCH = 'https://api.nal.usda.gov/fdc/v1/foods/search';

export interface SearchFood {
  id: string; // 'off:<barcode>' | 'usda:<fdcId>' | 'custom:<id>' | 'local:<id>'
  source: 'off' | 'usda' | 'custom' | 'local';
  name: { ar: string; en: string };
  brand?: string;
  per100g: { kcal: number; proteinG: number; carbsG: number; fat: number; fiberG?: number };
  image?: string;
  barcode?: string;
}

export interface SearchOpts {
  query: string;
  pageSize?: number;
  usdaKey?: string;
  abort?: AbortSignal;
}

function registerAbort(signal: AbortSignal, ac: AbortController): void {
  if (signal.aborted) { ac.abort(); return; }
  signal.addEventListener('abort', () => ac.abort(), { once: true });
}

/** Search Open Food Facts + USDA in parallel; merge + deduplicate results. */
export async function searchFoods(opts: SearchOpts): Promise<SearchFood[]> {
  const { query, pageSize = 20, usdaKey, abort } = opts;
  if (!query.trim()) return [];

  const usdaAc = new AbortController();
  const offAc = new AbortController();
  if (abort) { registerAbort(abort, usdaAc); registerAbort(abort, offAc); }

  const [usdaRes, offRes] = await Promise.allSettled([
    fetch(`${USDA_SEARCH}?query=${encodeURIComponent(query)}&pageSize=${pageSize}&api_key=${usdaKey ?? 'DEMO_KEY'}`, { signal: usdaAc.signal }).then((r) => r.json()),
    fetch(`${OFF_SEARCH}?search_terms=${encodeURIComponent(query)}&search_simple=1&action=process&json=1&page_size=${pageSize}`, { signal: offAc.signal }).then((r) => r.json()),
  ]);

  const out: SearchFood[] = [];
  const seen = new Set<string>();

  const push = (food: SearchFood) => {
    if (seen.has(food.id)) return;
    seen.add(food.id);
    out.push(food);
  };

  if (usdaRes.status === 'fulfilled') {
    for (const f of (usdaRes.value.foods ?? []).slice(0, pageSize)) {
      const nutrients: Record<string, number> = {};
      for (const n of f.foodNutrients ?? []) {
        const id = n.nutrientNumber ?? n.nutrient?.id;
        if (id != null) nutrients[String(id)] = Number(n.value ?? 0);
      }
      push({
        id: `usda:${f.fdcId}`,
        source: 'usda',
        name: { ar: f.description, en: f.description },
        brand: f.brandOwner ?? undefined,
        per100g: {
          kcal: Math.round(nutrients['1008'] ?? 0),
          proteinG: nutrients['1003'] ?? 0,
          carbsG: nutrients['1005'] ?? 0,
          fat: nutrients['1004'] ?? 0,
        },
      });
    }
  }

  if (offRes.status === 'fulfilled') {
    for (const p of (offRes.value.products ?? []).slice(0, pageSize)) {
      const code = p.code ?? String(p.id);
      if (!code) continue;
      const n = p.nutriments ?? {};
      const energyKj = n['energy_100g'] ?? 0;
      const energyKcal = n['energy-kcal_100g'] ?? (energyKj ? energyKj / 4.184 : 0);
      push({
        id: `off:${code}`,
        source: 'off',
        name: { ar: p.product_name ?? p.name ?? '', en: p.product_name ?? p.name ?? '' },
        brand: p.brands ?? undefined,
        per100g: {
          kcal: Math.round(energyKcal),
          proteinG: n.proteins_100g ?? 0,
          carbsG: n.carbohydrates_100g ?? 0,
          fat: n.fat_100g ?? 0,
        },
        image: p.image_url ?? undefined,
        barcode: code,
      });
    }
  }

  return out;
}

/** Barcode lookup via Open Food Facts v2 API. */
export async function lookupBarcode(barcode: string, abort?: AbortSignal): Promise<SearchFood | null> {
  const ac = new AbortController();
  if (abort) registerAbort(abort, ac);
  try {
    const res = await fetch(OFF_PRODUCT(barcode), { signal: ac.signal });
    const json = await res.json();
    const p = json.product ?? json;
    const n = p.nutriments ?? {};
    const code = p.code ?? barcode;
    const energyKj = n['energy_100g'] ?? 0;
    const energyKcal = n['energy-kcal_100g'] ?? (energyKj ? energyKj / 4.184 : 0);
    return {
      id: `off:${code}`,
      source: 'off',
      name: { ar: p.product_name ?? '', en: p.product_name ?? '' },
      brand: p.brands ?? undefined,
      per100g: {
        kcal: Math.round(energyKcal),
        proteinG: n.proteins_100g ?? 0,
        carbsG: n.carbohydrates_100g ?? 0,
        fat: n.fat_100g ?? 0,
      },
      image: p.image_url ?? undefined,
      barcode: code,
    };
  } catch {
    return null;
  }
}

/** Cache-on-use: any selected item is saved to IndexedDB so it appears in
 * “My Foods” and works 100% offline forever. */
export async function cacheFood(food: SearchFood): Promise<void> {
  await assetCache.foods.put({ id: food.id, source: food.source, payload: food, updatedAt: Date.now() });
}

/** “My Foods” / Recent — everything cached on-device. */
export async function listCachedFoods(): Promise<SearchFood[]> {
  const rows: CachedFood[] = await assetCache.foods.toArray();
  return rows.map((r) => r.payload as SearchFood).reverse();
}

/** Save a locally-created custom food. */
export async function saveCustomFood(food: Omit<SearchFood, 'id' | 'source'> & { id?: string }): Promise<SearchFood> {
  const id = food.id ?? `custom:${Date.now()}`;
  const saved: SearchFood = { ...food, id, source: 'custom' };
  await cacheFood(saved);
  return saved;
}

/** Map a SearchFood onto the FoodLocal schema used by the nutrition engines. */
export function toFoodLocal(food: SearchFood): FoodLocal {
  return {
    id: food.id,
    name: food.name,
    per100g: {
      kcal: food.per100g.kcal,
      proteinG: food.per100g.proteinG,
      carbsG: food.per100g.carbsG,
      fatG: food.per100g.fat,
      fiberG: food.per100g.fiberG,
    },
    budgetTier: 2,
    source: food.source === 'usda' ? 'usda' : 'local_estimate',
  };
}

/** Debounced search hook bound to a USDA API key. */
export function useFoodSearch(opts: { usdaKey?: string } = {}) {
  const [results, setResults] = useState<SearchFood[]>([]);
  const [loading, setLoading] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ac = useRef<AbortController | null>(null);

  const search = useCallback((query: string) => {
    if (timer.current) clearTimeout(timer.current);
    ac.current?.abort();
    const next = new AbortController();
    ac.current = next;
    if (!query.trim()) { setResults([]); setLoading(false); return; }
    setLoading(true);
    timer.current = setTimeout(async () => {
      try {
        const r = await searchFoods({ query, usdaKey: opts.usdaKey, abort: next.signal });
        if (!next.signal.aborted) setResults(r);
      } finally {
        if (!next.signal.aborted) setLoading(false);
      }
    }, 150);
  }, [opts.usdaKey]);

  useEffect(() => () => { timer.current && clearTimeout(timer.current); ac.current?.abort(); }, []);

  return { results, loading, search };
}