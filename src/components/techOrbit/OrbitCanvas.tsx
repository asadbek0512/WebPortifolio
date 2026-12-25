'use client';

import { Component, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Canvas } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import { Bloom, EffectComposer } from '@react-three/postprocessing';
import * as THREE from 'three';
import OrbitBeam from '@/components/techOrbit/OrbitBeam';
import OrbitCore from '@/components/techOrbit/OrbitCore';
import OrbitParticles from '@/components/techOrbit/OrbitParticles';
import OrbitWorld from '@/components/techOrbit/OrbitWorld';
import type { OrbitInputs } from '@/components/techOrbit/OrbitWorld';
import { usePageVisible } from '@/hooks/usePageVisible';
import { buildOrbitAtlas } from '@/lib/techOrbitAtlas';
import type { OrbitAtlas } from '@/lib/techOrbitAtlas';
import {
  BLOOM_INTENSITY,
  BLOOM_RADIUS,
  BLOOM_SMOOTHING,
  BLOOM_THRESHOLD,
  CAMERA_DISTANCE,
  CAMERA_FAR,
  CAMERA_FOV,
  CAMERA_HEIGHT,
  CAMERA_NEAR,
  COLOR_BACKGROUND,
  COLOR_LIME,
  DPR_DEGRADED,
  DPR_RANGE,
  MSAA_SAMPLES,
} from '@/lib/techOrbitConfig';
import type { OrbitShared } from '@/lib/techOrbitConfig';

interface BoundaryProps {
  onFail: () => void;
  children: ReactNode;
}

class SceneErrorBoundary extends Component<BoundaryProps, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  componentDidCatch(): void {
    this.props.onFail();
  }

  render(): ReactNode {
    return this.state.failed ? null : this.props.children;
  }
}

function isWebGlAvailable(): boolean {
  try {
    const probe = document.createElement('canvas');
    return Boolean(probe.getContext('webgl2'));
  } catch {
    return false;
  }
}

function createShared(): OrbitShared {
  return {
    time: 0,
    burst: 0,
    activeAmount: 0,
    activeColor: new THREE.Color(COLOR_LIME),
    tint: new THREE.Color(COLOR_LIME),
    activePosition: new THREE.Vector3(),
  };
}

interface OrbitCanvasProps extends OrbitInputs {
  /** Render loop runs only while true (stage near the viewport). */
  active: boolean;
  onUnavailable?: () => void;
  onReady?: () => void;
}

export default function OrbitCanvas({
  active,
  revealed,
  filter,
  pinnedKey,
  onHover,
  onPick,
  onUnavailable,
  onReady,
}: OrbitCanvasProps) {
  const [webGlOk, setWebGlOk] = useState<boolean | null>(null);
  const [degraded, setDegraded] = useState(false);
  const [atlas, setAtlas] = useState<OrbitAtlas | null>(null);
  const pageVisible = usePageVisible();
  const shared = useMemo(createShared, []);
  const inputsRef = useRef<OrbitInputs>({ revealed, filter, pinnedKey, onHover, onPick });

  useEffect(() => {
    inputsRef.current = { revealed, filter, pinnedKey, onHover, onPick };
  }, [revealed, filter, pinnedKey, onHover, onPick]);

  useEffect(() => {
    const available = isWebGlAvailable();
    setWebGlOk(available);
    if (!available) onUnavailable?.();
  }, [onUnavailable]);

  useEffect(() => {
    if (!webGlOk) return undefined;
    let cancelled = false;
    let built: OrbitAtlas | null = null;
    buildOrbitAtlas().then((result) => {
      if (cancelled) {
        result.texture.dispose();
        return;
      }
      built = result;
      setAtlas(result);
    });
    return () => {
      cancelled = true;
      built?.texture.dispose();
    };
  }, [webGlOk]);

  if (!webGlOk) return null;

  return (
    <SceneErrorBoundary onFail={() => onUnavailable?.()}>
      <Canvas
        flat
        dpr={degraded ? DPR_DEGRADED : DPR_RANGE}
        frameloop={active && pageVisible ? 'always' : 'never'}
        camera={{ fov: CAMERA_FOV, near: CAMERA_NEAR, far: CAMERA_FAR, position: [0, CAMERA_HEIGHT, CAMERA_DISTANCE] }}
        gl={{ antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false }}
        onCreated={({ gl }) => {
          gl.domElement.addEventListener('webglcontextlost', (event) => {
            event.preventDefault();
            // a deliberate unmount (forceContextLoss on a detached canvas) is not a failure
            if (!gl.domElement.isConnected) return;
            onUnavailable?.();
          });
          onReady?.();
        }}
      >
        <color attach="background" args={[COLOR_BACKGROUND]} />
        <PerformanceMonitor onDecline={() => setDegraded(true)} />
        <OrbitParticles shared={shared} />
        <OrbitCore shared={shared} />
        <OrbitBeam shared={shared} />
        {atlas && <OrbitWorld atlas={atlas} inputsRef={inputsRef} shared={shared} />}
        {!degraded && (
          <EffectComposer multisampling={MSAA_SAMPLES}>
            <Bloom
              mipmapBlur
              intensity={BLOOM_INTENSITY}
              luminanceThreshold={BLOOM_THRESHOLD}
              luminanceSmoothing={BLOOM_SMOOTHING}
              radius={BLOOM_RADIUS}
            />
          </EffectComposer>
        )}
      </Canvas>
    </SceneErrorBoundary>
  );
}
