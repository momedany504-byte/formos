import type { CSSProperties } from 'react';

/** Inline style shorthand that sets the --glow-accent custom property (TS-safe cast). */
export function glow(accent: string): CSSProperties {
  return { '--glow-accent': accent } as CSSProperties;
}
