import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { getDestination, type DestinationId } from '../../data/destinations';
import { profile } from '../../data/profile';
import { live, useGame, type Quality } from '../../stores/useGame';
import { Kit, rgb } from '../build/kit';
import { beamMaterial, holoMaterial, metal, uTime } from '../build/materials';
import { holoTexture } from '../build/textures';
import { visit } from '../interactions/visit';
import { KitMeshes } from '../environment/Props';
import { INTERACTION_RADIUS, buildings, interactionPoint, toWorld, type BuildingPlacement } from '../world/layout';
import { careerTower } from './careerTower';
import { DISH, contactStation } from './contactStation';
import { educationCenter } from './educationCenter';
import { profileHq } from './profileHq';
import { projectMuseum } from './projectMuseum';
import type { BuildingSpec, Screen } from './shared';
import { skillLab } from './skillLab';

const DOOR: Record<DestinationId, { z: number; w: number; h: number }> = {
  profile: { z: 6.4, w: 3.2, h: 3.5 },
  career: { z: 7.2, w: 3.6, h: 3.9 },
  skills: { z: 8.64, w: 3, h: 3.5 },
  projects: { z: 5.6, w: 3.6, h: 3.8 },
  education: { z: 5.2, w: 3.4, h: 3.8 },
  contact: { z: 6, w: 3, h: 3.5 },
};

function HoloScreen({ s, onClick }: { s: Screen; onClick?: (e: ThreeEvent<MouseEvent>) => void }) {
  const ref = useRef<THREE.Mesh>(null);
  const [res0, res1] = s.res ?? [512, Math.round((512 * s.size[1]) / s.size[0])];
  const material = useMemo(() => holoMaterial(holoTexture(s.kind, res0, res1), s.color, { power: s.power, base: s.base, side: s.double ? THREE.DoubleSide : THREE.FrontSide }), [s, res0, res1]);
  useEffect(() => () => { (material.uniforms.map.value as THREE.Texture).dispose(); material.dispose(); }, [material]);
  const phase = useMemo(() => s.pos[0] * 1.7 + s.pos[2], [s]);
  const camera = useThree((t) => t.camera);
  const q = useMemo(() => new THREE.Vector3(), []);
  useFrame(() => {
    const m = ref.current;
    if (!m) return;
    if (s.float) m.position.y = s.pos[1] + Math.sin(uTime.value * 1.3 + phase) * s.float;
    if (s.billboard) {
      m.parent!.getWorldQuaternion(m.quaternion).invert();
      m.getWorldPosition(q);
      const yaw = Math.atan2(camera.position.x - q.x, camera.position.z - q.z);
      m.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(THREE.Object3D.DEFAULT_UP, yaw));
    }
  });
  return (
    <mesh ref={ref} position={s.pos} rotation={[s.rx ?? 0, s.ry ?? 0, 0]} material={material} renderOrder={3} onClick={onClick}
      onPointerOver={onClick && (() => { document.body.style.cursor = 'pointer'; })} onPointerOut={onClick && (() => { document.body.style.cursor = ''; })}>
      <planeGeometry args={s.size} />
    </mesh>
  );
}

/** Sliding doors, name sign, entrance beacon and approach highlight. */
function Entrance({ b }: { b: BuildingPlacement }) {
  const d = DOOR[b.id];
  const dest = getDestination(b.id);
  const lang = useGame((s) => s.lang);
  const near = useGame((s) => s.nearby === b.id);
  const left = useRef<THREE.Group>(null);
  const right = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Group>(null);
  const glowRef = useRef(0);
  const beacon = useMemo(() => beamMaterial(dest.color, 0.5, 6), [dest.color]);
  const ringMat = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color(dest.color).multiplyScalar(2), transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }), [dest.color]);
  const sign = useMemo(() => holoMaterial(holoTexture({ type: 'title', number: dest.number, text: dest.name, sub: dest.subtitle[lang] }, 768, 176), dest.color, { power: 1.7, base: 0.04 }), [dest, lang]);
  useEffect(() => () => { (sign.uniforms.map.value as THREE.Texture).dispose(); sign.dispose(); }, [sign]);
  const leaf = useMemo(() => {
    const k = new Kit();
    const w = d.w / 2;
    k.box('metal', rgb('#3f3e3c'), 0, 0, 0, w, d.h, 0.12, { bevel: 0.03 });
    k.box('metal', rgb('#282726'), 0, d.h * 0.12, 0.05, w * 0.72, d.h * 0.3, 0.06);
    k.box('metal', rgb('#282726'), 0, d.h * 0.52, 0.05, w * 0.72, d.h * 0.38, 0.06);
    const c = rgb(dest.color, 1.8);
    for (const s of [-1, 1]) k.strip(c, [s * w * 0.46, 0.1, 0.07], [s * w * 0.46, d.h - 0.1, 0.07], 0.035);
    k.strip(c, [-w * 0.36, d.h * 0.46, 0.08], [w * 0.36, d.h * 0.46, 0.08], 0.05);
    return k.build();
  }, [d, dest.color]);
  const board = useMemo(() => {
    const k = new Kit();
    k.box('metal', rgb('#151514'), 0, 0, 0, 6, 1.6, 0.16, { bevel: 0.05 });
    const c = rgb(dest.color, 2);
    k.strip(c, [-2.96, 0.03, 0.1], [2.96, 0.03, 0.1], 0.06);
    k.strip(c, [-2.96, 1.57, 0.1], [2.96, 1.57, 0.1], 0.06);
    return k.build();
  }, [dest.color]);
  const [wx, wz] = useMemo(() => interactionPoint(b.id), [b.id]);
  useFrame((_, dt) => {
    const dist = Math.hypot(live.x - wx, live.z - wz);
    const open = dist < 7 ? 1 : 0;
    const g = (glowRef.current += (open - glowRef.current) * Math.min(1, dt * 4));
    if (left.current && right.current) {
      left.current.position.x = -d.w / 4 - g * d.w * 0.46;
      right.current.position.x = d.w / 4 + g * d.w * 0.46;
    }
    const hi = near ? 1 : 0;
    beacon.uniforms.power.value += ((near ? 0.75 : 0.4) - beacon.uniforms.power.value) * Math.min(1, dt * 5);
    sign.uniforms.power.value += ((near ? 2.6 : 1.7) - sign.uniforms.power.value) * Math.min(1, dt * 5);
    if (ring.current) {
      ring.current.rotation.y += dt * (0.5 + hi * 1.6);
      ring.current.scale.setScalar(1 + Math.sin(uTime.value * 2.4) * 0.03 + hi * 0.12);
    }
  });
  const y0 = 0.45 + d.h + 0.95;
  return (
    <group>
      <group ref={left} position={[-d.w / 4, 0.45, d.z + 0.2]}><KitMeshes kit={leaf} shadow={false} /></group>
      <group ref={right} position={[d.w / 4, 0.45, d.z + 0.2]}><KitMeshes kit={leaf} shadow={false} /></group>
      <group position={[0, y0 - 0.8, d.z + 1.42]}><KitMeshes kit={board} shadow={false} /></group>
      <mesh material={sign} position={[0, y0, d.z + 1.56]} renderOrder={4}><planeGeometry args={[5.6, 1.28]} /></mesh>
      <group position={[0, 0, b.doorZ + 2.4]}>
        <mesh material={beacon} position={[0, 1.5, 0]}><cylinderGeometry args={[1.5, 1.5, 3, 32, 1, true]} /></mesh>
        <group ref={ring} position={[0, 0.06, 0]}>
          <mesh material={ringMat} rotation-x={-Math.PI / 2}><ringGeometry args={[1.42, 1.52, 40]} /></mesh>
          {[0, 1, 2].map((i) => <mesh key={i} material={ringMat} rotation={[-Math.PI / 2, 0, (i * Math.PI * 2) / 3]}><ringGeometry args={[1.66, 1.86, 12, 1, 0, 0.9]} /></mesh>)}
        </group>
      </group>
    </group>
  );
}

/** Technology tags circling the Skill Lab dome. */
function Orbiters() {
  const group = useRef<THREE.Group>(null);
  const camera = useThree((s) => s.camera);
  const tags = useMemo(() => ['Go', 'PHP', 'Laravel', 'React', 'Docker', 'AWS', 'Kubernetes', 'PostgreSQL'].map((text, i) => holoMaterial(holoTexture({ type: 'tag', text }, 256, 96), i % 2 ? '#55dcff' : '#bd8bff', { power: 1.8, base: 0.12, side: THREE.DoubleSide })), []);
  const wire = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color('#a06bff').multiplyScalar(1.8), wireframe: true, transparent: true, opacity: 0.55 }), []);
  const core = useRef<THREE.Mesh>(null);
  const v = useMemo(() => new THREE.Vector3(), []);
  useFrame(() => {
    const t = uTime.value * 0.16;
    group.current?.children.forEach((m, i) => {
      const a = t + (i / tags.length) * Math.PI * 2;
      m.position.set(Math.cos(a) * 8.2, 11.4 + Math.sin(a * 2 + i) * 0.8, Math.sin(a) * 8.2);
      m.getWorldPosition(v);
      m.rotation.y = Math.atan2(camera.position.x - v.x, camera.position.z - v.z) - buildings[2].ry;
    });
    if (core.current) core.current.rotation.set(t * 2, t * 3, 0);
  });
  return (
    <group>
      <group ref={group}>{tags.map((m, i) => <mesh key={i} material={m} renderOrder={3}><planeGeometry args={[2.7, 1.01]} /></mesh>)}</group>
      <mesh ref={core} material={wire} position={[0, 10.4, 0]}><icosahedronGeometry args={[2.7, 1]} /></mesh>
    </group>
  );
}

function Dish() {
  const ref = useRef<THREE.Group>(null);
  const beacon = useRef<THREE.MeshBasicMaterial>(null);
  const { shell, extra } = useMemo(() => {
    const pts = Array.from({ length: 12 }, (_, i) => { const r = (i / 11) * 3.3; return new THREE.Vector2(r, r * r * 0.115); });
    const back = [...pts].reverse().map((p) => new THREE.Vector2(p.x, p.y - 0.12));
    const k = new Kit();
    k.prism('metal', rgb('#777571'), [[-0.5, 0.5], [0.5, 0.5], [0.5, -0.5], [-0.5, -0.5]], -0.6, 1.1, { bevel: 0.1 });
    for (const s of [-1, 1]) k.box('metal', rgb('#656360'), s * 0.85, 0.5, 0, 0.25, 1.7, 0.7);
    return { shell: new THREE.LatheGeometry([...pts, ...back], 36), extra: k.build().metal! };
  }, []);
  const dishMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#c5c2bc', roughness: 0.5, metalness: 0.35, side: THREE.DoubleSide, emissive: '#5a35a8', emissiveIntensity: 0.25 }), []);
  const rod = useMemo(() => new THREE.MeshStandardMaterial({ color: '#777571', roughness: 0.5, metalness: 0.5 }), []);
  useFrame(() => {
    if (ref.current) ref.current.rotation.y = Math.sin(uTime.value * 0.13) * 1.1;
    beacon.current?.color.setRGB(Math.sin(uTime.value * 3) > 0.2 ? 6 : 0.7, 0.25, 0.2);
  });
  return (
    <group position={DISH}>
      <group ref={ref}>
        <mesh geometry={extra} material={metal} />
        <group position={[0, 2, 0.2]} rotation-x={0.85}>
          <mesh geometry={shell} material={dishMat} castShadow />
          {[0, 1, 2].map((i) => <mesh key={i} material={rod} position={[Math.sin(i * 2.09) * 0.95, 1.35, Math.cos(i * 2.09) * 0.95]} rotation={[-Math.cos(i * 2.09) * 0.62, 0, Math.sin(i * 2.09) * 0.62]}><cylinderGeometry args={[0.035, 0.035, 2.5, 5]} /></mesh>)}
          <mesh position={[0, 2.4, 0]}><sphereGeometry args={[0.2, 12, 8]} /><meshBasicMaterial ref={beacon} /></mesh>
        </group>
      </group>
    </group>
  );
}

function usePortrait() {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  useEffect(() => {
    const i = new Image();
    i.onload = () => setImg(i);
    i.src = `${import.meta.env.BASE_URL}${profile.portrait}`;
  }, []);
  return img;
}

function Building({ b, build, quality, children }: { b: BuildingPlacement; build: (k: Kit) => BuildingSpec; quality: Quality; children?: React.ReactNode }) {
  const { kit, spec } = useMemo(() => {
    const k = new Kit();
    let spec!: BuildingSpec;
    k.at(b.x, 0, b.z, b.ry, () => { spec = build(k); });
    return { kit: k.build(), spec };
  }, [b, build]);
  return (
    <group>
      <KitMeshes kit={kit} shadow={quality !== 'low'} onClick={() => visit(b.id)} />
      <group position={[b.x, 0, b.z]} rotation-y={b.ry}>
        <Entrance b={b} />
        {spec.screens.map((s, i) => (
          <HoloScreen key={i} s={s} onClick={(e) => {
            if (e.delta > 6 || useGame.getState().phase !== 'play') return;
            e.stopPropagation();
            // a station opens its own project when the visitor is standing in the forecourt
            if (s.projectId) {
              const [x, z] = toWorld(b, s.pos[0], s.pos[2]);
              if (Math.hypot(live.x - x, live.z - z) < 14) return useGame.getState().openPanel('projects', s.projectId);
            }
            visit(b.id);
          }} />
        ))}
        {children}
      </group>
    </group>
  );
}

export function Buildings({ quality }: { quality: Quality }) {
  const portrait = usePortrait();
  const profileBuild = useMemo(() => (k: Kit) => profileHq(k, portrait), [portrait]);
  const setNearby = useGame((s) => s.set);
  useFrame(() => {
    const s = useGame.getState();
    if (s.phase !== 'play') return;
    let best: DestinationId | null = null;
    let bd = INTERACTION_RADIUS;
    for (const b of buildings) {
      const [x, z] = interactionPoint(b.id);
      const d = Math.hypot(live.x - x, live.z - z);
      if (d < bd) { bd = d; best = b.id; }
    }
    if (best !== s.nearby) setNearby({ nearby: best });
  });
  return (
    <group>
      <Building b={buildings[0]} build={profileBuild} quality={quality} />
      <Building b={buildings[1]} build={careerTower} quality={quality} />
      <Building b={buildings[2]} build={skillLab} quality={quality}><Orbiters /></Building>
      <Building b={buildings[3]} build={projectMuseum} quality={quality} />
      <Building b={buildings[4]} build={educationCenter} quality={quality} />
      <Building b={buildings[5]} build={contactStation} quality={quality}><Dish /></Building>
    </group>
  );
}
