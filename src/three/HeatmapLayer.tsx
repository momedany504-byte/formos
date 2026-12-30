// 3D Recovery Heatmap (§9.4): 14-day window on the same model.
// #EF4444 fatigued (stimulus within recovery timeline), #22C55E ready,
// #F59E0B neglected (no direct stimulus in 14 days). Colors come from tokens —
// identical to UI chips and gauges.

import { useMemo } from 'react';
import type { Muscle } from '../types';
import { TOKENS } from '../styles/tokens';
import type { MeshColorMode } from './MuscleMesh';

export type RecoveryState = 'ready' | 'fatigued' | 'neglected';

export interface HeatmapInput {
  muscles: Muscle[];
  /** muscleId → hours since last direct stimulus (Infinity = never trained) */
  hoursSinceStimulus: Record<string, number>;
  /** muscleId → recovery hours required for that muscle's last stimulus */
  recoveryHours: Record<string, number>;
}

export function computeRecoveryState(input: HeatmapInput, muscle: Muscle): RecoveryState {
  const since = input.hoursSinceStimulus[muscle.id];
  const req = input.recoveryHours[muscle.id] ?? 72;
  if (since === undefined || !isFinite(since)) return 'neglected'; // no direct stimulus in 14 days
  if (since >= req) return 'ready';
  return 'fatigued';
}

export function recoveryColor(state: RecoveryState): string {
  switch (state) {
    case 'ready':
      return TOKENS.accentOk;
    case 'fatigued':
      return TOKENS.accentError;
    case 'neglected':
      return TOKENS.accentWarn;
  }
}

/** Map every muscle meshId (including fallback _L variants) to its heatmap color mode. */
export function useHeatmapColorModes(input: HeatmapInput | null): (meshId: string) => MeshColorMode | undefined {
  return useMemo(() => {
    if (!input) return () => undefined;
    const byBase = new Map<string, MeshColorMode>();
    for (const m of input.muscles) {
      const state = computeRecoveryState(input, m);
      const mode: MeshColorMode = { kind: 'heatmap', color: recoveryColor(state) };
      byBase.set(m.meshId, mode);
      byBase.set(`${m.meshId}_L`, mode);
    }
    return (meshId: string) => byBase.get(meshId);
  }, [input]);
}

/** Pain Shield overlay: flagged joints' associated muscles glow amber (#F59E0B). */
export function painOverlayForMuscles(muscleIds: Set<string>): (meshId: string) => MeshColorMode | undefined {
  return (meshId: string) => {
    const base = meshId.replace(/_L$/, '');
    if (muscleIds.has(base) || muscleIds.has(meshId)) {
      return { kind: 'pain', color: TOKENS.accentWarn };
    }
    return undefined;
  };
}