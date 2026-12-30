// swapScorer — "Machine Busy!" / "الجهاز مشغول!"
// score = 100 × (
//   0.30·muscleOverlap + 0.20·fiberAngleMatch + 0.15·resistanceCurveMatch
//  +0.15·movementPatternMatch + 0.20·jointSafetyBonus
// )
// HARD FILTERS: equipment ⊆ user's profile; no exercise contraindicated by active pain flags.
// Tie-break: lower difficulty, then fewer equipment changes.

import type { Exercise, JointId, PainFlag } from '../types';

export interface SwapReason {
  key: 'fiberAngle' | 'resistanceCurve' | 'jointSafe' | 'muscleOverlap';
  weight: number;
}

export interface SwapCandidate {
  exercise: Exercise;
  matchScore: number; // 0–100
  reasons: SwapReason[];
}

export interface SwapQuery {
  busyExercise: Exercise;
  allExercises: Exercise[];
  userEquipment: string[]; // equipment tags available at the user's gym
  painFlags: JointId[];
  painMatrix: PainFlag[];
}

function muscleOverlap(target: Exercise, candidate: Exercise): number {
  const t = new Set<string>();
  for (const p of target.primaryMuscles) t.add(p.muscleId);
  for (const s of target.secondaryMuscles) t.add(s.muscleId);
  if (t.size === 0) return 0;
  let hits = 0;
  const cPrim = new Map<string, number>();
  for (const p of candidate.primaryMuscles) cPrim.set(p.muscleId, p.weight);
  const cSec = new Map<string, number>();
  for (const s of candidate.secondaryMuscles) cSec.set(s.muscleId, s.weight);
  for (const id of t) {
    if (cPrim.has(id)) hits += 1;
    else if (cSec.has(id)) hits += 0.5;
  }
  return Math.min(1, hits / t.size);
}

function fiberAngleMatch(target: Exercise, candidate: Exercise): number {
  const tf = target.fiberAngles;
  const cf = candidate.fiberAngles;
  if (tf.length === 0 || cf.length === 0) return 0.5;
  // Match each target angle to its closest candidate angle; average the similarities.
  let sum = 0;
  for (const t of tf) {
    let best = 0;
    for (const c of cf) best = Math.max(best, 1 - Math.min(Math.abs(t - c), 90) / 90);
    sum += best;
  }
  return sum / tf.length;
}

function resistanceCurveMatch(target: Exercise, candidate: Exercise): number {
  if (target.resistanceProfile === candidate.resistanceProfile) return 1;
  const adjacent: Record<string, string[]> = {
    ascending: ['bell', 'variable'],
    descending: ['bell', 'variable'],
    bell: ['ascending', 'descending', 'variable'],
    flat: ['variable'],
    variable: ['bell', 'flat'],
  };
  return (adjacent[target.resistanceProfile] ?? []).includes(candidate.resistanceProfile) ? 0.5 : 0;
}

function movementPatternMatch(target: Exercise, candidate: Exercise): number {
  return target.movementPattern === candidate.movementPattern ? 1 : 0;
}

/** −10 pts per (pain-listed joint × jointStress score 3). Scaled to 0..1 over the 0.20 weight. */
function jointSafetyBonus(candidate: Exercise, painFlags: JointId[], painMatrix: PainFlag[]): number {
  void painMatrix;
  let penalty = 0;
  for (const js of candidate.jointStress) {
    if (painFlags.includes(js.joint) && js.score === 3) penalty += 10;
  }
  return Math.max(0, 1 - penalty / 100);
}

function isContraindicated(ex: Exercise, painFlags: JointId[], painMatrix: PainFlag[]): boolean {
  return painMatrix.some((pf) => painFlags.includes(pf.joint) && pf.contraindicatedExerciseIds.includes(ex.id));
}

function equipmentChanges(target: Exercise, candidate: Exercise): number {
  const t = new Set(target.equipment);
  const c = new Set(candidate.equipment);
  let diff = 0;
  for (const e of t) if (!c.has(e)) diff++;
  for (const e of c) if (!t.has(e)) diff++;
  return diff;
}

export function findSwaps(query: SwapQuery, topN = 3): SwapCandidate[] {
  const { busyExercise: target, allExercises, userEquipment, painFlags, painMatrix } = query;
  const userEq = new Set(userEquipment);
  const candidates: SwapCandidate[] = [];

  for (const cand of allExercises) {
    if (cand.id === target.id) continue;
    // HARD FILTERS
    if (!cand.equipment.every((e) => userEq.has(e))) continue;
    if (isContraindicated(cand, painFlags, painMatrix)) continue;

    const overlap = muscleOverlap(target, cand);
    const fiber = fiberAngleMatch(target, cand);
    const curve = resistanceCurveMatch(target, cand);
    const pattern = movementPatternMatch(target, cand);
    const safety = jointSafetyBonus(cand, painFlags, painMatrix);

    const score = Math.round(100 * (0.3 * overlap + 0.2 * fiber + 0.15 * curve + 0.15 * pattern + 0.2 * safety));

    const reasons: SwapReason[] = [];
    if (overlap >= 0.6) reasons.push({ key: 'muscleOverlap', weight: overlap });
    if (fiber >= 0.8) reasons.push({ key: 'fiberAngle', weight: fiber });
    if (curve >= 1) reasons.push({ key: 'resistanceCurve', weight: curve });
    if (safety === 1 && painFlags.length > 0) reasons.push({ key: 'jointSafe', weight: safety });

    candidates.push({ exercise: cand, matchScore: score, reasons });
  }

  candidates.sort((a, b) => {
    if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore;
    if (a.exercise.difficulty !== b.exercise.difficulty) return a.exercise.difficulty - b.exercise.difficulty;
    return equipmentChanges(target, a.exercise) - equipmentChanges(target, b.exercise);
  });

  return candidates.slice(0, topN);
}