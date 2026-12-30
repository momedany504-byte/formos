// Program store — active program doc, weekly volume tracking per muscle.

import { create } from 'zustand';
import { getDB, makeDeviceId, type ProgramDoc } from '../db/indexeddb';
import type { Exercise } from '../types';

export interface ProgramDay {
  nameAr: string;
  nameEn: string;
  exercises: string[]; // exercise ids
  sets: number;
  repRange: [number, number];
}

export interface ProgramState {
  program: ProgramDoc | null;
  activeDayIndex: number;
  weeklySets: Record<string, number>; // muscleId → sets this week
  setProgram: (p: Omit<ProgramDoc, 'updatedAt' | 'deviceId' | 'version'>) => Promise<void>;
  setActiveDay: (i: number) => void;
  addWeeklySets: (muscleSets: Record<string, number>) => void;
  load: () => Promise<void>;
}

export const useProgram = create<ProgramState>((set) => ({
  program: null,
  activeDayIndex: 0,
  weeklySets: {},
  setProgram: async (p) => {
    const doc: ProgramDoc = { ...p, updatedAt: Date.now(), deviceId: makeDeviceId(), version: 1 };
    const db = getDB();
    if (db) await db.programs.put(doc);
    set({ program: doc });
  },
  setActiveDay: (i) => set({ activeDayIndex: i }),
  addWeeklySets: (muscleSets) =>
    set((s) => {
      const weekly = { ...s.weeklySets };
      for (const [m, n] of Object.entries(muscleSets)) weekly[m] = (weekly[m] ?? 0) + n;
      return { weeklySets: weekly };
    }),
  load: async () => {
    const db = getDB();
    if (!db) return;
    const programs = await db.programs.toArray();
    if (programs.length) set({ program: programs[programs.length - 1] });
  },
}));

/** Sum weekly direct sets per muscle from a program + exercise db. */
export function computeWeeklySets(program: ProgramDoc | null, exercises: Exercise[]): Record<string, number> {
  const out: Record<string, number> = {};
  if (!program) return out;
  for (const day of program.days) {
    for (const exId of day.exercises) {
      const ex = exercises.find((e) => e.id === exId);
      if (!ex) continue;
      for (const p of ex.primaryMuscles) {
        out[p.muscleId] = (out[p.muscleId] ?? 0) + day.sets;
      }
    }
  }
  return out;
}