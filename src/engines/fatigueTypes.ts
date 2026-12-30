import type { Exercise } from '../types';

export type { Exercise };

/** Minimal session shape used by fatigue queries (kept structural to avoid import cycles). */
export interface StoredSessionLike {
  id: string;
  dateISO: string;
  exercises: { exerciseId: string; reps: number; rir?: number; rpe?: number }[];
}