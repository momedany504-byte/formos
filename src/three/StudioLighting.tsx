// Studio lighting (§2.3): dramatic Key Light (warm-neutral, ~45° above-front),
// subtle Rim Light (cool #06B6D4-tinted, behind subject), low ambient fill.
// No flat default lighting.

import { TOKENS } from '../styles/tokens';

export function StudioLighting() {
  return (
    <>
      {/* Low ambient fill */}
      <ambientLight intensity={0.25} color={TOKENS.textPrimary} />
      {/* Key light: warm-neutral, ~45° above-front-right */}
      <directionalLight
        position={[2.2, 2.8, 2.4]}
        intensity={2.1}
        color="#FFF4E0"
        castShadow={false}
      />
      {/* Secondary soft fill from the front-left, much dimmer */}
      <directionalLight position={[-1.8, 1.2, 2.0]} intensity={0.5} color="#E8EEF5" />
      {/* Rim light: cool cyan-tinted, behind the subject for silhouette separation */}
      <directionalLight position={[0, 2.0, -2.6]} intensity={1.4} color={TOKENS.accentData} />
      {/* Faint warm bounce from below-front (gym floor feel) */}
      <pointLight position={[0, 0.2, 1.6]} intensity={0.15} color="#FFD9A0" distance={4} />
    </>
  );
}