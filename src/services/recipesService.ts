// Live Recipes (§6) — TheMealDB (free, keyless). Opened recipes are cached in
// IndexedDB (assetCache → formos-assets-db) for offline access.
const MEALDB = 'https://www.themealdb.com/api/json/v1/1';

export interface RecipeIngredient { name: string; measure: string; }

export interface Recipe {
  id: string;
  name: string;
  category?: string;
  area?: string;
  instructions: string;
  ingredients: RecipeIngredient[];
  image: string;
}

export interface RecipeLight { id: string; name: string; image: string; }

function mapRecipe(m: any): RecipeLight {
  return { id: m.idMeal, name: m.strMeal, image: m.strMealThumb ?? '' };
}

export async function listRecipes(category?: string): Promise<RecipeLight[]> {
  const url = category ? `${MEALDB}/filter.php?c=${encodeURIComponent(category)}` : `${MEALDB}/search.php?s=`;
  const res = await fetch(url);
  const json = await res.json();
  return (json.meals ?? []).slice(0, 24).map(mapRecipe);
}

export async function searchRecipes(query: string): Promise<RecipeLight[]> {
  if (!query.trim()) return [];
  const res = await fetch(`${MEALDB}/search.php?s=${encodeURIComponent(query)}`);
  const json = await res.json();
  return (json.meals ?? []).slice(0, 24).map(mapRecipe);
}

export async function getRecipe(id: string): Promise<Recipe | null> {
  // Cache-first.
  try {
    const cached = await (globalThis as any).caches?.open('formos-recipes').then(async (c: any) => {
      const r = await c.match(`recipe:${id}`);
      return r ? await r.json() : null;
    });
    if (cached) return cached;
  } catch { /* ignore */ }

  const res = await fetch(`${MEALDB}/lookup.php?i=${id}`);
  const json = await res.json();
  const m = json.meals?.[0];
  if (!m) return null;

  const ingredients: RecipeIngredient[] = [];
  for (let i = 1; i <= 20; i++) {
    const name = m[`strIngredient${i}`];
    const measure = m[`strMeasure${i}`];
    if (name) ingredients.push({ name: String(name).trim(), measure: String(measure ?? '').trim() });
  }

  const recipe: Recipe = {
    id: m.idMeal,
    name: m.strMeal,
    category: m.strCategory ?? undefined,
    area: m.strArea ?? undefined,
    instructions: m.strInstructions ?? '',
    ingredients,
    image: m.strMealThumb ?? '',
  };

  try {
    const c = await (globalThis as any).caches?.open('formos-recipes');
    await c?.put(`recipe:${id}`, new Response(JSON.stringify(recipe)));
  } catch { /* ignore */ }

  return recipe;
}

export async function listCategories(): Promise<string[]> {
  const res = await fetch(`${MEALDB}/list.php?c=list`);
  const json = await res.json();
  return (json.meals ?? []).map((m: any) => m.strCategory);
}