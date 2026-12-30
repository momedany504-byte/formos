// Procedural anatomy fallback (§7.1) — a first-class requirement, not a placeholder.
// Lathe/capsule/sphere-based muscle bellies assembled on a body frame. Exposes the SAME
// mesh node names as the real model (muscle_* ids from muscles.json), supports click/hover,
// superficial/deep layer toggling, emissive selection, heatmap colors, and force arrows,
// under the same studio Key+Rim lighting and matte materials.

import { MuscleMesh, type MeshColorMode } from './MuscleMesh';
import { TOKENS } from '../styles/tokens';

const FRAME_COLOR = '#1B222B'; // dark neutral body frame

interface MuscleSpec {
  meshId: string;
  position: [number, number, number];
  scale: [number, number, number];
  rotation?: [number, number, number];
  geometry?: 'sphere' | 'capsule' | 'box';
  deep?: boolean;
}

// Model space: standing figure, y=0 feet → y≈1.75 head top. +z = front.
const MUSCLES: MuscleSpec[] = [
  // --- Chest ---
  { meshId: 'muscle_pectoralis_major', position: [0.115, 1.31, 0.105], scale: [0.115, 0.075, 0.06], rotation: [0.15, 0, -0.1] },
  { meshId: 'muscle_pectoralis_major_L', position: [-0.115, 1.31, 0.105], scale: [0.115, 0.075, 0.06], rotation: [0.15, 0, 0.1] },
  // --- Shoulders / delts ---
  { meshId: 'muscle_deltoid_ant', position: [0.235, 1.415, 0.055], scale: [0.055, 0.07, 0.055] },
  { meshId: 'muscle_deltoid_ant_L', position: [-0.235, 1.415, 0.055], scale: [0.055, 0.07, 0.055] },
  { meshId: 'muscle_deltoid_lat', position: [0.265, 1.43, 0], scale: [0.05, 0.075, 0.06] },
  { meshId: 'muscle_deltoid_lat_L', position: [-0.265, 1.43, 0], scale: [0.05, 0.075, 0.06] },
  { meshId: 'muscle_deltoid_post', position: [0.235, 1.415, -0.06], scale: [0.055, 0.07, 0.05] },
  { meshId: 'muscle_deltoid_post_L', position: [-0.235, 1.415, -0.06], scale: [0.055, 0.07, 0.05] },
  { meshId: 'muscle_rotator_cuff', position: [0.17, 1.4, -0.02], scale: [0.05, 0.05, 0.045], deep: true },
  { meshId: 'muscle_rotator_cuff_L', position: [-0.17, 1.4, -0.02], scale: [0.05, 0.05, 0.045], deep: true },
  // --- Back ---
  { meshId: 'muscle_trap_upper', position: [0, 1.47, -0.075], scale: [0.16, 0.06, 0.05], rotation: [0.3, 0, 0] },
  { meshId: 'muscle_trap_mid', position: [0, 1.3, -0.115], scale: [0.14, 0.11, 0.045] },
  { meshId: 'muscle_rhomboids', position: [0, 1.33, -0.1], scale: [0.09, 0.07, 0.035] },
  { meshId: 'muscle_latissimus', position: [0.13, 1.13, -0.1], scale: [0.09, 0.16, 0.05], rotation: [0, 0, 0.15] },
  { meshId: 'muscle_latissimus_L', position: [-0.13, 1.13, -0.1], scale: [0.09, 0.16, 0.05], rotation: [0, 0, -0.15] },
  { meshId: 'muscle_erectors', position: [0.055, 1.02, -0.095], scale: [0.045, 0.14, 0.04], deep: true },
  { meshId: 'muscle_erectors_L', position: [-0.055, 1.02, -0.095], scale: [0.045, 0.14, 0.04], deep: true },
  // --- Arms ---
  { meshId: 'muscle_biceps', position: [0.3, 1.21, 0.045], scale: [0.045, 0.11, 0.045], rotation: [0, 0, 0.12] },
  { meshId: 'muscle_biceps_L', position: [-0.3, 1.21, 0.045], scale: [0.045, 0.11, 0.045], rotation: [0, 0, -0.12] },
  { meshId: 'muscle_brachialis', position: [0.315, 1.19, 0.01], scale: [0.03, 0.09, 0.03], deep: true },
  { meshId: 'muscle_brachialis_L', position: [-0.315, 1.19, 0.01], scale: [0.03, 0.09, 0.03], deep: true },
  { meshId: 'muscle_triceps', position: [0.3, 1.2, -0.05], scale: [0.045, 0.12, 0.04], rotation: [0, 0, 0.12] },
  { meshId: 'muscle_triceps_L', position: [-0.3, 1.2, -0.05], scale: [0.045, 0.12, 0.04], rotation: [0, 0, -0.12] },
  { meshId: 'muscle_forearm_flex', position: [0.345, 0.97, 0.03], scale: [0.035, 0.1, 0.035], rotation: [0, 0, 0.1] },
  { meshId: 'muscle_forearm_flex_L', position: [-0.345, 0.97, 0.03], scale: [0.035, 0.1, 0.035], rotation: [0, 0, -0.1] },
  { meshId: 'muscle_forearm_ext', position: [0.345, 0.97, -0.03], scale: [0.035, 0.1, 0.035], rotation: [0, 0, 0.1] },
  { meshId: 'muscle_forearm_ext_L', position: [-0.345, 0.97, -0.03], scale: [0.035, 0.1, 0.035], rotation: [0, 0, -0.1] },
  // --- Core ---
  { meshId: 'muscle_abs', position: [0, 1.02, 0.105], scale: [0.1, 0.16, 0.045], geometry: 'box' },
  { meshId: 'muscle_obliques', position: [0.115, 1.0, 0.085], scale: [0.045, 0.13, 0.04], rotation: [0, 0.3, 0] },
  { meshId: 'muscle_obliques_L', position: [-0.115, 1.0, 0.085], scale: [0.045, 0.13, 0.04], rotation: [0, -0.3, 0] },
  { meshId: 'muscle_tva', position: [0, 0.98, 0.06], scale: [0.11, 0.12, 0.05], deep: true },
  // --- Hips / glutes ---
  { meshId: 'muscle_glute_max', position: [0.095, 0.87, -0.105], scale: [0.085, 0.09, 0.06] },
  { meshId: 'muscle_glute_max_L', position: [-0.095, 0.87, -0.105], scale: [0.085, 0.09, 0.06] },
  { meshId: 'muscle_glute_med', position: [0.155, 0.92, -0.02], scale: [0.04, 0.06, 0.05], deep: true },
  { meshId: 'muscle_glute_med_L', position: [-0.155, 0.92, -0.02], scale: [0.04, 0.06, 0.05], deep: true },
  // --- Legs ---
  { meshId: 'muscle_quads', position: [0.105, 0.66, 0.075], scale: [0.07, 0.19, 0.065], geometry: 'capsule' },
  { meshId: 'muscle_quads_L', position: [-0.105, 0.66, 0.075], scale: [0.07, 0.19, 0.065], geometry: 'capsule' },
  { meshId: 'muscle_hamstrings', position: [0.105, 0.66, -0.07], scale: [0.065, 0.18, 0.06], geometry: 'capsule' },
  { meshId: 'muscle_hamstrings_L', position: [-0.105, 0.66, -0.07], scale: [0.065, 0.18, 0.06], geometry: 'capsule' },
  { meshId: 'muscle_adductors', position: [0.05, 0.62, 0.02], scale: [0.04, 0.14, 0.05], deep: true },
  { meshId: 'muscle_adductors_L', position: [-0.05, 0.62, 0.02], scale: [0.04, 0.14, 0.05], deep: true },
  { meshId: 'muscle_gastroc', position: [0.1, 0.31, -0.055], scale: [0.05, 0.11, 0.05], geometry: 'capsule' },
  { meshId: 'muscle_gastroc_L', position: [-0.1, 0.31, -0.055], scale: [0.05, 0.11, 0.05], geometry: 'capsule' },
  { meshId: 'muscle_soleus', position: [0.1, 0.27, -0.02], scale: [0.04, 0.1, 0.04], deep: true },
  { meshId: 'muscle_soleus_L', position: [-0.1, 0.27, -0.02], scale: [0.04, 0.1, 0.04], deep: true },
  { meshId: 'muscle_tibialis', position: [0.085, 0.24, 0.045], scale: [0.03, 0.12, 0.03], geometry: 'capsule' },
  { meshId: 'muscle_tibialis_L', position: [-0.085, 0.24, 0.045], scale: [0.03, 0.12, 0.03], geometry: 'capsule' },
];

// Body frame: dark neutral capsules/spheres (not selectable).
function BodyFrame() {
  const frameMat = (
    <meshStandardMaterial color={FRAME_COLOR} roughness={0.85} metalness={0.05} />
  );
  return (
    <group name="body_frame">
      {/* Head + neck */}
      <mesh position={[0, 1.62, 0]}>
        <sphereGeometry args={[0.095, 24, 18]} />
        {frameMat}
      </mesh>
      <mesh position={[0, 1.5, 0]}>
        <capsuleGeometry args={[0.045, 0.08, 6, 12]} />
        {frameMat}
      </mesh>
      {/* Torso */}
      <mesh position={[0, 1.22, 0]} scale={[1, 1, 0.62]}>
        <capsuleGeometry args={[0.155, 0.32, 8, 18]} />
        {frameMat}
      </mesh>
      {/* Pelvis */}
      <mesh position={[0, 0.92, 0]} scale={[1, 1, 0.7]}>
        <sphereGeometry args={[0.14, 20, 14]} />
        {frameMat}
      </mesh>
      {/* Arms (upper + fore) */}
      {[1, -1].map((s) => (
        <group key={s}>
          <mesh position={[s * 0.3, 1.21, 0]} rotation={[0, 0, s * 0.1]} scale={[1, 1, 0.85]}>
            <capsuleGeometry args={[0.042, 0.24, 6, 12]} />
            {frameMat}
          </mesh>
          <mesh position={[s * 0.345, 0.96, 0]} rotation={[0, 0, s * 0.08]} scale={[1, 1, 0.85]}>
            <capsuleGeometry args={[0.035, 0.22, 6, 12]} />
            {frameMat}
          </mesh>
          {/* Hands */}
          <mesh position={[s * 0.365, 0.79, 0]}>
            <sphereGeometry args={[0.038, 12, 10]} />
            {frameMat}
          </mesh>
          {/* Legs (thigh + shin) */}
          <mesh position={[s * 0.105, 0.66, 0]} scale={[1, 1, 0.9]}>
            <capsuleGeometry args={[0.062, 0.34, 6, 14]} />
            {frameMat}
          </mesh>
          <mesh position={[s * 0.1, 0.26, 0]} scale={[1, 1, 0.9]}>
            <capsuleGeometry args={[0.045, 0.32, 6, 14]} />
            {frameMat}
          </mesh>
          {/* Feet */}
          <mesh position={[s * 0.1, 0.045, 0.05]} scale={[1, 0.6, 1.8]}>
            <sphereGeometry args={[0.05, 14, 10]} />
            {frameMat}
          </mesh>
        </group>
      ))}
    </group>
  );
}

export interface ProceduralFallbackProps {
  layer: 'superficial' | 'deep';
  selectedMeshId?: string | null;
  onSelect?: (meshId: string) => void;
  colorForMesh?: (meshId: string) => MeshColorMode | undefined;
  dimUnselected?: boolean;
}

export function ProceduralAnatomyFallback({
  layer,
  selectedMeshId,
  onSelect,
  colorForMesh,
  dimUnselected = false,
}: ProceduralFallbackProps) {
  return (
    <group name="procedural_anatomy">
      <BodyFrame />
      {MUSCLES.filter((m) => (layer === 'deep' ? m.deep !== false : !m.deep)).map((m) => {
        const colorMode = colorForMesh?.(m.meshId);
        return (
          <MuscleMesh
            key={m.meshId}
            meshId={m.meshId}
            position={m.position}
            scale={m.scale}
            rotation={m.rotation}
            geometry={m.geometry}
            colorMode={colorMode}
            selected={selectedMeshId === m.meshId || selectedMeshId === `${m.meshId.replace(/_L$/, '')}_base`}
            dimmed={dimUnselected && selectedMeshId !== null && selectedMeshId !== undefined && selectedMeshId !== m.meshId}
            onSelect={onSelect}
          />
        );
      })}
      {/* Ground shadow disc for studio grounding */}
      <mesh position={[0, 0.001, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.7, 48]} />
        <meshStandardMaterial color={TOKENS.bgOled} roughness={1} metalness={0} />
      </mesh>
    </group>
  );
}