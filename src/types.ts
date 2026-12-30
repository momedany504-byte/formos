// FORMOS core data schema — implemented exactly per master spec §5.

export type Lang = 'ar' | 'en';
export interface Bi {
  ar: string;
  en: string;
}

export interface Muscle {
  id: string; // 'pectoralis_major'
  name: Bi;
  parentId?: string; // hierarchy: muscle group → muscle → subdivision
  region: 'anterior' | 'posterior' | 'lateral' | 'core';
  fiberAngleDeg: number; // dominant fiber direction, for swap scoring
  depth: 'superficial' | 'deep';
  meshId: string; // GLB mesh/node name — MUST match model exactly
  colorHex: string;
}

export interface MuscleSubdivision {
  id: string; // 'pec_clavicular'
  muscleId: string;
  name: Bi;
  fiberAngleDeg: number;
  meshIds: string[]; // one or more meshes
  actions: Bi[]; // e.g. {en:'shoulder horizontal adduction', ar:'...'}
  evidence: 'HIGH' | 'MODERATE' | 'LOW'; // regional-hypertrophy confidence badge
}

export type MovementPattern =
  | 'push_horizontal'
  | 'push_vertical'
  | 'pull_horizontal'
  | 'pull_vertical'
  | 'squat'
  | 'hinge'
  | 'carry'
  | 'isolation';

export type JointId =
  | 'shoulder_anterior'
  | 'elbow_lateral'
  | 'elbow_medial'
  | 'lumbar'
  | 'knee'
  | 'wrist';

export interface ForceArrow {
  from: [number, number, number];
  to: [number, number, number];
  color: 'ok' | 'error';
  label?: Bi;
}

export interface Exercise {
  id: string;
  slug: string;
  name: Bi;
  movementPattern: MovementPattern;
  equipment: string[]; // equipment_tags ids; 'bodyweight' allowed
  primaryMuscles: { muscleId: string; subdivisionId?: string; weight: number }[]; // weights sum to 1
  secondaryMuscles: { muscleId: string; weight: number }[];
  stabilizers: string[];
  fiberAngles: number[]; // per primary muscle
  resistanceProfile: 'ascending' | 'descending' | 'bell' | 'flat' | 'variable';
  jointStress: { joint: JointId; score: 1 | 2 | 3 }[]; // score 3 = high stress
  lengthenedPartialsRecommended?: boolean; // true for biarticular targets (hamstrings, etc.)
  evidenceBadge: 'HIGH' | 'MODERATE' | 'LOW';
  difficulty: 1 | 2 | 3;
  instructions: Bi[];
  commonMistakes: { text: Bi; wrongArrow?: ForceArrow; rightArrow?: ForceArrow }[];
}

export type TreeNodeId = string;

export interface DiagnosticTree {
  exerciseId: string; // one per core exercise
  root: TreeNodeId;
  nodes: Record<
    TreeNodeId,
    {
      question: Bi;
      yes: TreeNodeId | 'fix';
      no: TreeNodeId | 'fix';
      fix?: { text: Bi; wrongArrow?: ForceArrow; rightArrow?: ForceArrow }; // 3D arrows over model
    }
  >;
}

export interface PainFlag {
  joint: JointId;
  name: Bi;
  contraindicatedExerciseIds: string[];
  modifications: { exerciseId: string; change: Bi }[];
  protocol?: Bi; // e.g. Tyler Protocol / McGill Big 3 summary
}

export interface FoodLocal {
  id: string;
  name: Bi;
  per100g: { kcal: number; proteinG: number; carbsG: number; fatG: number; fiberG?: number };
  budgetTier: 1 | 2 | 3; // 1: Budget/اقتصادي, 2: Balanced/متوازن, 3: High/عالي. priceEGP is BANNED.
  season?: string;
  source: 'usda' | 'local_estimate' | 'openfoodfacts' | 'custom';
}

export interface WorkoutSet {
  exerciseId: string;
  weightKgL?: number;
  weightKgR?: number;
  reps: number;
  rir?: number;
  rpe?: number;
  restSec?: number;
  completedAt: number;
}

export interface WorkoutSession {
  id: string;
  dateISO: string;
  exercises: WorkoutSet[];
  notes?: string;
  syncStatus: 'local' | 'pending' | 'synced';
  version: number;
}

export interface BodyMetric {
  dateISO: string;
  weightKg?: number;
  bfPct?: number;
  sleepHours?: number;
  soreness?: 1 | 2 | 3;
  mood?: 1 | 2 | 3;
}

export interface SyncSnapshot {
  id: string;
  createdAt: number;
  sizeBytes: number;
  destination: 'drive' | 'local' | 'none';
  encrypted: boolean;
  version: number;
  deviceId: string;
}

export interface AppMeta {
  schemaVersion: number;
  deviceId: string;
  lang: Lang;
  numerals: 'latin' | 'arab';
  units: 'metric' | 'imperial';
  equipmentProfile: string[];
  injuries: JointId[];
  preferences: Record<string, unknown>;
}

export type Goal = 'cut' | 'maintain' | 'bulk';
export type Experience = 'beginner' | 'intermediate' | 'advanced';
export type Meal = 'breakfast' | 'lunch' | 'dinner' | 'snack';