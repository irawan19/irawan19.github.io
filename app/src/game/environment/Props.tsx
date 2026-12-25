import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Kit, cutRect, ngon, rgb, type MatKey } from '../build/kit';
import * as mats from '../build/materials';
import { C } from '../buildings/shared';
import { FOUNTAIN_RADIUS, OVERLOOK, PLAZA_RADIUS, WATER_LEVEL, benches, coast, groundHeight, lamps, railing, seeded, trees } from '../world/layout';
import type { Quality } from '../../stores/useGame';

export function KitMeshes({ kit, shadow = true, onClick }: { kit: ReturnType<Kit['build']>; shadow?: boolean; onClick?: () => void }) {
  return (
    <>
      {(Object.keys(kit) as MatKey[]).map((m) => (
        <mesh key={m} geometry={kit[m]} material={mats[m]} castShadow={shadow && m !== 'glow' && m !== 'glass'} receiveShadow={m === 'stone' || m === 'metal'} renderOrder={m === 'glass' ? 2 : 0}
          onClick={onClick && ((e) => { if (e.delta < 6) { e.stopPropagation(); onClick(); } })} />
      ))}
    </>
  );
}

/** Lamps, benches, planters, signposts, overlook deck and fountain basin, merged together. */
export function Props({ quality }: { quality: Quality }) {
  const kit = useMemo(() => {
    const k = new Kit();
    for (const l of lamps) {
      k.at(l.x, l.y, l.z, l.ry, () => {
        k.prism('metal', C.metalDark, ngon(6, 0.24), 0, 0.42, { bevel: 0.05, top: 0.75 });
        k.cyl('metal', C.metalDark, 0, 0.4, 0, 0.07, 3.1, 6);
        k.strip(C.metalDark, [0, 3.42, -0.05], [0, 3.62, 0.72], 0.1, 'metal');
        k.box('metal', C.metal, 0, 3.52, 0.72, 0.34, 0.14, 0.62, { bevel: 0.03 });
        k.quad('glow', rgb('#ffc27a', 5), [-0.13, 3.51, 0.46], [0.13, 3.51, 0.46], [0.13, 3.51, 0.98], [-0.13, 3.51, 0.98]);
        k.quad('glow', rgb('#ffc27a', 5), [-0.13, 3.51, 0.98], [0.13, 3.51, 0.98], [0.13, 3.51, 0.46], [-0.13, 3.51, 0.46]);
        k.box('glow', rgb('#ffb566', 4), 0, 3.44, 0.72, 0.24, 0.07, 0.5, { bevel: 0 });
        k.strip(C.cyan, [0, 0.9, 0.08], [0, 1.5, 0.08], 0.035);
      });
    }
    for (const b of benches) {
      k.at(b.x, b.y, b.z, b.ry, () => {
        for (const s of [-1, 1]) k.box('stone', C.stoneDark, s * 0.72, 0, 0, 0.22, 0.42, 0.52, { bevel: 0.03 });
        for (let i = 0; i < 3; i++) k.box('metal', rgb('#7a5238'), 0, 0.42, -0.18 + i * 0.18, 1.8, 0.07, 0.15, { bevel: 0.02 });
        for (let i = 0; i < 2; i++) k.box('metal', rgb('#7a5238'), 0, 0.62 + i * 0.2, -0.3, 1.8, 0.14, 0.06, { bevel: 0.02 });
        k.strip(C.cyan, [-0.6, 0.36, 0.27], [0.6, 0.36, 0.27], 0.03);
      });
    }
    // overlook deck
    const { x, z, height, radius } = OVERLOOK;
    k.at(x, 0, z, 0, () => {
      k.prism('metal', C.metalDark, ngon(12, radius + 0.25, 0.26), height - 2.4, height - 0.05, { bevel: 0.06, cap: false });
      k.outline(C.cyan, ngon(12, radius + 0.3, 0.26), height - 0.42, 0.07);
    });
    railing.forEach((p, i) => {
      k.at(p.x, p.y, p.z, p.ry, () => {
        if (i % 2 === 0) {
          k.prism('metal', C.metal, cutRect(0.3, 0.3, 0.08), 0, 1.25, { bevel: 0.08 });
          k.box('glow', C.cyan, 0, 0.35, 0, 0.64, 0.5, 0.3, { bevel: 0 });
          k.box('glow', C.cyan, 0, 0.35, 0, 0.3, 0.5, 0.64, { bevel: 0 });
        } else k.box('metal', C.metalDark, 0, 0, 0, 0.12, 1.02, 0.12);
      });
      const n = railing[i + 1];
      if (n) for (const y of [0.45, 0.74, 1.05]) k.strip(y > 1 ? C.metal : C.metalDark, [p.x, p.y + y, p.z], [n.x, n.y + y, n.z], y > 1 ? 0.13 : 0.05, 'metal');
    });
    // fountain
    k.prism('stone', C.stoneLight, ngon(24, FOUNTAIN_RADIUS), 0, 0.62, { bevel: 0.12, cap: false });
    k.prism('stone', C.stoneDark, ngon(24, FOUNTAIN_RADIUS - 0.08), 0, 0.3);
    for (let i = 0; i < 24; i++) {
      const a = -(i / 24) * Math.PI * 2;
      const b = -((i + 1) / 24) * Math.PI * 2;
      const P = (t: number, r: number, y: number) => [Math.cos(t) * r, y, Math.sin(t) * r];
      const R = FOUNTAIN_RADIUS - 0.1;
      k.quad('stone', C.stoneLight, P(a, R, 0.6), P(b, R, 0.6), P(b, R - 0.45, 0.6), P(a, R - 0.45, 0.6));
      k.quad('stone', C.stone, P(b, R - 0.45, 0.3), P(a, R - 0.45, 0.3), P(a, R - 0.45, 0.6), P(b, R - 0.45, 0.6));
    }
    k.outline(C.cyan, ngon(24, FOUNTAIN_RADIUS + 0.03), 0.32, 0.09);
    k.prism('stone', C.stone, ngon(12, 1.9), 0.3, 0.85, { bevel: 0.1 });
    k.outline(C.cyan, ngon(12, 1.93), 0.62, 0.07);
    k.prism('metal', C.metal, ngon(8, 1.15), 0.85, 1.35, { top: 0.7 });
    k.light(0, 2.4, 0, [1, 0.9, 0.76], 7, 1.6);
    // teleport pylons around the plaza
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      k.at(Math.cos(a) * (FOUNTAIN_RADIUS + 1.5), 0, Math.sin(a) * (FOUNTAIN_RADIUS + 1.5), -a, () => k.cyl('glow', i % 2 ? C.purple : C.cyan, 0, 0.012, 0, 0.34, 0.03, 16, { bevel: 0 }));
    }
    // planters just outside the plaza edge
    const rnd = seeded(61);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + 0.1;
      const px = Math.cos(a) * (PLAZA_RADIUS + 1.9);
      const pz = Math.sin(a) * (PLAZA_RADIUS + 1.9);
      if ([0, Math.PI / 2, -Math.PI / 2, -2.5, -0.65, 2.55, 0.6].some((r) => Math.abs(Math.atan2(Math.sin(a - r), Math.cos(a - r))) < 0.26)) continue;
      if (trees.some((t) => Math.hypot(t.x - px, t.z - pz) < 1.6)) continue;
      k.at(px, groundHeight(px, pz), pz, -a + Math.PI / 2, () => {
        k.prism('stone', C.stoneDark, cutRect(1.3, 0.55, 0.15), 0, 0.55, { bevel: 0.06 });
        for (let j = 0; j < 11; j++) {
          const [ox, oz] = [-1.05 + j * 0.21, (rnd() - 0.5) * 0.5];
          const h = 0.75 + rnd() * 0.35;
          k.prism('stone', rgb(['#2f5a35', '#3d6e3c', '#4f7f45'][j % 3]), ngon(7, 0.24 + rnd() * 0.12, rnd()).map(([p, q]) => [p + ox, q + oz]), 0.45, h, { bevel: 0.12, top: 0.8, topOffset: [ox * 0.2, oz * 0.2], topColor: rgb('#5f9450') });
        }
      });
    }
    return k.build();
  }, []);
  return <KitMeshes kit={kit} shadow={quality !== 'low'} />;
}

/** Energy crystal, light column and orbiting rings above the central basin. */
export function Fountain() {
  const crystal = useRef<THREE.Group>(null);
  const rings = useRef<(THREE.Mesh | null)[]>([]);
  const mat = useMemo(() => ({
    column: mats.beamMaterial('#ffe6c2', 0.85, 9),
    inner: mats.beamMaterial('#ffe6c2', 1.1, 5),
    ring: new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe6c2').multiplyScalar(2.6) }),
    crystal: new THREE.MeshStandardMaterial({ color: '#ffe6c2', emissive: '#ffe6c2', emissiveIntensity: 1.7, roughness: 0.15, metalness: 0.1, flatShading: true, transparent: true, opacity: 0.88 }),
    pool: new THREE.ShaderMaterial({
      uniforms: { uTime: mats.uTime },
      vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 vP; uniform float uTime; void main(){ float r = length(vP);
        float w = sin(r * 9.0 - uTime * 4.0) * 0.5 + 0.5; float c = sin(vP.x * 5.0 + uTime * 1.3 + sin(vP.y * 6.0 + uTime)) * 0.5 + 0.5;
        vec3 col = mix(vec3(0.136, 0.133, 0.129), vec3(1.25, 1.125, 0.95), pow(w, 4.0) * 0.55 + pow(c, 6.0) * 0.4 + smoothstep(3.6, 1.6, r) * 0.45);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    }),
  }), []);
  useFrame((_, dt) => {
    const t = mats.uTime.value;
    if (crystal.current) {
      crystal.current.rotation.y += Math.min(dt, 0.1) * 0.6;
      crystal.current.position.y = 3.3 + Math.sin(t * 1.2) * 0.16;
    }
    rings.current.forEach((r, i) => { if (r) { r.rotation.set(Math.PI / 2 + Math.sin(t * 0.5 + i * 2) * 0.35, Math.cos(t * 0.4 + i) * 0.35, t * 0.4); r.position.y = 2.5 + i * 0.95; } });
  });
  return (
    <group>
      <mesh material={mat.pool} position={[0, 0.44, 0]} rotation-x={-Math.PI / 2}><circleGeometry args={[3.9, 40]} /></mesh>
      <group ref={crystal}>
        <mesh material={mat.crystal} scale={[0.72, 1.55, 0.72]}><octahedronGeometry args={[1, 0]} /></mesh>
        {[0, 1, 2, 3].map((i) => <mesh key={i} material={mat.crystal} position={[Math.cos(i * 1.57) * 1.2, Math.sin(i * 2) * 0.4, Math.sin(i * 1.57) * 1.2]} scale={[0.15, 0.36, 0.15]}><octahedronGeometry args={[1, 0]} /></mesh>)}
      </group>
      {[0, 1, 2].map((i) => <mesh key={i} ref={(m) => { rings.current[i] = m; }} material={mat.ring}><torusGeometry args={[1.75 - i * 0.18, 0.022, 6, 56]} /></mesh>)}
      <mesh material={mat.column} position={[0, 5.3, 0]}><cylinderGeometry args={[2.3, 1.6, 10, 40, 1, true]} /></mesh>
      <mesh material={mat.inner} position={[0, 7.4, 0]}><cylinderGeometry args={[0.55, 0.8, 14, 20, 1, true]} /></mesh>
      <pointLight position={[0, 3.4, 0]} color="#ffe6c2" intensity={90} distance={26} decay={1.8} />
    </group>
  );
}

/** Waterfalls dropping from the cliffs. */
export function Waterfalls() {
  const { geometry, material } = useMemo(() => {
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    for (const [a, w] of [[0.55, 2.6], [0.72, 1.6], [1.02, 1.9], [2.35, 2.2], [2.6, 1.5]] as const) {
      const dx = Math.cos(a);
      const dz = Math.sin(a);
      let r = 48;
      while (coast(3 + dx * r, 1 + dz * r) > 2.9) r += 0.1;
      const base = pos.length / 3;
      const n = 8;
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const R = r + t * 2.6 + 0.25;
        const cx = 3 + dx * R;
        const cz = 1 + dz * R;
        const y = Math.max(WATER_LEVEL - 0.1, Math.min(groundHeight(cx, cz) + 0.35, 0.3 - t * t * 4.3 + 0.25));
        for (const s of [-1, 1]) {
          pos.push(cx - dz * w * 0.5 * s * (1 + t * 0.35), y, cz + dx * w * 0.5 * s * (1 + t * 0.35));
          uv.push((s + 1) / 2, t);
        }
        if (i < n) { const k = base + i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    return {
      geometry: g,
      material: new THREE.ShaderMaterial({
        uniforms: { uTime: mats.uTime }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `varying vec2 vUv; uniform float uTime;
          float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
          float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
          void main(){ float s = n(vec2(vUv.x * 14.0, vUv.y * 3.0 - uTime * 2.4)) * 0.6 + n(vec2(vUv.x * 30.0, vUv.y * 6.0 - uTime * 4.0)) * 0.4;
          float e = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x) * smoothstep(0.0, 0.12, vUv.y);
          vec3 c = mix(vec3(0.7, 0.63, 0.532), vec3(0.927, 0.909, 0.882), smoothstep(0.35, 0.8, s + vUv.y * 0.15));
          gl_FragColor = vec4(c, e * (0.42 + s * 0.5));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          }`,
      }),
    };
  }, []);
  return <mesh geometry={geometry} material={material} renderOrder={1} />;
}

/** Drifting motes of light. Moved entirely on the GPU. */
export function Motes({ count }: { count: number }) {
  const { geometry, material } = useMemo(() => {
    const rnd = seeded(91);
    const pos = new Float32Array(count * 3);
    const seed = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      let x = 0;
      let z = 0;
      const core = i % 4 === 0;
      do { x = (rnd() - 0.5) * (core ? 22 : 124); z = (rnd() - 0.5) * (core ? 22 : 118); } while (coast(x, z) < 2);
      pos.set([x, groundHeight(x, z) + 0.5 + rnd() * (core ? 7 : 3.4), z], i * 3);
      seed.set([rnd(), rnd()], i * 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('seed', new THREE.BufferAttribute(seed, 2));
    return {
      geometry: g,
      material: new THREE.ShaderMaterial({
        uniforms: { uTime: mats.uTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: `attribute vec2 seed; uniform float uTime; varying float vA; varying float vS; void main(){ vec3 p = position; float t = uTime * (0.25 + seed.x * 0.4) + seed.y * 40.0;
          p += vec3(sin(t) * 0.9, sin(t * 1.3) * 0.5, cos(t * 0.8) * 0.9); vec4 mv = modelViewMatrix * vec4(p, 1.0);
          vA = (0.35 + 0.65 * sin(t * 2.6)) * smoothstep(70.0, 20.0, -mv.z) * smoothstep(0.6, 3.0, -mv.z); vS = seed.x; gl_PointSize = min(9.0, (26.0 + 30.0 * seed.y) / -mv.z); gl_Position = projectionMatrix * mv; }`,
        fragmentShader: `varying float vA; varying float vS; void main(){ float d = length(gl_PointCoord - 0.5); vec3 c = vS < 0.55 ? vec3(1.4, 1.26, 1.064) : vS < 0.8 ? vec3(1.5, 1.05, 0.54) : vec3(1.5, 0.9, 0.35); gl_FragColor = vec4(c * smoothstep(0.5, 0.0, d) * max(vA, 0.0), 1.0); }`,
      }),
    };
  }, [count]);
  return <points geometry={geometry} material={material} frustumCulled={false} />;
}
