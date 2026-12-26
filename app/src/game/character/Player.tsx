import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useLoader } from '@react-three/fiber';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { live, useGame, type Quality } from '../../stores/useGame';
import { sfx } from '../audio/audio';
import { canvas } from '../build/textures';
import { readMove } from '../controls/input';
import { PLAZA_RADIUS, OVERLOOK, SPAWN, buildings, groundHeight, interactionPoint, resolveCollision, toWorld, type Vec2 } from '../world/layout';
import { findPath } from '../world/navigation';

export const MODEL_URL = `${import.meta.env.BASE_URL}assets/models/irawan.glb?v=7`; // raise v when the model changes, to skip old caches
const WALK = 2.15;
const RUN = 6.4;
/** Metres covered by one full cycle (two steps). Must match tools/build_character.py, or the feet slide. */
const WALK_STRIDE = 1.18;
const RUN_STRIDE = 2.5;
type Clip = 'Idle' | 'Walk' | 'Run' | 'Turn' | 'Interact' | 'Wave';

const angleDelta = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

export function Player({ quality }: { quality: Quality }) {
  const gltf = useLoader(GLTFLoader, MODEL_URL, (l) => { l.setMeshoptDecoder(MeshoptDecoder); });
  const root = useRef<THREE.Group>(null);
  const { mixer, actions } = useMemo(() => {
    const mixer = new THREE.AnimationMixer(gltf.scene);
    const actions = {} as Record<Clip, THREE.AnimationAction>;
    for (const c of gltf.animations) actions[c.name as Clip] = mixer.clipAction(c);
    for (const n of ['Interact', 'Wave'] as const) { actions[n].setLoop(THREE.LoopOnce, 1); actions[n].clampWhenFinished = true; }
    for (const n of ['Idle', 'Walk', 'Run', 'Turn'] as const) { actions[n].play(); actions[n].setEffectiveWeight(n === 'Idle' ? 1 : 0); }
    return { mixer, actions };
  }, [gltf]);

  useEffect(() => {
    gltf.scene.traverse((o) => {
      const m = o as THREE.SkinnedMesh;
      if (!m.isMesh) return;
      m.castShadow = quality !== 'low';
      m.receiveShadow = false;
      m.frustumCulled = false;
      const mat = m.material as THREE.MeshStandardMaterial;
      if (mat.map) mat.map.anisotropy = 8;
      mat.emissiveIntensity = 1.9; // holds the light strips and a faint self-light for the night scene
    });
  }, [gltf, quality]);

  // soft contact shadow
  const blob = useMemo(() => {
    const { c, g } = canvas(64);
    const r = g.createRadialGradient(32, 32, 4, 32, 32, 32);
    r.addColorStop(0, '#fff');
    r.addColorStop(1, '#fff0');
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }, []);
  const st = useRef({ x: SPAWN.x, z: SPAWN.z, vx: 0, vz: 0, heading: 0.42, y: OVERLOOK.height, path: [] as Vec2[], pathKey: 0, stuck: 0, oneShot: 0, phase: 0, stepPhase: 0, w: { Idle: 1, Walk: 0, Run: 0, Turn: 0 }, waveIn: 1.2, faceIn: 0 });

  const oneShot = (n: 'Interact' | 'Wave') => {
    const a = actions[n];
    a.reset().setEffectiveWeight(1).fadeIn(0.18).play();
    st.current.oneShot = a.getClip().duration;
    st.current.faceIn = a.getClip().duration;
  };

  const interactKey = useGame((s) => s.interactKey);
  useEffect(() => { if (interactKey) oneShot('Interact'); }, [interactKey]); // eslint-disable-line

  useFrame((_, rawDt) => {
    const s = st.current;
    const g = useGame.getState();
    const dt = Math.min(rawDt, 0.12);
    let wantX = 0;
    let wantZ = 0;
    let speed = 0;
    let faceTo: number | null = null;

    if (g.phase === 'menu') {
      // greet the visitor from the overlook, half turned towards the camera
      if (Math.hypot(s.x - SPAWN.x, s.z - SPAWN.z) > 0.01) { s.x = SPAWN.x; s.z = SPAWN.z; }
      s.vx = s.vz = 0;
      faceTo = 0.42;
      if ((s.waveIn -= dt) < 0) { s.waveIn = 11; if (!g.reducedMotion) oneShot('Wave'); }
    } else if (!g.panel && !g.settingsOpen) {
      const mv = readMove();
      const len = Math.hypot(mv.x, mv.y);
      if (len > 0.08) {
        g.cancelWalk();
        s.path = [];
        const f = live.camYaw;
        wantX = -Math.sin(f) * mv.y + Math.cos(f) * mv.x;
        wantZ = -Math.cos(f) * mv.y - Math.sin(f) * mv.x;
        speed = (mv.run ? RUN : WALK) * Math.min(1, len);
      } else if (g.walkTarget) {
        const t = g.walkTarget;
        if (s.pathKey !== t.key) {
          s.pathKey = t.key;
          const goal: Vec2 = t.id ? interactionPoint(t.id) : [t.x, t.z];
          s.path = Math.hypot(goal[0] - s.x, goal[1] - s.z) < 0.8 ? [] : findPath([s.x, s.z], goal);
          s.stuck = 0;
        }
        while (s.path.length && Math.hypot(s.path[0][0] - s.x, s.path[0][1] - s.z) < (s.path.length > 1 ? 1 : 0.55)) s.path = s.path.slice(1);
        if (s.path.length) {
          const dx = s.path[0][0] - s.x;
          const dz = s.path[0][1] - s.z;
          const d = Math.hypot(dx, dz);
          wantX = dx / d;
          wantZ = dz / d;
          speed = s.path.length === 1 ? Math.min(RUN, 2 + d * 2.4) : RUN;
          s.stuck = Math.hypot(s.vx, s.vz) < 0.6 ? s.stuck + dt : 0;
          if (s.stuck > 1.5) { s.path = findPath([s.x, s.z], t.id ? interactionPoint(t.id) : [t.x, t.z]); s.stuck = 0; if (!s.path.length) g.cancelWalk(); }
        } else {
          g.cancelWalk();
          if (t.id) {
            const b = buildings.find((q) => q.id === t.id)!;
            const [dx, dz] = toWorld(b, 0, b.doorZ);
            s.heading = s.heading + angleDelta(s.heading, Math.atan2(dx - s.x, dz - s.z)) * 0.6;
            if (t.open) g.openPanel(t.id);
          }
        }
      } else {
        s.path = [];
        // turn towards the city after the greeting, until the visitor takes over
        if (s.x === SPAWN.x && s.z === SPAWN.z) faceTo = Math.PI;
      }
    }
    live.route = s.path;

    if (g.panel) {
      const b = buildings.find((q) => q.id === g.panel)!;
      const [px, pz] = interactionPoint(b.id);
      if (Math.hypot(px - s.x, pz - s.z) < 8) faceTo = Math.atan2(b.x - s.x, b.z - s.z);
    }

    // smooth acceleration, stronger braking
    const k = 1 - Math.exp(-dt * (speed > 0 ? 9 : 13));
    s.vx += (wantX * speed - s.vx) * k;
    s.vz += (wantZ * speed - s.vz) * k;
    const ox = s.x;
    const oz = s.z;
    // small steps, so that slow frames cannot skip through thin obstacles
    const steps = Math.ceil((Math.hypot(s.vx, s.vz) * dt) / 0.3) || 1;
    for (let i = 0; i < steps; i++) [s.x, s.z] = resolveCollision(s.x + (s.vx * dt) / steps, s.z + (s.vz * dt) / steps);
    const moved = dt > 0 ? Math.hypot(s.x - ox, s.z - oz) / dt : 0;
    const v = Math.min(Math.hypot(s.vx, s.vz), moved + 0.4);

    // turning
    let turning = 0;
    if (speed > 0.1) faceTo = Math.atan2(wantX, wantZ);
    if (faceTo !== null) {
      const d = angleDelta(s.heading, faceTo);
      s.heading += d * (1 - Math.exp(-dt * (speed > 0.1 ? 11 : 5)));
      if (speed <= 0.1 && Math.abs(d) > 0.25) turning = Math.min(1, Math.abs(d));
    }

    const gy = groundHeight(s.x, s.z);
    s.y += (gy - s.y) * (1 - Math.exp(-dt * 18));
    if (root.current) {
      root.current.position.set(s.x, s.y, s.z);
      root.current.rotation.y = s.heading;
    }

    // blend locomotion clips by actual speed
    s.oneShot = Math.max(0, s.oneShot - dt);
    if (s.oneShot > 0 && s.oneShot < 0.25) for (const n of ['Interact', 'Wave'] as const) if (actions[n].isRunning()) actions[n].setEffectiveWeight(s.oneShot / 0.25);
    if (s.oneShot === 0 || v > 1) for (const n of ['Interact', 'Wave'] as const) if (actions[n].getEffectiveWeight() > 0) { actions[n].setEffectiveWeight(0); actions[n].stop(); }
    const run = THREE.MathUtils.smoothstep(v, WALK + 0.25, RUN * 0.62);
    const walk = THREE.MathUtils.smoothstep(v, 0.15, 1.3) * (1 - run);
    const busy = s.oneShot > 0 ? Math.min(1, s.oneShot / 0.25) : 0;
    const target = { Run: run, Walk: walk, Turn: turning * (1 - walk - run) * (1 - busy), Idle: 0 };
    target.Idle = Math.max(0, 1 - target.Run - target.Walk - target.Turn) * (1 - busy * 0.98);
    const b = 1 - Math.exp(-dt * 12);
    for (const n of ['Idle', 'Walk', 'Run', 'Turn'] as const) {
      s.w[n] += (target[n] - s.w[n]) * b;
      actions[n].setEffectiveWeight(s.w[n]);
    }
    // one shared step phase, driven by the distance covered: planted feet stay put, and walk and run blend in step
    s.phase = (s.phase + (Math.max(v, 0.25) * dt) / THREE.MathUtils.lerp(WALK_STRIDE, RUN_STRIDE, run)) % 1;
    for (const n of ['Walk', 'Run'] as const) {
      actions[n].setEffectiveTimeScale(0);
      actions[n].time = s.phase * actions[n].getClip().duration;
    }
    mixer.update(g.reducedMotion && g.phase === 'menu' ? dt * 0.25 : dt);

    if (v > 0.8) {
      const p = Math.floor(s.phase * 2);
      if (p !== s.stepPhase) { s.stepPhase = p; sfx.step(run > 0.5); }
    }

    live.x = s.x; live.y = s.y; live.z = s.z; live.heading = s.heading; live.speed = v;

    if (g.phase === 'play') {
      let where = 'gardens';
      if (g.nearby) where = g.nearby;
      else if (Math.hypot(s.x, s.z) < PLAZA_RADIUS + 1) where = 'plaza';
      else if (Math.hypot(s.x - OVERLOOK.x, s.z - OVERLOOK.z) < OVERLOOK.radius + 1) where = 'overlook';
      else {
        const nb = buildings.find((q) => Math.hypot(q.x - s.x, q.z - s.z) < 17);
        if (nb) where = nb.id;
        else if (Math.abs(s.x) < 5 && s.z > 0) where = 'avenue';
      }
      if (where !== g.location) g.set({ location: where });
    }
  });

  return (
    <group ref={root}>
      <primitive object={gltf.scene} scale={1.5} />
      <pointLight position={[0.5, 2.3, 1.7]} color="#ffe2c4" intensity={quality === 'low' ? 8 : 6.5} distance={5} decay={1.7} />
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.03, 0]} renderOrder={1}>
        <planeGeometry args={[1.3, 1.3]} />
        <meshBasicMaterial map={blob} color="#000" transparent opacity={quality === 'low' ? 0.75 : 0.5} depthWrite={false} polygonOffset polygonOffsetFactor={-2} />
      </mesh>
    </group>
  );
}


