// biomechEngine — pure TS. Muscle subdivision registry with regional-emphasis data,
// evidence badges, diagnostic-tree lookup, and angle/variation guidance.

import type { Bi, DiagnosticTree, Exercise, ForceArrow, Muscle, MuscleSubdivision } from '../types';

/** Regional-emphasis registry (§8.1). Quads: no proven regional targeting → LOW. Hamstrings: lengthened-training advantage → MODERATE. */
export const REGIONAL_EMPHASIS: Record<
  string,
  { claim: Bi; evidence: 'HIGH' | 'MODERATE' | 'LOW'; recommendedAngleRangeDeg?: [number, number]; lengthenedTraining?: boolean }
> = {
  pec_clavicular: {
    claim: { ar: 'الإنكلين ٣٠–٤٥° يستهدف الترقوي من الصدري بوضوح.', en: 'Incline 30–45° clearly biases the clavicular pec.' },
    evidence: 'HIGH',
    recommendedAngleRangeDeg: [30, 45],
  },
  pec_sternal: {
    claim: { ar: 'البنش المسطح/الانحدار يستهدف العكبي من الصدري.', en: 'Flat/decline pressing biases the sternal pec.' },
    evidence: 'HIGH',
    recommendedAngleRangeDeg: [0, 15],
  },
  delt_lateral_head: {
    claim: { ar: 'العزل الجانبي (ليترال ريز) أفضل تشخيصي للجانبية.', en: 'Lateral raise isolation is the best lateral-delt stimulus.' },
    evidence: 'HIGH',
  },
  delt_rear_head: {
    claim: { ar: 'سحب أفقي/عكسي بعزل خلفي جيد.', en: 'Horizontal abduction/rear-delt isolation works well.' },
    evidence: 'HIGH',
  },
  quad_overall: {
    claim: { ar: 'لا استهداف إقليمي مثبت للرباعية — التطور الكلي هو الأساس.', en: 'No proven regional quad targeting — overall development is the basis.' },
    evidence: 'LOW',
  },
  hamstrings: {
    claim: { ar: 'تدريب الإطالة (نورديك/إكستريك سلبية طويلة) يمنح أفضلية.', en: 'Lengthened training (Nordics/long eccentrics) confers an advantage.' },
    evidence: 'MODERATE',
    lengthenedTraining: true,
  },
};

/** Angle guidance: 1–2 angles per muscle per week; overload outranks rotation. */
export const ANGLE_GUIDANCE: Bi = {
  ar: 'زاوية إلى زاويتين لكل عضلة أسبوعيًا كافية — الزيادة التدريجية للأوزان أهم من تدوير الزوايا.',
  en: 'One to two angles per muscle per week is enough — progressive overload outranks angle rotation.',
};

export function getSubdivisions(subs: MuscleSubdivision[], muscleId: string): MuscleSubdivision[] {
  return subs.filter((s) => s.muscleId === muscleId);
}

export function getTreeForExercise(trees: DiagnosticTree[], exerciseId: string): DiagnosticTree | null {
  return trees.find((t) => t.exerciseId === exerciseId) ?? null;
}

/** Exercises that classify a muscle as Target / Synergist / Stabilizer. */
export function classifyExercises(exercises: Exercise[], muscleId: string): { target: Exercise[]; synergist: Exercise[]; stabilizer: Exercise[] } {
  const target: Exercise[] = [];
  const synergist: Exercise[] = [];
  const stabilizer: Exercise[] = [];
  for (const ex of exercises) {
    if (ex.primaryMuscles.some((p) => p.muscleId === muscleId)) target.push(ex);
    else if (ex.secondaryMuscles.some((s) => s.muscleId === muscleId)) synergist.push(ex);
    else if (ex.stabilizers.includes(muscleId)) stabilizer.push(ex);
  }
  return { target, synergist, stabilizer };
}

/** Best exercises for a subdivision considering regional emphasis. */
export function rankForSubdivision(exercises: Exercise[], sub: MuscleSubdivision): Exercise[] {
  return exercises
    .filter((e) => e.primaryMuscles.some((p) => p.muscleId === sub.muscleId && p.subdivisionId === sub.id))
    .sort((a, b) => {
      // Prefer exercises whose fiber angles match the subdivision's fiber angle.
      const da = Math.min(...a.fiberAngles.map((f) => Math.abs(f - sub.fiberAngleDeg)));
      const db = Math.min(...b.fiberAngles.map((f) => Math.abs(f - sub.fiberAngleDeg)));
      return da - db;
    });
}

/** All force arrows attached to a diagnostic tree's fix nodes (for 3D overlay). */
export function collectTreeArrows(tree: DiagnosticTree): ForceArrow[] {
  const arrows: ForceArrow[] = [];
  for (const node of Object.values(tree.nodes)) {
    if (node.fix?.wrongArrow) arrows.push(node.fix.wrongArrow);
    if (node.fix?.rightArrow) arrows.push(node.fix.rightArrow);
  }
  return arrows;
}

export function musclesForTree(trees: DiagnosticTree[], muscleId: string, muscles: Muscle[]): boolean {
  void muscles;
  return trees.some((t) => collectTreeArrows(t).length > 0 && t.exerciseId.includes(muscleId.slice(0, 3)));
}