import { describe, it, expect } from 'vitest';
import { classifyExercises, getTreeForExercise, getSubdivisions, collectTreeArrows, REGIONAL_EMPHASIS, ANGLE_GUIDANCE } from './biomechEngine';
import treesJson from '../data/diagnostic_trees.json';
import type { DiagnosticTree, Exercise, MuscleSubdivision } from '../types';

const trees = treesJson as unknown as DiagnosticTree[];

function ex(over: Partial<Exercise> & { id: string }): Exercise {
  return {
    slug: over.id, name: { ar: '', en: '' }, movementPattern: 'isolation', equipment: [],
    primaryMuscles: [], secondaryMuscles: [], stabilizers: [], fiberAngles: [],
    resistanceProfile: 'flat', jointStress: [], evidenceBadge: 'HIGH', difficulty: 1,
    instructions: [], commonMistakes: [], ...over,
  } as Exercise;
}

describe('biomechEngine', () => {
  it('classifies Target / Synergist / Stabilizer', () => {
    const exercises = [
      ex({ id: 'a', primaryMuscles: [{ muscleId: 'pectoralis_major', weight: 1 }] }),
      ex({ id: 'b', secondaryMuscles: [{ muscleId: 'pectoralis_major', weight: 0.5 }] }),
      ex({ id: 'c', stabilizers: ['pectoralis_major'] }),
      ex({ id: 'd', primaryMuscles: [{ muscleId: 'latissimus_dorsi', weight: 1 }] }),
    ];
    const r = classifyExercises(exercises, 'pectoralis_major');
    expect(r.target.map((e) => e.id)).toEqual(['a']);
    expect(r.synergist.map((e) => e.id)).toEqual(['b']);
    expect(r.stabilizer.map((e) => e.id)).toEqual(['c']);
  });

  it('exactly 6 diagnostic trees for the core exercises', () => {
    const ids = trees.map((t) => t.exerciseId).sort();
    expect(ids).toEqual(['bench_press', 'cable_pullover', 'cable_row', 'lat_pulldown', 'lateral_raise', 't_bar_row']);
    for (const t of trees) {
      expect(Object.keys(t.nodes).length).toBeGreaterThanOrEqual(4); // root + 3 questions + fixes
      expect(getTreeForExercise(trees, t.exerciseId)).toBe(t);
    }
  });

  it('every tree has a root and reachable fix nodes with arrows', () => {
    for (const t of trees) {
      expect(t.nodes[t.root]).toBeDefined();
      const arrows = collectTreeArrows(t);
      expect(arrows.length).toBeGreaterThan(0);
      for (const a of arrows) {
        expect(['ok', 'error']).toContain(a.color);
        expect(a.from).toHaveLength(3);
        expect(a.to).toHaveLength(3);
      }
      // All yes/no targets resolve to existing nodes or 'fix'
      for (const node of Object.values(t.nodes)) {
        for (const branch of [node.yes, node.no]) {
          expect(branch === 'fix' || t.nodes[branch]).toBeTruthy();
        }
      }
    }
  });

  it('subdivision registry: quads LOW, hamstrings MODERATE + lengthened, pec clavicular HIGH', () => {
    expect(REGIONAL_EMPHASIS.quad_overall.evidence).toBe('LOW');
    expect(REGIONAL_EMPHASIS.hamstrings.evidence).toBe('MODERATE');
    expect(REGIONAL_EMPHASIS.hamstrings.lengthenedTraining).toBe(true);
    expect(REGIONAL_EMPHASIS.pec_clavicular.evidence).toBe('HIGH');
    expect(REGIONAL_EMPHASIS.pec_clavicular.recommendedAngleRangeDeg).toEqual([30, 45]);
  });

  it('angle guidance: overload outranks rotation', () => {
    expect(ANGLE_GUIDANCE.en).toMatch(/overload outranks/i);
  });

  it('getSubdivisions filters by muscle', () => {
    const subs: MuscleSubdivision[] = [
      { id: 'pec_clavicular', muscleId: 'pectoralis_major', name: { ar: '', en: '' }, fiberAngleDeg: 35, meshIds: [], actions: [], evidence: 'HIGH' },
      { id: 'pec_sternal', muscleId: 'pectoralis_major', name: { ar: '', en: '' }, fiberAngleDeg: 15, meshIds: [], actions: [], evidence: 'HIGH' },
      { id: 'quad_rectus', muscleId: 'quadriceps', name: { ar: '', en: '' }, fiberAngleDeg: 90, meshIds: [], actions: [], evidence: 'LOW' },
    ];
    expect(getSubdivisions(subs, 'pectoralis_major')).toHaveLength(2);
    expect(getSubdivisions(subs, 'quadriceps')).toHaveLength(1);
  });
});