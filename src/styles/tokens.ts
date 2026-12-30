// Single source of truth for brand colors — consumed by both Tailwind/globals.css
// (via CSS custom properties) and Three.js materials. Do not diverge.

export const TOKENS = {
  bgOled: '#0A0D10',
  surface: '#141920',
  border: '#222B35',
  accentOk: '#22C55E',
  accentData: '#06B6D4',
  accentError: '#EF4444',
  accentWarn: '#F59E0B',
  textPrimary: '#E6EDF3',
  textMuted: '#8B98A5',
  muscleTissue: '#7A2E2E', // desaturated deep-red matte
  muscleTissueEmissive: 0.03,
} as const;

export type TokenName = keyof typeof TOKENS;

/** Apply tokens as CSS custom properties on :root (called from globals.css bootstrap). */
export function applyTokens(): void {
  const root = document.documentElement;
  root.style.setProperty('--bg-oled', TOKENS.bgOled);
  root.style.setProperty('--surface', TOKENS.surface);
  root.style.setProperty('--border', TOKENS.border);
  root.style.setProperty('--accent-ok', TOKENS.accentOk);
  root.style.setProperty('--accent-data', TOKENS.accentData);
  root.style.setProperty('--accent-error', TOKENS.accentError);
  root.style.setProperty('--accent-warn', TOKENS.accentWarn);
  root.style.setProperty('--text-primary', TOKENS.textPrimary);
  root.style.setProperty('--text-muted', TOKENS.textMuted);
}

/** Muscle-tissue material parameters (§2.3): matte, subtle SSS feel via low emissive floor. */
export const MUSCLE_MATERIAL = {
  color: TOKENS.muscleTissue,
  roughness: 0.7,
  metalness: 0.08,
  emissive: TOKENS.muscleTissue,
  emissiveIntensity: TOKENS.muscleTissueEmissive,
} as const;

/** Selection highlight: emissiveIntensity animates 0.0 → 0.35 over 200ms. */
export const SELECTION = {
  targetIntensity: 0.35,
  durationMs: 200,
} as const;