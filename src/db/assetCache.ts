// formos-assets — separate IndexedDB database for live-source caches (foods,
// exercises, recipes, PubMed studies). Deliberately outside src/db/indexeddb.ts
// so the core schema (sessions, metrics, profile, programs, meta) is untouched.
// Wiped by settings → “Wipe all data” (indexedDB.deleteDatabase('formos-assets-db')).
import Dexie, { type Table } from 'dexie';

export interface CachedFood { id: string; source: string; payload: unknown; updatedAt: number; }
export interface CachedExercise { id: string; payload: unknown; updatedAt: number; }
export interface CachedRecipe { id: string; payload: unknown; updatedAt: number; }
export interface CachedStudy { id: string; payload: unknown; updatedAt: number; }

class AssetCacheDB extends Dexie {
  foods!: Table<CachedFood, string>;
  exercises!: Table<CachedExercise, string>;
  recipes!: Table<CachedRecipe, string>;
  studies!: Table<CachedStudy, string>;

  constructor() {
    super('formos-assets-db');
    this.version(1).stores({
      foods: 'id, source, updatedAt',
      exercises: 'id, updatedAt',
      recipes: 'id, updatedAt',
      studies: 'id, updatedAt',
    });
  }
}

export const assetCache = new AssetCacheDB();