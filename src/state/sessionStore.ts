// Session store — gym floor logging. Timestamp-based rest timer (drift-free when
// backgrounded), L/R weights, RIR/RPE, warm-up pyramids. Autosaved debounced.

import { create } from 'zustand';
import type { WorkoutSet, WorkoutSession } from '../types';
import { getDB, makeDeviceId, type StoredSession } from '../db/indexeddb';
import { debounceSave, saveSession, nextVersion } from '../db/autoSave';

export interface SetDraft extends WorkoutSet {
  id: string;
  exerciseName: { ar: string; en: string };
}

export interface SessionState {
  active: StoredSession | null;
  sets: SetDraft[];
  restEndsAt: number | null; // timestamp — timer computes from Date.now(), never intervals
  history: StoredSession[];
  startSession: (dateISO: string, exerciseIds: { id: string; name: { ar: string; en: string } }[]) => void;
  addSet: (exerciseId: string, exerciseName: { ar: string; en: string }) => void;
  updateSet: (id: string, patch: Partial<SetDraft>) => void;
  removeSet: (id: string) => void;
  startRest: (sec: number) => void;
  stopRest: () => void;
  completeSession: (notes?: string) => Promise<void>;
  loadHistory: () => Promise<void>;
}

let draftCounter = 0;

export const useSession = create<SessionState>((set, get) => ({
  active: null,
  sets: [],
  restEndsAt: null,
  history: [],
  startSession: (dateISO, exerciseIds) => {
    const deviceId = makeDeviceId();
    const active: StoredSession = {
      id: `ses_${Date.now().toString(36)}`,
      dateISO,
      exercises: [],
      syncStatus: 'local',
      version: 1,
      deviceId,
      updatedAt: Date.now(),
    };
    set({
      active,
      sets: exerciseIds.map((e) => ({
        id: `set_${++draftCounter}`,
        exerciseId: e.id,
        exerciseName: e.name,
        reps: 0,
        completedAt: 0,
      })),
      restEndsAt: null,
    });
  },
  addSet: (exerciseId, exerciseName) => {
    set((s) => ({
      sets: [
        ...s.sets,
        { id: `set_${++draftCounter}`, exerciseId, exerciseName, reps: 0, completedAt: 0 },
      ],
    }));
  },
  updateSet: (id, patch) => {
    set((s) => ({ sets: s.sets.map((x) => (x.id === id ? { ...x, ...patch } : x)) }));
    const { active, sets } = get();
    if (active) {
      const next: StoredSession = {
        ...active,
        exercises: sets
          .filter((x) => x.completedAt > 0)
          .map((x) => ({
            exerciseId: x.exerciseId,
            weightKgL: x.weightKgL,
            weightKgR: x.weightKgR,
            reps: x.reps,
            rir: x.rir,
            rpe: x.rpe,
            restSec: x.restSec,
            completedAt: x.completedAt,
          })),
        version: nextVersion(active.version),
        updatedAt: Date.now(),
      };
      debounceSave('session', () => saveSession(next));
    }
  },
  removeSet: (id) => set((s) => ({ sets: s.sets.filter((x) => x.id !== id) })),
  startRest: (sec) => set({ restEndsAt: Date.now() + sec * 1000 }),
  stopRest: () => set({ restEndsAt: null }),
  completeSession: async (notes) => {
    const { active, sets } = get();
    if (!active) return;
    const session: StoredSession = {
      ...active,
      notes,
      exercises: sets
        .filter((x) => x.completedAt > 0)
        .map((x) => ({
          exerciseId: x.exerciseId,
          weightKgL: x.weightKgL,
          weightKgR: x.weightKgR,
          reps: x.reps,
          rir: x.rir,
          rpe: x.rpe,
          restSec: x.restSec,
          completedAt: x.completedAt,
        })),
      syncStatus: 'local',
      version: nextVersion(active.version),
      updatedAt: Date.now(),
    };
    const db = getDB();
    if (db) await db.sessions.put(session);
    set({ active: null, sets: [], restEndsAt: null, history: [session, ...get().history] });
  },
  loadHistory: async () => {
    const db = getDB();
    if (!db) return;
    const history = await db.sessions.orderBy('updatedAt').reverse().limit(50).toArray();
    set({ history });
  },
}));

export type { WorkoutSession, WorkoutSet };