// Settings store — profile, equipment, injuries, units, coach identity.
// Persisted to IndexedDB (profile doc) + localStorage for instant boot.

import { create } from 'zustand';
import type { Experience, Goal, JointId } from '../types';
import { getDB, makeDeviceId, SCHEMA_VERSION, type ProfileDoc } from '../db/indexeddb';

export interface CoachIdentity {
  name: string;
  logoDataUrl?: string;
  instagram?: string;
}

export interface SettingsState {
  onboarded: boolean;
  goal: Goal;
  experience: Experience;
  sex: 'male' | 'female';
  weightKg: number;
  heightCm: number;
  ageYears: number;
  bfPct?: number;
  activity: number;
  equipmentProfile: string[];
  injuries: JointId[];
  units: 'metric' | 'imperial';
  coach: CoachIdentity;
  idbOk: boolean;
  set: (partial: Partial<Omit<SettingsState, 'set' | 'save' | 'load'>>) => void;
  save: () => Promise<void>;
  load: () => Promise<void>;
}

const LS_KEY = 'formos-settings';

function loadLocal(): Partial<SettingsState> {
  try {
    return JSON.parse(localStorage.getItem(LS_KEY) ?? '{}');
  } catch {
    return {};
  }
}

export const useSettings = create<SettingsState>((set, get) => ({
  onboarded: false,
  goal: 'maintain',
  experience: 'beginner',
  sex: 'male',
  weightKg: 75,
  heightCm: 175,
  ageYears: 25,
  activity: 1.4,
  equipmentProfile: [],
  injuries: [],
  units: 'metric',
  coach: { name: '' },
  idbOk: true,
  ...loadLocal(),
  set: (partial) => {
    set(partial as Partial<SettingsState>);
    const { onboarded, goal, experience, sex, weightKg, heightCm, ageYears, bfPct, activity, equipmentProfile, injuries, units, coach, idbOk } = get();
    localStorage.setItem(
      LS_KEY,
      JSON.stringify({ onboarded, goal, experience, sex, weightKg, heightCm, ageYears, bfPct, activity, equipmentProfile, injuries, units, coach, idbOk }),
    );
    void get().save();
  },
  save: async () => {
    const s = get();
    const db = getDB();
    if (!db) {
      set({ idbOk: false });
      return;
    }
    const doc: ProfileDoc = {
      id: 'profile',
      goal: s.goal,
      experience: s.experience,
      sex: s.sex,
      weightKg: s.weightKg,
      heightCm: s.heightCm,
      ageYears: s.ageYears,
      bfPct: s.bfPct,
      activity: s.activity,
      injuries: s.injuries,
      updatedAt: Date.now(),
      deviceId: makeDeviceId(),
    };
    await db.profile.put(doc);
  },
  load: async () => {
    const db = getDB();
    if (!db) {
      set({ idbOk: false });
      return;
    }
    const doc = await db.profile.get('profile');
    if (doc) {
      set({
        goal: doc.goal,
        experience: doc.experience,
        sex: doc.sex,
        weightKg: doc.weightKg,
        heightCm: doc.heightCm,
        ageYears: doc.ageYears,
        bfPct: doc.bfPct,
        activity: doc.activity,
        injuries: doc.injuries,
      });
    }
    void SCHEMA_VERSION;
  },
}));

/** Equipment tag catalog (chips in onboarding/settings). */
export const EQUIPMENT_TAGS: { id: string; ar: string; en: string }[] = [
  { id: 'barbell', ar: 'بار حر', en: 'Barbell' },
  { id: 'bench', ar: 'بنش', en: 'Bench' },
  { id: 'dumbbell', ar: 'دامبلز', en: 'Dumbbells' },
  { id: 'cable', ar: 'كيبل/كيبل ستيشن', en: 'Cable station' },
  { id: 'machine_lat_pulldown', ar: 'لات بول داون', en: 'Lat pulldown' },
  { id: 'machine_row', ar: 'ماكينة رو', en: 'Machine row' },
  { id: 'machine_chest_press', ar: 'جهاز ضغط الصدر', en: 'Chest press machine' },
  { id: 'machine_leg_press', ar: 'ليج برس', en: 'Leg press' },
  { id: 'machine_leg_curl', ar: 'ليج كيرل', en: 'Leg curl' },
  { id: 'machine_leg_extension', ar: 'ليج إكستينشن', en: 'Leg extension' },
  { id: 'machine_calf', ar: 'كالف ماكينة', en: 'Calf machine' },
  { id: 'machine_shoulder_press', ar: 'شولدر برس ماكينة', en: 'Shoulder press machine' },
  { id: 'machine_adductor', ar: 'أداكتور ماكينة', en: 'Adductor machine' },
  { id: 'pullup_bar', ar: 'بار عقلة', en: 'Pull-up bar' },
  { id: 'dip_bars', ar: 'بار ديابس', en: 'Dip bars' },
  { id: 'squat_rack', ar: 'رف سكوات', en: 'Squat rack' },
  { id: 'ez_bar', ar: 'بار EZ', en: 'EZ bar' },
  { id: 'tbar', ar: 'تي بار', en: 'T-bar' },
  { id: 'bodyweight', ar: 'وزن الجسم', en: 'Bodyweight' },
];