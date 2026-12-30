// gymMath — pure TS. Warm-up pyramid + greedy plate calculator (metric & imperial).

export interface WarmupSet {
  pctOfWorking: number; // 50 | 70 | 85
  weight: number;
  reps: string; // '8–10' | '5' | '3'
  microRestSec: [number, number]; // 60–90
}

export const WARMUP_GENERAL_RAMP_MIN: [number, number] = [5, 10];
export const WARMUP_MICRO_REST_SEC: [number, number] = [60, 90];

/** Warm-up Pyramid: 50%×8–10, 70%×5, 85%×3 of working weight. Working 100 → 50/70/85. */
export function warmupPyramid(workingWeightKg: number): WarmupSet[] {
  return [
    { pctOfWorking: 0.5, weight: round1(workingWeightKg * 0.5), reps: '8–10', microRestSec: WARMUP_MICRO_REST_SEC },
    { pctOfWorking: 0.7, weight: round1(workingWeightKg * 0.7), reps: '5', microRestSec: WARMUP_MICRO_REST_SEC },
    { pctOfWorking: 0.85, weight: round1(workingWeightKg * 0.85), reps: '3', microRestSec: WARMUP_MICRO_REST_SEC },
  ];
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

// ---- Plate calculator ----

export const METRIC = {
  barKg: 20,
  platesPerSide: [25, 20, 15, 10, 5, 2.5, 1.25, 0.5, 0.25],
} as const;

export const IMPERIAL = {
  barLb: 45,
  platesPerSide: [45, 35, 25, 10, 5, 2.5], // standard lb plates
} as const;

export interface PlateBreakdown {
  ok: boolean;
  perSide: number[]; // largest-first
  remainder: number; // weight left over after greedy (0 = exact)
  targetWeight: number;
  barWeight: number;
  unit: 'kg' | 'lb';
  nearestAlternative?: { perSide: number[]; totalWeight: number; delta: number };
  reason?: 'under_bar' | 'not_representable';
}

/** Greedy Plate Calculator: largest-first, symmetric L/R. */
export function calculatePlates(
  targetWeight: number,
  unit: 'metric' | 'imperial' = 'metric',
  availablePlates?: number[],
): PlateBreakdown {
  const cfg = unit === 'metric' ? METRIC : IMPERIAL;
  const bar = unit === 'metric' ? METRIC.barKg : IMPERIAL.barLb;
  const plates = availablePlates ?? [...cfg.platesPerSide];
  const sorted = [...plates].sort((a, b) => b - a);

  if (targetWeight < bar) {
    return { ok: false, perSide: [], remainder: 0, targetWeight, barWeight: bar, unit: unit === 'metric' ? 'kg' : 'lb', reason: 'under_bar' };
  }

  let remaining = (targetWeight - bar) / 2; // per side
  const perSide: number[] = [];
  for (const p of sorted) {
    while (remaining >= p - 1e-9) {
      perSide.push(p);
      remaining = roundTo(remaining - p, 4);
    }
  }

  if (remaining > 1e-9) {
    // Not representable → nearest representable suggestion + delta.
    const alt = nearestRepresentable(targetWeight, bar, sorted, unit === 'metric' ? 'kg' : 'lb');
    return {
      ok: false,
      perSide,
      remainder: remaining * 2,
      targetWeight,
      barWeight: bar,
      unit: unit === 'metric' ? 'kg' : 'lb',
      nearestAlternative: alt,
      reason: 'not_representable',
    };
  }

  return { ok: true, perSide, remainder: 0, targetWeight, barWeight: bar, unit: unit === 'metric' ? 'kg' : 'lb' };
}

function roundTo(n: number, d: number): number {
  const f = 10 ** d;
  return Math.round(n * f) / f;
}

/** Search downward/upward for the closest load representable with the given plates. */
function nearestRepresentable(
  target: number,
  bar: number,
  plates: number[],
  unit: 'kg' | 'lb',
): { perSide: number[]; totalWeight: number; delta: number } {
  let best: { perSide: number[]; totalWeight: number; delta: number } | null = null;
  // Bounded search over representable totals near the target.
  const maxPerSide = plates.reduce((s, p) => s + p, 0) * 4;
  for (let side = 0; side <= maxPerSide * 2; side += 0.25) {
    const total = bar + side * 2;
    if (Math.abs(total - target) > 40) continue;
    const breakdown = greedyExact(side, plates);
    if (breakdown === null) continue;
    const delta = total - target;
    if (!best || Math.abs(delta) < Math.abs(best.delta)) {
      best = { perSide: breakdown, totalWeight: total, delta: roundTo(delta, 2) };
    }
  }
  void unit;
  return best ?? { perSide: [], totalWeight: bar, delta: roundTo(bar - target, 2) };
}

function greedyExact(perSideTarget: number, plates: number[]): number[] | null {
  const sorted = [...plates].sort((a, b) => b - a);
  const out: number[] = [];
  let rem = perSideTarget;
  for (const p of sorted) {
    while (rem >= p - 1e-9) {
      out.push(p);
      rem = roundTo(rem - p, 4);
    }
  }
  return rem > 1e-9 ? null : out;
}

/** L/R imbalance warning chip: >5% between sides. One side empty → unilateral, no warning. */
export function imbalanceWarning(weightL: number | undefined, weightR: number | undefined): boolean {
  if (weightL === undefined || weightR === undefined) return false;
  if (weightL === 0 || weightR === 0) return false;
  const diff = Math.abs(weightL - weightR);
  const avg = (weightL + weightR) / 2;
  return diff / avg > 0.05;
}

/** Smart rest timer (advisory): longer for compound/heavy based on last-set RIR. */
export function suggestedRestSec(isCompound: boolean, lastSetRir: number | undefined): number {
  const heavy = (lastSetRir ?? 3) <= 1;
  if (isCompound) return heavy ? 180 : 150; // 2–3 min
  return heavy ? 120 : 75; // 60–90s isolation (heavy isolation gets a bit more)
}