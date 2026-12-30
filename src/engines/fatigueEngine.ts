// fatigueEngine — pure TS. RPE/RIR mapping, MEV/MAV/MRV landmarks, recovery timelines,
// readiness multiplier, deload triggers, Pain Shield filters.

import type { Bi, Exercise, JointId, PainFlag } from '../types';
import type { StoredSessionLike } from './fatigueTypes';

export type { Exercise };

/** RPE10=0RIR … RPE7=3RIR. */
export function rpeToRir(rpe: number): number {
  return Math.max(0, Math.min(10, 10 - Math.round(rpe)));
}
export function rirToRpe(rir: number): number {
  return Math.max(0, Math.min(10, 10 - Math.round(rir)));
}

/** Optimal RIR band for volume efficiency & recovery: 2–3. */
export const OPTIMAL_RIR: [number, number] = [2, 3];

export function isInOptimalRir(rir: number): boolean {
  return rir >= OPTIMAL_RIR[0] && rir <= OPTIMAL_RIR[1];
}

/** Auto-regulation: adjust next-session load by targetRPE ± 0.5–1.0 RIR. */
export function nextSessionLoadAdjustment(lastRir: number | undefined, targetRpe = 8): number {
  if (lastRir === undefined) return 0;
  const targetRir = rpeToRir(targetRpe);
  const delta = lastRir - targetRir; // >0 = went too easy
  return Math.max(-1, Math.min(1, delta * 0.5)); // ±0.5–1.0 RIR expressed as load delta factor
}

export type ExperienceLevel = 'beginner' | 'intermediate' | 'advanced';

const LEVEL_SCALE: Record<ExperienceLevel, number> = { beginner: 0.6, intermediate: 1, advanced: 1.2 };

export interface VolumeLandmarks {
  mev: number;
  mav: number;
  mrv: number;
}

/** MEV 8–12 sets; MAV up to ~1.5×MEV; MRV ~1.5–2×MEV. Scaled ×0.6 beginners, ×1.2 advanced. */
export function volumeLandmarks(level: ExperienceLevel): VolumeLandmarks {
  const base = 10; // mid MEV
  const s = LEVEL_SCALE[level];
  return { mev: Math.round(base * s), mav: Math.round(base * 1.5 * s), mrv: Math.round(base * 1.75 * s) };
}

export type VolumeStatus = 'below_mev' | 'in_band' | 'above_mav' | 'above_mrv';

export function volumeStatus(sets: number, lm: VolumeLandmarks): VolumeStatus {
  if (sets < lm.mev) return 'below_mev';
  if (sets <= lm.mav) return 'in_band';
  if (sets <= lm.mrv) return 'above_mav';
  return 'above_mrv';
}

/** Local muscle recovery: 48–72h, up to 96h after intense eccentric work or for beginners. */
export function recoveryHoursFor(exercise: Exercise | undefined, level: ExperienceLevel, hadIntenseEccentric: boolean): number {
  let hours = 72;
  if (level === 'beginner') hours = 96;
  if (hadIntenseEccentric) hours = Math.max(hours, 96);
  if (exercise?.lengthenedPartialsRecommended && !hadIntenseEccentric) hours = Math.max(hours, 72);
  return hours;
}

/** Systemic fatigue: 7–14 days. Sleep <6h penalty reduces readiness and flags deload risk. */
export function systemicFatigueDays(): number {
  return 10; // midpoint of 7–14
}

export interface ReadinessInput {
  sleepQuality: 1 | 2 | 3; // 1 poor, 2 ok, 3 good
  nutritionAdherence: 1 | 2 | 3;
  sleepHours?: number;
}

/** Two questions → session volume multiplier 0.8 / 1.0 / 1.2. Sleep <6h caps at 0.8. */
export function readinessMultiplier(input: ReadinessInput): { multiplier: 0.8 | 1 | 1.2; sleepPenalty: boolean } {
  const score = input.sleepQuality + input.nutritionAdherence;
  let multiplier: 0.8 | 1 | 1.2;
  if (score <= 3) multiplier = 0.8;
  else if (score <= 5) multiplier = 1;
  else multiplier = 1.2;
  const sleepPenalty = (input.sleepHours ?? 8) < 6;
  if (sleepPenalty) multiplier = 0.8;
  return { multiplier, sleepPenalty };
}

export interface DeloadSignal {
  performanceDeclineWeeks: number; // consecutive weeks of decline or elevated RPE
  systemicMarkers: boolean; // sleep↓, motivation↓, joint pain
}

/** Deload trigger: decline/elevated RPE 2+ consecutive weeks OR systemic markers. */
export function deloadTriggered(signal: DeloadSignal): boolean {
  return signal.performanceDeclineWeeks >= 2 || signal.systemicMarkers;
}

/** 1-week deload proposal: volume −30–50% or intensity −10–20%. */
export function deloadProposal(): { volumeRange: [number, number]; intensityRange: [number, number] } {
  return { volumeRange: [0.5, 0.7], intensityRange: [0.8, 0.9] };
}

/** Natural cadence: 1 week per 4–8 weeks. */
export function deloadCadenceWeeks(): [number, number] {
  return [4, 8];
}

// ---- Pain Shield (§8.3) ----

export interface PainShieldResult {
  contraindicated: Exercise[];
  modified: { exercise: Exercise; change: string }[];
  flaggedJoints: JointId[];
  protocols: string[];
}

export function applyPainShield(
  exercises: Exercise[],
  painFlags: JointId[],
  painMatrix: PainFlag[],
  localize: (b: Bi) => string,
): PainShieldResult {
  const contraindicated: Exercise[] = [];
  const modified: { exercise: Exercise; change: string }[] = [];
  const flaggedJoints: JointId[] = [];
  const protocols: string[] = [];

  for (const pf of painMatrix) {
    if (!painFlags.includes(pf.joint)) continue;
    flaggedJoints.push(pf.joint);
    for (const id of pf.contraindicatedExerciseIds) {
      const ex = exercises.find((e) => e.id === id);
      if (ex) contraindicated.push(ex);
    }
    for (const mod of pf.modifications) {
      const ex = exercises.find((e) => e.id === mod.exerciseId);
      if (ex) modified.push({ exercise: ex, change: localize(mod.change) });
    }
    if (pf.protocol) protocols.push(localize(pf.protocol));
  }
  return { contraindicated, modified, flaggedJoints, protocols };
}

export type { StoredSessionLike };