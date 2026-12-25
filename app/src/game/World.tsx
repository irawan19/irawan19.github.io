import { Suspense, useEffect, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { AdaptiveDpr, PerformanceMonitor } from '@react-three/drei';
import { Bloom, EffectComposer, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import * as THREE from 'three';
import { live, useGame, type Quality } from '../stores/useGame';
import { nightEnvironment, uTime } from './build/materials';
import { Buildings } from './buildings/Buildings';
import { CameraRig } from './camera/CameraRig';
import { Player } from './character/Player';
import { Ground } from './environment/Ground';
import { GroundCover, Trees } from './environment/Nature';
import { Fountain, Motes, Props, Waterfalls } from './environment/Props';
import { FOG, Horizon, Sea, Sky } from './environment/SkyAndSea';
import { Labels } from './interactions/Labels';

/** Moon light whose shadow area follows the visitor. */
function Moon({ quality }: { quality: Quality }) {
  const ref = useRef<THREE.DirectionalLight>(null);
  const shadow = quality !== 'low';
  useFrame(() => {
    const l = ref.current;
    if (!l) return;
    // snap to whole units so that shadow edges do not crawl
    const x = Math.round(live.x / 2) * 2;
    const z = Math.round(live.z / 2) * 2 - 8;
    l.position.set(x - 34, 62, z + 30);
    l.target.position.set(x, 0, z);
    l.target.updateMatrixWorld();
  });
  return (
    <directionalLight key={quality} ref={ref} color="#b4c4ff" intensity={1.65} castShadow={shadow} shadow-mapSize={quality === 'high' ? [2048, 2048] : [1024, 1024]} shadow-bias={-0.0006} shadow-normalBias={0.06}>
      <orthographicCamera attach="shadow-camera" args={[-38, 38, 38, -38, 1, 150]} />
    </directionalLight>
  );
}

function Setup() {
  const { gl, scene } = useThree();
  useEffect(() => { scene.environment = nightEnvironment(gl); scene.environmentIntensity = 0.75; }, [gl, scene]);
  useFrame((_, dt) => { uTime.value += Math.min(dt, 0.1) * (useGame.getState().reducedMotion ? 0.35 : 1); live.time = uTime.value; }, -1);
  useEffect(() => { if (import.meta.env.DEV) Object.assign(window, { __gl: gl, __scene: scene }); }, [gl, scene]);
  return null;
}

/** Compiles shaders behind the loading screen, then reports the city as ready. */
function ReadySignal() {
  const { gl, scene, camera } = useThree();
  const frames = useRef(0);
  const done = useRef(false);
  useEffect(() => { useGame.getState().set({ progress: 0.86, progressLabel: 'city' }); void gl.compileAsync(scene, camera); }, [gl, scene, camera]);
  useFrame(() => {
    if (done.current || ++frames.current < 3) return;
    done.current = true;
    useGame.getState().set({ progress: 1, progressLabel: 'ready', worldReady: true });
  });
  return null;
}

function ContextGuard() {
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    const el = gl.domElement;
    const lost = (e: Event) => { e.preventDefault(); useGame.getState().set({ worldError: 'context-lost' }); };
    el.addEventListener('webglcontextlost', lost);
    return () => el.removeEventListener('webglcontextlost', lost);
  }, [gl]);
  return null;
}

const DPR: Record<Quality, [number, number]> = { low: [0.75, 1], medium: [1, 1.5], high: [1, 2] };

export default function World() {
  const quality = useGame((s) => s.quality);
  const [drops, setDrops] = useState(0);
  const composer = quality !== 'low';
  useEffect(() => { useGame.getState().set({ progress: 0.45, progressLabel: 'character' }); }, []);

  // when the frame rate stays low, step the quality down once per decline
  const decline = () => {
    const s = useGame.getState();
    if (!s.worldReady || !s.autoQuality || drops > 1) return;
    setDrops(drops + 1);
    if (s.quality !== 'low') s.setQuality(s.quality === 'high' ? 'medium' : 'low', true);
  };

  return (
    <Canvas
      dpr={DPR[quality]}
      shadows={quality === 'low' ? false : 'soft'}
      gl={{ antialias: quality === 'low', powerPreference: 'high-performance', stencil: false }}
      camera={{ fov: 50, near: 0.15, far: 1100 }}
      onCreated={({ gl }) => { gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.25; }}
      fallback={null}
      aria-label="3D city"
    >
      <fogExp2 attach="fog" args={[FOG.color, FOG.density]} />
      <hemisphereLight color="#7686d8" groundColor="#2b2440" intensity={1.05} />
      <Moon quality={quality} />
      <Setup />
      <ContextGuard />
      <Sky />
      <Sea detail={quality !== 'low'} />
      <Horizon />
      <Suspense fallback={null}>
        <Player quality={quality} />
        <Ground />
        <Buildings quality={quality} />
        <Props quality={quality} />
        <Fountain />
        <Waterfalls />
        <Trees quality={quality} />
        <GroundCover quality={quality} />
        {quality !== 'low' && <Motes count={quality === 'high' ? 420 : 200} />}
        <ReadySignal />
      </Suspense>
      <CameraRig />
      <Labels />
      <PerformanceMonitor ms={400} iterations={8} bounds={() => [32, 58]} onDecline={decline}>
        <AdaptiveDpr />
      </PerformanceMonitor>
      {composer && (
        <EffectComposer key={quality} multisampling={quality === 'high' ? 4 : 0} stencilBuffer={false}>
          <Bloom mipmapBlur intensity={0.75} luminanceThreshold={0.92} luminanceSmoothing={0.25} radius={0.68} />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
          <Vignette offset={0.28} darkness={0.62} />
        </EffectComposer>
      )}
    </Canvas>
  );
}
