// Animated 3D force-path arrow (§2.3): TubeGeometry along a CatmullRomCurve3 with an
// animated dashed texture flowing along the path. Green = correct, Red = wrong.
// Animation respects prefers-reduced-motion (flow disabled).

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { ForceArrow as ForceArrowData } from '../types';
import { TOKENS } from '../styles/tokens';

function makeDashTexture(color: string): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 8;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = 'rgba(0,0,0,0)';
  ctx.fillRect(0, 0, 64, 8);
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 36, 8); // dash
  // gap 28px
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(6, 1);
  return tex;
}

const reducedMotion =
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function ForceArrow({ arrow, active = true }: { arrow: ForceArrowData; active?: boolean }) {
  const texRef = useRef<THREE.Texture | null>(null);
  const matRef = useRef<THREE.MeshBasicMaterial>(null);

  const color = arrow.color === 'ok' ? TOKENS.accentOk : TOKENS.accentError;

  const { curve, tubeGeo, endPos, endQuat } = useMemo(() => {
    const from = new THREE.Vector3(...arrow.from);
    const to = new THREE.Vector3(...arrow.to);
    const mid = from.clone().lerp(to, 0.5);
    // Slight arc so the path reads as a force line, not a ruler.
    mid.y += 0.06;
    const curve = new THREE.CatmullRomCurve3([from, mid, to]);
    const tubeGeo = new THREE.TubeGeometry(curve, 32, 0.018, 8, false);
    const dir = to.clone().sub(mid).normalize();
    const endQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    return { curve, tubeGeo, endPos: to, endQuat };
  }, [arrow.from, arrow.to]);

  const texture = useMemo(() => {
    const t = makeDashTexture(color);
    texRef.current = t;
    return t;
  }, [color]);

  // Animated flow along the path; disabled under prefers-reduced-motion.
  useFrame((_, delta) => {
    if (!reducedMotion && active && texRef.current) {
      texRef.current.offset.x -= delta * 1.6;
    }
    if (matRef.current) {
      matRef.current.opacity = active ? 0.95 : 0.25;
    }
  });

  void curve;

  return (
    <group>
      <mesh geometry={tubeGeo}>
        <meshBasicMaterial
          ref={matRef}
          map={texture}
          color={color}
          transparent
          opacity={0.95}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      {/* Arrowhead cone at the target end */}
      <mesh position={endPos} quaternion={endQuat}>
        <coneGeometry args={[0.045, 0.12, 12]} />
        <meshBasicMaterial color={color} toneMapped={false} />
      </mesh>
    </group>
  );
}