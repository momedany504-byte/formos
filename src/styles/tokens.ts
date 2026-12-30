// Single source of truth for brand colors — consumed by both Tailwind/globals.css
// (via CSS custom properties) and Three.js materials. Do not diverge.
// Dark Athletic design system — calm, comfortable, spacious deep slate.
//
// Palette:
//   App background  #0B0F14
//   Surface / Cards #121821
//   Elevated        #18202C
//   Borders         rgba(255,255,255,0.07)
//   Primary         #10B981 (Emerald)
//   Secondary       #0EA5E9 (Sky Cyan)
//   Warning         #F59E0B (Amber)
//   Error           #EF4444

export const TOKENS = {
  bgOled: '#0B0F14',
  surface: '#121821',
  elevated: '#18202C',
  border: 'rgba(255, 255, 255, 0.07)',
  accentOk: '#10B981',
  accentData: '#0EA5E9',
  accentError: '#EF4444',
  accentWarn: '#F59E0B',
  textPrimary: '#F8FAFC',
  textMuted: '#94A3B8',
  muscleTissue: '#7A2E2E',
  muscleTissueEmissive: 0.03,
} as const;

export type TokenName = keyof typeof TOKENS;

/** Muscle-tissue material parameters: matte, subtle SSS feel via low emissive floor. */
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

export function applyTokens(): void {
  const root = document.documentElement;
  root.style.setProperty('--bg-oled', TOKENS.bgOled);
  root.style.setProperty('--surface', TOKENS.surface);
  root.style.setProperty('--elevated', TOKENS.elevated);
  root.style.setProperty('--border', TOKENS.border);
  root.style.setProperty('--accent-ok', TOKENS.accentOk);
  root.style.setProperty('--accent-data', TOKENS.accentData);
  root.style.setProperty('--accent-error', TOKENS.accentError);
  root.style.setProperty('--accent-warn', TOKENS.accentWarn);
  root.style.setProperty('--text-primary', TOKENS.textPrimary);
  root.style.setProperty('--text-muted', TOKENS.textMuted);
  root.style.setProperty('--muscle-tissue', TOKENS.muscleTissue);
  root.style.setProperty('--muscle-tissue-emissive', TOKENS.muscleTissueEmissive.toString());
}