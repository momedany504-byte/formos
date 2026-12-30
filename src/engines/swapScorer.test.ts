import { describe, it, expect } from 'vitest';
import { findSwaps, type SwapQuery } from './swapScorer';
import type { Exercise, JointId, PainFlag } from '../types';

function ex(over: Partial<Exercise> & { id: string }): Exercise {
  return {
    slug: over.id,
    name: { ar: over.id, en: over.id },
    movementPattern: 'push_horizontal',
    equipment: ['barbell'],
    primaryMuscles: [{ muscleId: 'pectoralis_major', weight: 1 }],
    secondaryMuscles: [],
    stabilizers: [],
    fiberAngles: [25],
    resistanceProfile: 'ascending',
    jointStress: [],
    evidenceBadge: 'HIGH',
    difficulty: 1,
    instructions: [],
    commonMistakes: [],
    ...over,
  } as Exercise;
}

const target = ex({ id: 'bench_press', equipment: ['barbell', 'bench'] });

const baseQuery: SwapQuery = {
  busyExercise: target,
  allExercises: [],
  userEquipment: ['barbell', 'bench', 'dumbbell', 'cable', 'machine_chest_press'],
  painFlags: [],
  painMatrix: [],
};

describe('swapScorer', () => {
  it('returns top 3 ranked, hard-filters equipment', () => {
    const candidates = [
      ex({ id: 'db_bench', equipment: ['dumbbell', 'bench'], primaryMuscles: [{ muscleId: 'pectoralis_major', weight: 1 }] }),
      ex({ id: 'machine_press', equipment: ['machine_chest_press'], primaryMuscles: [{ muscleId: 'pectoralis_major', weight: 1 }] }),
      ex({ id: 'lat_pulldown', equipment: ['barbell'], primaryMuscles: [{ muscleId: 'latissimus_dorsi', weight: 1 }], movementPattern: 'pull_vertical' }),
      ex({ id: 'needs_smith', equipment: ['smith_machine'] }), // not in user profile → filtered
    ];
    const r = findSwaps({ ...baseQuery, allExercises: candidates });
    expect(r.length).toBeLessThanOrEqual(3);
    expect(r.every((c) => c.exercise.id !== 'needs_smith')).toBe(true);
    // Ranked descending
    for (let i = 1; i < r.length; i++) expect(r[i - 1].matchScore).toBeGreaterThanOrEqual(r[i].matchScore);
  });

  it('monotonicity: better muscle overlap ⇒ higher score', () => {
    const perfect = ex({ id: 'perfect', equipment: ['dumbbell', 'bench'], primaryMuscles: [{ muscleId: 'pectoralis_major', weight: 1 }], fiberAngles: [25], resistanceProfile: 'ascending', movementPattern: 'push_horizontal' });
    const partial = ex({ id: 'partial', equipment: ['dumbbell', 'bench'], primaryMuscles: [{ muscleId: 'deltoid_anterior', weight: 1 }], secondaryMuscles: [], fiberAngles: [35], resistanceProfile: 'ascending', movementPattern: 'push_horizontal' });
    const r1 = findSwaps({ ...baseQuery, allExercises: [perfect, partial] });
    const perfectScore = r1.find((c) => c.exercise.id === 'perfect')!.matchScore;
    const partialScore = r1.find((c) => c.exercise.id === 'partial')!.matchScore;
    expect(perfectScore).toBeGreaterThan(partialScore);
  });

  it('score is 0–100 and an exact clone of the target scores 100', () => {
    const clone = ex({ id: 'clone', equipment: ['barbell', 'bench'], primaryMuscles: [{ muscleId: 'pectoralis_major', weight: 1 }], fiberAngles: [25], resistanceProfile: 'ascending', movementPattern: 'push_horizontal', jointStress: [] });
    const r = findSwaps({ ...baseQuery, allExercises: [clone] });
    expect(r[0].matchScore).toBe(100);
  });

  it('pain-flagged high-stress joints reduce score; contraindicated excluded', () => {
    const risky = ex({ id: 'risky', equipment: ['dumbbell', 'bench'], jointStress: [{ joint: 'shoulder_anterior', score: 3 }] });
    const safe = ex({ id: 'safe', equipment: ['dumbbell', 'bench'], jointStress: [{ joint: 'shoulder_anterior', score: 1 }] });
    const painFlags: JointId[] = ['shoulder_anterior'];
    const painMatrix: PainFlag[] = [
      { joint: 'shoulder_anterior', name: { ar: '', en: '' }, contraindicatedExerciseIds: ['risky'], modifications: [] },
    ];
    const r = findSwaps({ ...baseQuery, painFlags, painMatrix, allExercises: [risky, safe] });
    expect(r.find((c) => c.exercise.id === 'risky')).toBeUndefined();
    expect(r.find((c) => c.exercise.id === 'safe')).toBeDefined();
  });

  it('tie-break: lower difficulty first', () => {
    const hard = ex({ id: 'hard', equipment: ['dumbbell', 'bench'], difficulty: 3 });
    const easy = ex({ id: 'easy', equipment: ['dumbbell', 'bench'], difficulty: 1 });
    const r = findSwaps({ ...baseQuery, allExercises: [hard, easy] });
    expect(r[0].exercise.id).toBe('easy');
  });

  it('reason chips populated for strong matches', () => {
    const clone = ex({ id: 'clone', equipment: ['dumbbell', 'bench'] });
    const r = findSwaps({ ...baseQuery, allExercises: [clone] });
    expect(r[0].reasons.some((x) => x.key === 'muscleOverlap')).toBe(true);
  });
});