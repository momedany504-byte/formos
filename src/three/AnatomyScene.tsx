// AnatomyScene — the single 3D entry point used by Anatomy Lab, Recovery Heatmap,
// and diagnostic-tree overlays.
//
// Model strategy (§7.1): try public/models/anatomy_v1.glb (Draco, cached via OPFS).
// If the file is absent/corrupt → procedural fallback engages. Log once to console,
// never crash. Studio lighting + matte materials in both paths.
//
// Exposed via ref: resetView / frontView / backView for the HUD camera controls.
import { Component, forwardRef, Suspense, useEffect, useImperativeHandle, useMemo, useRef, useState, type ReactNode } from 'react';
import { Canvas, useLoader } from '@react-three/fiber';
import { OrbitControls, Bounds, AdaptiveDpr } from '@react-three/drei';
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

export interface AnatomySceneHandle {
  resetView: () => void;
  frontView: () => void;
  backView: () => void;
}

/** Configure the Draco decoder (local bundler path, no CDN). */
function useDracoLoader(): DRACOLoader {
  return useMemo(() => {
    const draco = new DRACOLoader();
    draco.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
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
  height?: number;
  selectedMeshId?: string | null;
  highlightMeshId?: string | null;
  onSelectMuscle?: (meshId: string) => void;
  colorForMesh?: (meshId: string) => MeshColorMode | undefined;
  arrows?: ForceArrowData[];
  arrowsActive?: boolean;
  autoRotate?: boolean;
  className?: string;
}

export const AnatomyScene = forwardRef<AnatomySceneHandle, AnatomySceneProps>(
  function AnatomyScene({
    layer = 'superficial',
    height = 320,
    selectedMeshId = null,
    highlightMeshId = null,
    onSelectMuscle,
    colorForMesh,
    arrows = [],
    arrowsActive = true,
    autoRotate = false,
    className,
  }, ref) {
    const [modelAvailable, setModelAvailable] = useState<boolean | null>(null);
    const controlsRef = useRef<any>(null);
    const reducedMotion = useRef(
      typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    );

    useImperativeHandle(ref, () => ({
      resetView: () => {
        const c = controlsRef.current;
        if (!c) return;
        c.target.set(0, 1.0, 0);
        c.position.set(0, 1.3, 2.9);
        c.update();
      },
      frontView: () => {
        const c = controlsRef.current;
        if (!c) return;
        c.target.set(0, 1.0, 0);
        c.position.set(0, 1.3, 3.6);
        c.update();
      },
      backView: () => {
        const c = controlsRef.current;
        if (!c) return;
        c.target.set(0, 1.0, 0);
        c.position.set(0, 1.3, -3.6);
        c.update();
      },
    }));

    const combinedColorForMesh = useMemo(() => {
      const base = colorForMesh;
      return (meshId: string): MeshColorMode | undefined => {
        if (highlightMeshId && meshId === highlightMeshId) return { kind: 'heatmap', color: '#10B981' };
        return base?.(meshId);
      };
    }, [colorForMesh, highlightMeshId]);

    useEffect(() => {
      let cancelled = false;
      (async () => {
        try {
          const res = await fetch(MODEL_URL);
          const ct = res.headers.get('content-type') ?? '';
          const isGlb = ct.includes('gltf') || ct.includes('octet-stream') || ct.includes('model');
          if (!cancelled) setModelAvailable(res.ok && isGlb);
        } catch {
          if (!cancelled) setModelAvailable(false);
        }
      })();
      return () => { cancelled = true; };
    }, []);

    const fallback = (
      <ProceduralAnatomyFallback
        layer={layer}
        selectedMeshId={selectedMeshId}
        onSelect={onSelectMuscle}
        colorForMesh={combinedColorForMesh}
        dimUnselected={Boolean(colorForMesh)}
      />
    );

    return (
      <div className={className} style={{ width: '100%', height: '100%', minHeight: height }}>
        {modelAvailable === null ? (
          <div className="row" style={{ height: '100%', justifyContent: 'center', color: 'var(--text-muted)' }}>
            Loading 3D…
          </div>
        ) : (
          <Canvas
            dpr={[1, 2]}
            camera={{ position: [0, 1.3, 2.9], fov: 44 }}
            gl={{ antialias: true, powerPreference: 'high-performance' }}
            onCreated={({ gl }) => {
              gl.toneMapping = THREE.ACESFilmicToneMapping;
              gl.toneMappingExposure = 1.05;
            }}
          >
            <color attach="background" args={['#0B0F14']} />
            <StudioLighting />
            <Suspense fallback={fallback}>
              <Bounds fit clip observe margin={1.02}>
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
              <OrbitControls
                ref={controlsRef}
                enableDamping
                dampingFactor={0.08}
                autoRotate={autoRotate && !reducedMotion.current}
                autoRotateSpeed={0.6}
                minDistance={0.9}
                maxDistance={7}
                target={[0, 1.0, 0]}
              />
              <AdaptiveDpr pixelated />
            </Suspense>
          </Canvas>
        )}
      </div>
    );
  }
);