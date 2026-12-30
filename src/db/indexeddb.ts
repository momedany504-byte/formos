// formos-db — single IndexedDB database, versioned with schemaVersion + migration stubs.
// All stores carry `deviceId` + monotonic `version` for Last-Write-Wins conflict resolution.

import Dexie, { type Table } from 'dexie';
import type { WorkoutSession, BodyMetric, SyncSnapshot, AppMeta, JointId } from '../types';

export const SCHEMA_VERSION = 1;

export interface StoredSession extends WorkoutSession {
  deviceId: string;
  updatedAt: number;
}
export interface StoredMetric extends BodyMetric {
  id: string; // dateISO by default
  deviceId: string;
  updatedAt: number;
}
export interface StoredSnapshot extends SyncSnapshot {}

export interface ProfileDoc {
  id: 'profile';
  goal: 'cut' | 'maintain' | 'bulk';
  experience: 'beginner' | 'intermediate' | 'advanced';
  sex: 'male' | 'female';
  weightKg: number;
  heightCm: number;
  ageYears: number;
  bfPct?: number;
  activity: number; // TDEE multiplier 1.2–1.9
  injuries: JointId[];
  updatedAt: number;
  deviceId: string;
}

export interface ProgramDoc {
  id: string;
  nameAr: string;
  nameEn: string;
  splitId: string;
  days: { nameAr: string; nameEn: string; exercises: string[]; sets: number; repRange: [number, number] }[];
  updatedAt: number;
  deviceId: string;
  version: number;
}

export interface MetaDoc {
  id: 'meta';
  meta: AppMeta;
}

class FormosDB extends Dexie {
  sessions!: Table<StoredSession, string>;
  metrics!: Table<StoredMetric, string>;
  snapshots!: Table<StoredSnapshot, string>;
  profile!: Table<ProfileDoc, string>;
  programs!: Table<ProgramDoc, string>;
  meta!: Table<MetaDoc, string>;

  constructor() {
    super('formos-db');
    this.version(1).stores({
      sessions: 'id, dateISO, updatedAt, [deviceId+updatedAt]',
      metrics: 'id, dateISO, updatedAt',
      snapshots: 'id, createdAt, destination',
      profile: 'id',
      programs: 'id, updatedAt',
      meta: 'id',
    });
    // Migration stubs — future versions add stores/indices here:
    // this.version(2).stores({ ... }); this.version(2).txHook(tx => { ...migrate... });
  }
}

let dbInstance: FormosDB | null = null;
let idbAvailable = true;

export function getDB(): FormosDB | null {
  if (!idbAvailable) return null;
  if (!dbInstance) {
    try {
      dbInstance = new FormosDB();
      // Probe: if open fails (private mode/quota) fall back to memory mode.
    } catch {
      idbAvailable = false;
      return null;
    }
  }
  return dbInstance;
}

export function isIdbAvailable(): boolean {
  return idbAvailable && getDB() !== null;
}

/** In-memory fallback stores (§10: private browsing / quota failure). */
export const memoryStore = {
  sessions: new Map<string, StoredSession>(),
  metrics: new Map<string, StoredMetric>(),
  profile: null as ProfileDoc | null,
  programs: new Map<string, ProgramDoc>(),
  snapshots: new Map<string, StoredSnapshot>(),
};

export function markIdbUnavailable(): void {
  idbAvailable = false;
}

export function makeDeviceId(): string {
  let id = localStorage.getItem('formos-device-id');
  if (!id) {
    id = `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem('formos-device-id', id);
  }
  return id;
}