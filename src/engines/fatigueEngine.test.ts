import { describe, it, expect } from 'vitest';
import {
  rpeToRir,
  rirToRpe,
  isInOptimalRir,
  volumeLandmarks,
  volumeStatus,
  recoveryHoursFor,
  readinessMultiplier,
  deloadTriggered,
  deloadProposal,
  deloadCadenceWeeks,
  applyPainShield,
  nextSessionLoadAdjustment,
} from './fatigueEngine';
import type { Exercise, JointId, PainFlag } from '../types';

describe('RPE/RIR mapping', () => {
  it('RPE10=0RIR … RPE7=3RIR', () => {
    expect(rpeToRir(10)).toBe(0);
    expect(rpeToRir(9)).toBe(1);
    expect(rpeToRir(8)).toBe(2);
    expect(rpeToRir(7)).toBe(3);
    expect(rirToRpe(0)).toBe(10);
    expect(rirToRpe(3)).toBe(7);
  });
  it('optimal RIR 2–3', () => {
    expect(isInOptimalRir(2)).toBe(true);
    expect(isInOptimalRir(3)).toBe(true);
    expect(isInOptimalRir(1)).toBe(false);
    expect(isInOptimalRir(4)).toBe(false);
  });
  it('auto-regulation clamps to ±1 RIR', () => {
    // lastRir 0 (too heavy) vs target 8 RPE (=2 RIR) → reduce load (negative), clamped to −1.
    expect(nextSessionLoadAdjustment(0, 8)).toBe(-1);
    // lastRir 5 (too easy) → increase load, clamped to +1.
    expect(nextSessionLoadAdjustment(5, 8)).toBe(1);
    expect(nextSessionLoadAdjustment(3, 8)).toBeCloseTo(0.5);
    expect(Math.abs(nextSessionLoadAdjustment(9, 8))).toBeLessThanOrEqual(1);
  });
});

describe('volume landmarks', () => {
  it('intermediate: MEV 10, MAV 15, MRV ~17–18', () => {
    const lm = volumeLandmarks('intermediate');
    expect(lm.mev).toBe(10);
    expect(lm.mav).toBe(15);
    expect(lm.mrv).toBeGreaterThanOrEqual(15);
    expect(lm.mrv).toBeLessThanOrEqual(20);
  });
  it('beginner scales ×0.6', () => {
    const lm = volumeLandmarks('beginner');
    expect(lm.mev).toBe(6);
  });
  it('advanced scales ×1.2', () => {
    const lm = volumeLandmarks('advanced');
    expect(lm.mev).toBe(12);
  });
  it('status bands', () => {
    const lm = volumeLandmarks('intermediate');
    expect(volumeStatus(5, lm)).toBe('below_mev');
    expect(volumeStatus(12, lm)).toBe('in_band');
    expect(volumeStatus(16, lm)).toBe('above_mav');
    expect(volumeStatus(19, lm)).toBe('above_mrv');
  });
});

describe('recovery timelines', () => {
  const ex: Exercise = {
    id: 'x', slug: 'x', name: { ar: '', en: '' }, movementPattern: 'isolation', equipment: [],
    primaryMuscles: [], secondaryMuscles: [], stabilizers: [], fiberAngles: [],
    resistanceProfile: 'flat', jointStress: [], evidenceBadge: 'HIGH', difficulty: 1,
    instructions: [], commonMistakes: [],
  };
  it('local muscle 48–72h; 96h after intense eccentric or beginner', () => {
    expect(recoveryHoursFor(undefined, 'intermediate', false)).toBe(72);
    expect(recoveryHoursFor(undefined, 'intermediate', true)).toBe(96);
    expect(recoveryHoursFor(undefined, 'beginner', false)).toBe(96);
    expect(recoveryHoursFor({ ...ex, lengthenedPartialsRecommended: true }, 'intermediate', false)).toBeGreaterThanOrEqual(72);
  });
});

describe('readiness multiplier', () => {
  it('two questions → 0.8 / 1.0 / 1.2', () => {
    expect(readinessMultiplier({ sleepQuality: 1, nutritionAdherence: 1 }).multiplier).toBe(0.8);
    expect(readinessMultiplier({ sleepQuality: 2, nutritionAdherence: 2 }).multiplier).toBe(1);
    expect(readinessMultiplier({ sleepQuality: 3, nutritionAdherence: 3 }).multiplier).toBe(1.2);
  });
  it('sleep <6h penalty → 0.8 + flag', () => {
    const r = readinessMultiplier({ sleepQuality: 3, nutritionAdherence: 3, sleepHours: 5 });
    expect(r.multiplier).toBe(0.8);
    expect(r.sleepPenalty).toBe(true);
  });
});

describe('deload', () => {
  it('trigger: 2+ consecutive decline weeks OR systemic markers', () => {
    expect(deloadTriggered({ performanceDeclineWeeks: 1, systemicMarkers: false })).toBe(false);
    expect(deloadTriggered({ performanceDeclineWeeks: 2, systemicMarkers: false })).toBe(true);
    expect(deloadTriggered({ performanceDeclineWeeks: 0, systemicMarkers: true })).toBe(true);
  });
  it('proposal bands: volume −30–50%, intensity −10–20%', () => {
    const p = deloadProposal();
    expect(p.volumeRange).toEqual([0.5, 0.7]);
    expect(p.intensityRange).toEqual([0.8, 0.9]);
  });
  it('cadence 1 week per 4–8 weeks', () => {
    expect(deloadCadenceWeeks()).toEqual([4, 8]);
  });
});

describe('Pain Shield', () => {
  const exercises: Exercise[] = [
    {
      id: 'cable_fly', slug: 'cf', name: { ar: '', en: '' }, movementPattern: 'push_horizontal', equipment: ['cable'],
      primaryMuscles: [{ muscleId: 'pectoralis_major', weight: 1 }], secondaryMuscles: [], stabilizers: [],
      fiberAngles: [25], resistanceProfile: 'bell', jointStress: [{ joint: 'shoulder_anterior', score: 2 }],
      evidenceBadge: 'MODERATE', difficulty: 1, instructions: [], commonMistakes: [],
    },
    {
      id: 'plank', slug: 'pl', name: { ar: '', en: '' }, movementPattern: 'isolation', equipment: ['bodyweight'],
      primaryMuscles: [{ muscleId: 'rect_abdominis', weight: 1 }], secondaryMuscles: [], stabilizers: [],
      fiberAngles: [90], resistanceProfile: 'flat', jointStress: [{ joint: 'lumbar', score: 1 }],
      evidenceBadge: 'MODERATE', difficulty: 1, instructions: [], commonMistakes: [],
    },
  ];
  const matrix: PainFlag[] = [
    {
      joint: 'shoulder_anterior', name: { ar: '', en: '' }, contraindicatedExerciseIds: ['cable_fly'],
      modifications: [{ exerciseId: 'plank', change: { ar: 'عدّل', en: 'modify' } }],
      protocol: { ar: 'بروتوكول', en: 'protocol' },
    },
  ];
  it('contraindicated excluded, modifications + protocols surfaced', () => {
    const r = applyPainShield(exercises, ['shoulder_anterior'] as JointId[], matrix, (c) => c.en);
    expect(r.contraindicated.map((e) => e.id)).toEqual(['cable_fly']);
    expect(r.modified).toHaveLength(1);
    expect(r.protocols).toEqual(['protocol']);
    expect(r.flaggedJoints).toEqual(['shoulder_anterior']);
  });
  it('no flags → nothing filtered', () => {
    const r = applyPainShield(exercises, [], matrix, (c) => c.en);
    expect(r.contraindicated).toHaveLength(0);
  });
});