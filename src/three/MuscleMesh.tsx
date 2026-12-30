// Clickable/hoverable muscle mesh. Matte semi-metallic tissue material (§2.3):
// roughness 0.55–0.75, metalness 0.05–0.15, desaturated deep-red with emissive floor 0.03.
// Selection: emissiveIntensity animates 0.0 → 0.35 over 200ms. No outlines/bloom.

import { useRef, useMemo } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { MUSCLE_MATERIAL, SELECTION, TOKENS } from '../styles/tokens';

export type MeshColorMode =
  | { kind: 'tissue' }
  | { kind: 'heatmap'; color: string }
  | { kind: 'pain'; color: string };

export interface MuscleMeshProps {
  meshId: string;
  position: [number, number, number];
  scale?: [number, number, number];
  rotation?: [number, number, number];
  geometry?: 'sphere' | 'capsule' | 'box';
  colorMode?: MeshColorMode;
  selected?: boolean;
  dimmed?: boolean;
  onSelect?: (meshId: string) => void;
  onHover?: (meshId: string | null) => void;
}

export function MuscleMesh({
  meshId,
  position,
  scale = [1, 1, 1],
  rotation = [0, 0, 0],
  geometry = 'sphere',
  colorMode = { kind: 'tissue' },
  selected = false,
  dimmed = false,
  onSelect,
  onHover,
}: MuscleMeshProps) {
  const matRef = useRef<THREE.MeshStandardMaterial>(null);
  const targetIntensity = useRef(0);

  const baseColor = useMemo(() => {
    if (colorMode.kind === 'heatmap') return colorMode.color;
    if (colorMode.kind === 'pain') return colorMode.color;
    return MUSCLE_MATERIAL.color;
  }, [colorMode]);

  // Emissive selection animation: 0.0 → 0.35 over 200ms (§2.3).
  useFrame((_, delta) => {
    const mat = matRef.current;
    if (!mat) return;
    targetIntensity.current = selected ? SELECTION.targetIntensity : MUSCLE_MATERIAL.emissiveIntensity;
    const step = delta * (SELECTION.targetIntensity / (SELECTION.durationMs / 1000));
    if (mat.emissiveIntensity < targetIntensity.current) {
      mat.emissiveIntensity = Math.min(targetIntensity.current, mat.emissiveIntensity + step);
    } else if (mat.emissiveIntensity > targetIntensity.current) {
      mat.emissiveIntensity = Math.max(targetIntensity.current, mat.emissiveIntensity - step);
    }
  });

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onSelect?.(meshId);
  };

  const emissiveColor =
    colorMode.kind === 'heatmap'
      ? colorMode.color
      : colorMode.kind === 'pain'
        ? colorMode.color
        : TOKENS.accentData;

  return (
    <mesh
      name={meshId}
      position={position}
      scale={dimmed ? [scale[0] * 0.98, scale[1] * 0.98, scale[2] * 0.98] : scale}
      rotation={rotation}
      onClick={handleClick}
      onPointerOver={(e) => {
        e.stopPropagation();
        onHover?.(meshId);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        onHover?.(null);
        document.body.style.cursor = 'auto';
      }}
    >
      {geometry === 'sphere' && <sphereGeometry args={[1, 28, 20]} />}
      {geometry === 'capsule' && <capsuleGeometry args={[0.5, 1, 8, 16]} />}
      {geometry === 'box' && <boxGeometry args={[1, 1, 1]} />}
      <meshStandardMaterial
        ref={matRef}
        color={baseColor}
        roughness={MUSCLE_MATERIAL.roughness}
        metalness={MUSCLE_MATERIAL.metalness}
        emissive={emissiveColor}
        emissiveIntensity={MUSCLE_MATERIAL.emissiveIntensity}
        transparent={dimmed}
        opacity={dimmed ? 0.35 : 1}
      />
    </mesh>
  );
}