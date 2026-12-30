// Exercise Library (§5) — free-exercise-db (800+ exercises, The Unlicense,
// keyless). Offline-first: JSON cached in IndexedDB after first fetch; falls
// back to local src/data/exercises.json when offline on first run.
// Frames: 2 crisp start/end images per exercise, cached via Cache API.
import { assetCache } from '../db/assetCache';
import exercisesJson from '../data/exercises.json';
import type { Exercise } from '../types';

const FREE_EXERCISE_DB_URL = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/dist/exercises.json';
const FRAMES_BASE = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises';
const FRAME_CACHE = 'formos-exercise-frames';

export interface FEDExercise {
  id: number;
  name: string;
  slug: string;
  force: string;
  level: 'beginner' | 'intermediate' | 'advanced';
  mechanic: string;
  equipment: string[];
  primaryMuscles: string[];
  secondaryMuscles: string[];
  instructions: string[];
  category: string;
  images: string[];
  is_gym_exercise: boolean;
}

export interface LibraryExercise {
  id: string; // 'fed:<id>' | 'local:<slug>'
  source: 'fed' | 'local';
  name: { ar: string; en: string };
  slug: string;
  level: 1 | 2 | 3;
  equipment: string[];
  primaryMuscles: { muscleId: string; weight: number }[];
  secondaryMuscles: { muscleId: string; weight: number }[];
  instructions: string[];
  images: string[];
  difficulty: 1 | 2 | 3;
}

/** free-exercise-db muscle names → FORMOS muscle ids (§muscles.json). */
const MUSCLE_MAP: Record<string, string> = {
  pectorals: 'pectoralis_major', chest: 'pectoralis_major', pecs: 'pectoralis_major',
  'anterior deltoids': 'deltoid_anterior', 'front deltoids': 'deltoid_anterior',
  'lateral deltoids': 'deltoid_lateral', 'side deltoids': 'deltoid_lateral',
  'posterior deltoids': 'deltoid_posterior', 'rear deltoids': 'deltoid_posterior',
  'latissimus dorsi': 'latissimus_dorsi', lats: 'latissimus_dorsi',
  trapezius: 'trapezius_upper', traps: 'trapezius_upper', 'upper traps': 'trapezius_upper',
  'middle traps': 'trapezius_mid_lower', 'lower traps': 'trapezius_mid_lower',
  rhomboids: 'rhomboids',
  biceps: 'biceps_brachii', 'biceps brachii': 'biceps_brachii',
  brachialis: 'brachialis',
  triceps: 'triceps_brachii', 'triceps brachii': 'triceps_brachii',
  'forearm flexors': 'forearm_flexors',
  'forearm extensors': 'forearm_extensors',
  'rectus abdominis': 'rect_abdominis', abs: 'rect_abdominis', abdominals: 'rect_abdominis',
  obliques: 'obliques',
  'transversus abdominis': 'transversus_abdominis', tva: 'transversus_abdominis',
  'erector spinae': 'erector_spinae', 'lower back': 'erector_spinae',
  'gluteus maximus': 'gluteus_maximus', glutes: 'gluteus_maximus',
  'gluteus medius': 'gluteus_medius',
  quadriceps: 'quadriceps', quads: 'quadriceps',
  hamstrings: 'hamstrings', hams: 'hamstrings',
  adductors: 'adductors',
  gastrocnemius: 'gastrocnemius', calves: 'gastrocnemius', calf: 'gastrocnemius',
  soleus: 'soleus',
  'tibialis anterior': 'tibialis_anterior',
  'rotator cuff': 'rotator_cuff',
};

function mapMuscle(name: string): string | null {
  const key = name.toLowerCase().trim();
  if (MUSCLE_MAP[key]) return MUSCLE_MAP[key];
  for (const [k, v] of Object.entries(MUSCLE_MAP)) if (key.includes(k)) return v;
  return null;
}

function mapMuscles(names: string[]): { muscleId: string; weight: number }[] {
  const seen = new Set<string>();
  const out: { muscleId: string; weight: number }[] = [];
  for (const n of names) {
    const id = mapMuscle(n);
    if (id && !seen.has(id)) { seen.add(id); out.push({ muscleId: id, weight: 1 }); }
  }
  return out;
}

const LEVEL_MAP: Record<string, 1 | 2 | 3> = { beginner: 1, intermediate: 2, advanced: 3 };

/** Map local FORMOS exercise into LibraryExercise shape for uniform UI. */
function fromLocal(ex: Exercise): LibraryExercise {
  return {
    id: `local:${ex.slug}`,
    source: 'local',
    name: { ar: ex.name.ar, en: ex.name.en },
    slug: ex.slug,
    level: ex.difficulty,
    equipment: ex.equipment,
    primaryMuscles: ex.primaryMuscles.map((p) => ({ muscleId: p.muscleId, weight: p.weight })),
    secondaryMuscles: ex.secondaryMuscles.map((p) => ({ muscleId: p.muscleId, weight: p.weight })),
    instructions: ex.instructions.map((i) => i.en ?? i.ar),
    images: [],
    difficulty: ex.difficulty,
  };
}

/** Fetch free-exercise-db JSON; cache in IndexedDB; fallback to cache then
 * local exercises.json when offline on first run. */
export async function fetchExercises(): Promise<LibraryExercise[]> {
  let fed: FEDExercise[] | null = null;
  try {
    const res = await fetch(FREE_EXERCISE_DB_URL);
    if (res.ok) fed = (await res.json()) as FEDExercise[];
    await assetCache.exercises.put({ id: 'fed-catalog', payload: fed, updatedAt: Date.now() });
  } catch {
    /* offline → read cache below */
  }

  if (fed) {
    return fed.map((e) => ({
      id: `fed:${e.id}`,
      source: 'fed',
      name: { ar: e.name, en: e.name },
      slug: e.slug,
      level: LEVEL_MAP[e.level] ?? 2,
      equipment: e.equipment,
      primaryMuscles: mapMuscles(e.primaryMuscles),
      secondaryMuscles: mapMuscles(e.secondaryMuscles),
      instructions: e.instructions,
      images: e.images.map((img) => `${FRAMES_BASE}/${img}`),
      difficulty: LEVEL_MAP[e.level] ?? 2,
    }));
  }

  const cached = await assetCache.exercises.get('fed-catalog');
  if (cached?.payload) {
    return (cached.payload as FEDExercise[]).map((e) => ({
      id: `fed:${e.id}`,
      source: 'fed',
      name: { ar: e.name, en: e.name },
      slug: e.slug,
      level: LEVEL_MAP[e.level] ?? 2,
      equipment: e.equipment,
      primaryMuscles: mapMuscles(e.primaryMuscles),
      secondaryMuscles: mapMuscles(e.secondaryMuscles),
      instructions: e.instructions,
      images: e.images.map((img) => `${FRAMES_BASE}/${img}`),
      difficulty: LEVEL_MAP[e.level] ?? 2,
    }));
  }

  return (exercisesJson as Exercise[]).map(fromLocal);
}

/** All exercises that target the given muscle (primary or secondary). */
export function exercisesForMuscle(exercises: LibraryExercise[], muscleId: string): LibraryExercise[] {
  return exercises.filter((e) =>
    e.primaryMuscles.some((p) => p.muscleId === muscleId) ||
    e.secondaryMuscles.some((s) => s.muscleId === muscleId),
  );
}

export function filterByEquipment(exercises: LibraryExercise[], tags: string[]): LibraryExercise[] {
  if (!tags.length) return exercises;
  return exercises.filter((e) => tags.some((t) => e.equipment.includes(t) || e.equipment.some((eq) => eq.toLowerCase().includes(t.toLowerCase()))));
}

export function filterByLevel(exercises: LibraryExercise[], level: 1 | 2 | 3): LibraryExercise[] {
  return exercises.filter((e) => e.level === level);
}

/** Resolve a full frame URL (start or end). */
export function frameUrl(imagePath: string): string {
  return imagePath.startsWith('http') ? imagePath : `${FRAMES_BASE}/${imagePath}`;
}

/** Cache a frame image blob offline via the Cache API. */
export async function cacheFrameImage(url: string): Promise<void> {
  try {
    const cache = await caches.open(FRAME_CACHE);
    if (await cache.match(url)) return;
    const res = await fetch(url);
    if (res.ok) await cache.put(url, res.clone());
  } catch {
    /* best effort */
  }
}