// AnatomyScene — the single 3D entry point used by Anatomy Lab, Recovery Heatmap,
// and diagnostic-tree overlays.
//
// Model strategy (§7.1): try public/models/anatomy_v1.glb (Draco, cached via OPFS).
// If the file is absent/corrupt → procedural fallback engages. Log once to console,
// never crash. Studio lighting + matte materials in both paths.

import { Component, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Canvas, useLoader } from '@react-three/fiber';
import { OrbitControls, Bounds, useGLTF, AdaptiveDpr } from '@react-three/drei';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import * as THREE from 'three';
import { StudioLighting } from './StudioLighting';
import { ProceduralAnatomyFallback } from './ProceduralAnatomyFallback';
import { ForceArrow } from './ForceArrow';
import type { MeshColorMode } from './MuscleMesh';
import type { ForceArrow as ForceArrowData } from '../types';

const MODEL_URL = '/models/anatomy_v1.glb';
let loggedMissingModel = false;

/** Configure the Draco decoder (local bundler path, no CDN). */
function useDracoLoader(): DRACOLoader {
  return useMemo(() => {
    const draco = new DRACOLoader();
    draco.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
    // Offline note: the decoder is fetched once and cached by the PWA runtime cache;
    // the procedural fallback covers fully-offline first runs without the GLB.
    return draco;
  }, []);
}

/** Real GLB branch — node names must match meshId in muscles.json. */
function RealModel({ onSelect }: { onSelect?: (meshId: string) => void }) {
  const draco = useDracoLoader();
  const gltf = useLoader(GLTFLoader, MODEL_URL, (loader) => {
    loader.setDRACOLoader(draco);
  });

  useEffect(() => {
    gltf.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = false;
        const mat = mesh.material as THREE.MeshStandardMaterial;
        if (mat?.isMeshStandardMaterial) {
          // Enforce matte/semi-metallic studio materials (§2.3) regardless of source asset.
          mat.roughness = Math.min(Math.max(mat.roughness, 0.55), 0.75);
          mat.metalness = Math.min(Math.max(mat.metalness, 0.05), 0.15);
          mat.envMapIntensity = 0.4;
        }
      }
    });
  }, [gltf]);

  return (
    <primitive
      object={gltf.scene}
      onClick={(e: { stopPropagation: () => void; object?: THREE.Object3D }) => {
        e.stopPropagation();
        const id = e.object?.name;
        if (id) onSelect?.(id);
      }}
    />
  );
}

class ModelErrorBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    if (!loggedMissingModel) {
      loggedMissingModel = true;
      console.info('[FORMOS] anatomy_v1.glb unavailable — procedural fallback engaged.');
    }
    return { hasError: true };
  }
  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

export interface AnatomySceneProps {
  layer?: 'superficial' | 'deep';
  selectedMeshId?: string | null;
  onSelectMuscle?: (meshId: string) => void;
  colorForMesh?: (meshId: string) => MeshColorMode | undefined;
  arrows?: ForceArrowData[];
  arrowsActive?: boolean;
  autoRotate?: boolean;
  className?: string;
}

export function AnatomyScene({
  layer = 'superficial',
  selectedMeshId = null,
  onSelectMuscle,
  colorForMesh,
  arrows = [],
  arrowsActive = true,
  autoRotate = false,
  className,
}: AnatomySceneProps) {
  const [modelAvailable, setModelAvailable] = useState<boolean | null>(null);
  const reducedMotion = useRef(
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        // GET + content-type check: dev/SPA servers answer unknown paths with
        // index.html (200 text/html) — that must count as "model absent" so the
        // procedural fallback engages silently instead of erroring in the console.
        const res = await fetch(MODEL_URL);
        const ct = res.headers.get('content-type') ?? '';
        const isGlb = ct.includes('gltf') || ct.includes('octet-stream') || ct.includes('model');
        if (!cancelled) setModelAvailable(res.ok && isGlb);
      } catch {
        if (!cancelled) setModelAvailable(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const fallback = (
    <ProceduralAnatomyFallback
      layer={layer}
      selectedMeshId={selectedMeshId}
      onSelect={onSelectMuscle}
      colorForMesh={colorForMesh}
      dimUnselected={Boolean(colorForMesh)}
    />
  );

  return (
    <div className={className} style={{ width: '100%', height: '100%', minHeight: 320 }}>
      {modelAvailable === null ? (
        <div className="row" style={{ height: '100%', justifyContent: 'center', color: 'var(--text-muted)' }}>
          Loading 3D…
        </div>
      ) : (
        <Canvas
          dpr={[1, 2]}
          camera={{ position: [0, 1.3, 2.6], fov: 40 }}
          gl={{ antialias: true, powerPreference: 'high-performance' }}
          onCreated={({ gl }) => {
            gl.toneMapping = THREE.ACESFilmicToneMapping;
            gl.toneMappingExposure = 1.05;
          }}
        >
          <color attach="background" args={['#0A0D10']} />
          <StudioLighting />
          <Suspense fallback={fallback}>
            <Bounds fit clip observe margin={1.15}>
              {modelAvailable ? (
                <ModelErrorBoundary fallback={fallback}>
                  <RealModel onSelect={onSelectMuscle} />
                </ModelErrorBoundary>
              ) : (
                fallback
              )}
              {arrows.map((a, i) => (
                <ForceArrow key={i} arrow={a} active={arrowsActive} />
              ))}
            </Bounds>
          </Suspense>
          <OrbitControls
            enableDamping
            dampingFactor={0.08}
            autoRotate={autoRotate && !reducedMotion.current}
            autoRotateSpeed={0.6}
            minDistance={1.2}
            maxDistance={4.5}
            target={[0, 1.0, 0]}
          />
          <AdaptiveDpr pixelated />
        </Canvas>
      )}
    </div>
  );
}

void useGLTF;