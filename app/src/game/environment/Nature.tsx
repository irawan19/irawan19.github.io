import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bakeLight } from '../build/kit';
import { uTime } from '../build/materials';
import { canvas } from '../build/textures';
import { coast, groundHeight, groundLights, padDistance, roadDistance, seeded, trees, type Prop } from '../world/layout';
import { planters } from './Props';
import type { Quality } from '../../stores/useGame';

/** Same shading on both sides of leaves and blades. */
const OUTWARD_NORMALS = 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;';
const dummy = new THREE.Object3D();
const instance = (m: THREE.InstancedMesh, items: Prop[]) => {
  items.forEach((t, i) => {
    dummy.position.set(t.x, t.y, t.z);
    dummy.rotation.set(0, t.ry, 0);
    dummy.scale.setScalar(t.s);
    dummy.updateMatrix();
    m.setMatrixAt(i, dummy.matrix);
  });
  m.instanceMatrix.needsUpdate = true;
  m.computeBoundingSphere();
};

/** A sprig of pointed leaves with midribs, veins and a lit edge. Grey values multiply the tree colour. */
function leafTexture() {
  const { c, g } = canvas(256);
  const rnd = seeded(8);
  const leaf = (x: number, y: number, a: number, len: number, v: number, warm: number) => {
    const w = len * 0.29;
    g.save();
    g.translate(x, y);
    g.rotate(a);
    const shape = () => {
      g.beginPath();
      g.moveTo(0, 0);
      g.bezierCurveTo(len * 0.22, -w * 1.25, len * 0.68, -w, len, 0);
      g.bezierCurveTo(len * 0.68, w, len * 0.22, w * 1.25, 0, 0);
    };
    const px = (k: number) => `rgb(${Math.min(255, v * k * (1 + warm))},${Math.min(255, v * k)},${v * k * (1 - warm)})`;
    shape();
    const gr = g.createLinearGradient(0, -w, 0, w);
    gr.addColorStop(0, px(1.18));
    gr.addColorStop(0.49, px(0.98));
    gr.addColorStop(0.51, px(0.76));
    gr.addColorStop(1, px(0.62));
    g.fillStyle = gr;
    g.fill();
    g.strokeStyle = px(0.42);
    g.lineWidth = 1.6;
    g.stroke();
    g.strokeStyle = px(1.35);
    g.lineWidth = 1.9;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(len * 0.95, 0);
    g.stroke();
    g.lineWidth = 0.9;
    for (let k = 0.2; k < 0.85; k += 0.16) for (const s of [-1, 1]) { g.beginPath(); g.moveTo(len * k, 0); g.lineTo(len * (k + 0.14), s * w * 0.62 * Math.sin(Math.PI * Math.min(0.95, k + 0.12))); g.stroke(); }
    g.restore();
  };
  leaf(94, 128, 0, 68, 150, 0.05); // the crown core samples the centre, which must be opaque
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4 + rnd() * 0.6;
    const r = 8 + (i / 26) * 48 * (0.7 + rnd() * 0.5);
    leaf(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, a + (rnd() - 0.5) * 1.1, 44 + rnd() * 20, 128 + (i / 26) * 24 + rnd() * 64, rnd() * 0.16 - 0.02);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Light shining through leaves and blades, so that foliage looks alive instead of painted. */
const TRANSLUCENT = `#include <emissivemap_fragment>
totalEmissiveRadiance += diffuseColor.rgb * vec3(0.34, 0.46, 0.16) * (0.55 + 0.45 * vNormal.y);`;

/** Leafy crown: a dark core with small leaf cards standing out from it. Normals point outwards for soft shading. */
function crownGeometry(cards: number, seed: number) {
  const rnd = seeded(seed);
  const blobs = Array.from({ length: 6 }, (_, i) => {
    const a = i * 2.4 + rnd();
    const r = i === 0 ? 0 : 0.62 + rnd() * 0.25;
    return { c: new THREE.Vector3(Math.cos(a) * r, 2.75 + (i === 0 ? 0.62 : (rnd() - 0.4) * 0.8), Math.sin(a) * r), r: i === 0 ? 1.06 : 0.7 + rnd() * 0.22 };
  });
  const centre = new THREE.Vector3(0, 2.6, 0);
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const shade = (p: THREE.Vector3) => 0.32 + 0.68 * THREE.MathUtils.smoothstep(p.y, 1.6, 4.1);
  for (const b of blobs) {
    const s = new THREE.IcosahedronGeometry(b.r * (cards ? 0.68 : 1.08), 1);
    const p = s.attributes.position;
    const base = pos.length / 3;
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const w = 1 + 0.09 * Math.sin(v.x * 9 + v.y * 7) * Math.cos(v.z * 8);
      const n = v.clone().normalize();
      v.multiplyScalar(w).add(b.c);
      pos.push(v.x, v.y, v.z);
      nor.push(n.x, n.y, n.z);
      uv.push(0.5, 0.5);
      const k = shade(v) * (cards ? 0.34 : 0.95);
      col.push(k, k, k);
      idx.push(base + i);
    }
  }
  const n = new THREE.Vector3();
  const p = new THREE.Vector3();
  const u = new THREE.Vector3();
  const w = new THREE.Vector3();
  for (let i = 0; i < cards; i++) {
    const b = blobs[Math.floor(rnd() * blobs.length)];
    const z = rnd() * 2 - 1;
    const a = rnd() * 6.283;
    n.set(Math.cos(a) * Math.sqrt(1 - z * z), z, Math.sin(a) * Math.sqrt(1 - z * z));
    p.copy(b.c).addScaledVector(n, b.r * (0.74 + rnd() * 0.3));
    if (blobs.some((q) => q !== b && q.c.distanceTo(p) < q.r * 0.78)) continue;
    u.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).cross(n).normalize();
    w.crossVectors(n, u).addScaledVector(n, (rnd() - 0.5) * 0.9).normalize();
    const s = 0.32 + rnd() * 0.18;
    const out = p.clone().sub(centre).normalize();
    const k = shade(p) * (0.8 + rnd() * 0.45);
    const base = pos.length / 3;
    const young = Math.max(0, rnd() - 0.45) * 0.9;
    for (const [e, f] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      pos.push(p.x + (u.x * e + w.x * f) * s, p.y + (u.y * e + w.y * f) * s, p.z + (u.z * e + w.z * f) * s);
      nor.push(out.x, out.y, out.z);
      uv.push((e + 1) / 2, (f + 1) / 2);
      col.push(k * (1 + young), k * (1 + young * 0.42), k * (1 - young * 0.4));
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}

function trunkGeometry() {
  const parts: THREE.BufferGeometry[] = [];
  const t = new THREE.CylinderGeometry(0.1, 0.23, 2.4, 7, 3);
  t.translate(0, 1.1, 0);
  parts.push(t);
  for (let i = 0; i < 3; i++) {
    const b = new THREE.CylinderGeometry(0.035, 0.08, 1.1, 5);
    b.translate(0, 0.5, 0);
    b.rotateZ(0.75);
    b.rotateY(i * 2.1);
    b.translate(0, 1.6, 0);
    parts.push(b);
  }
  return mergeGeometries(parts)!;
}

/** Light reaching each tree, stored as an instance colour. */
const treeTint = (t: Prop, base: THREE.Color) => {
  const l = [0, 1, 0].reduce<number[]>((s) => s, [0, 0, 0]);
  const b = bakeLight(new Float32Array([t.x, t.y + 2.4, t.z]), new Float32Array([0, 0.2, 0]), groundLights);
  for (let i = 0; i < 3; i++) l[i] = b[i];
  return new THREE.Color(base.r * (1 + l[0] * 5), base.g * (1 + l[1] * 5), base.b * (1 + l[2] * 5));
};

export function Trees({ quality }: { quality: Quality }) {
  const items = quality === 'low' ? trees.filter((_, i) => i % 3 !== 2) : trees;
  const shrubs = useMemo(() => {
    const rnd = seeded(61);
    return planters.flatMap((p) => [-0.78, 0, 0.78].map((o) => ({ x: p.x + Math.cos(p.ry) * o, z: p.z - Math.sin(p.ry) * o, y: p.y - 0.06, ry: rnd() * 6, s: 0.33 + rnd() * 0.06 })));
  }, []);
  const shrubRef = useRef<THREE.InstancedMesh>(null);
  const groups = useMemo(() => [0, 1, 2].map((k) => items.filter((_, i) => i % 3 === k)), [items]);
  const crowns = useMemo(() => [11, 23, 37].map((s) => crownGeometry(quality === 'low' ? 190 : quality === 'medium' ? 430 : 680, s)), [quality]);
  useEffect(() => () => crowns.forEach((c) => c.dispose()), [crowns]);
  const trunk = useMemo(trunkGeometry, []);
  const trunkMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#4a3527', roughness: 1 }), []);
  const crownMat = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, side: THREE.DoubleSide, map: leafTexture(), alphaTest: 0.45 });
    m.onBeforeCompile = (s) => {
      s.uniforms.uTime = uTime;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', `#include <begin_vertex>
        float ph = instanceMatrix[3].x * 0.6 + instanceMatrix[3].z * 0.4;
        transformed.xz += vec2(sin(uTime * 1.1 + ph + position.y * 1.3), cos(uTime * 0.9 + ph + position.x)) * 0.028 * max(0.0, position.y - 1.4);`);
      // keep crown normals facing outwards on both sides of the leaf cards
      s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', OUTWARD_NORMALS).replace('#include <emissivemap_fragment>', TRANSLUCENT);
    };
    return m;
  }, []);
  // the core uses the leaf texture centre, which must be opaque
  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const refs = useRef<(THREE.InstancedMesh | null)[]>([]);
  useLayoutEffect(() => {
    if (trunkRef.current) instance(trunkRef.current, items);
    const rnd = seeded(5);
    groups.forEach((g, i) => {
      const m = refs.current[i];
      if (!m) return;
      instance(m, g);
      g.forEach((t, j) => {
        const base = new THREE.Color().setHSL(0.26 + rnd() * 0.1, 0.66 + rnd() * 0.16, 0.3 + rnd() * 0.12);
        m.setColorAt(j, treeTint(t, base));
      });
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    });
    const s = shrubRef.current;
    if (s) {
      instance(s, shrubs);
      shrubs.forEach((t, j) => s.setColorAt(j, treeTint(t, j % 3 === 1 ? new THREE.Color().setHSL(j % 2 ? 0.92 : 0.79, 0.7, 0.5) : new THREE.Color().setHSL(0.29, 0.72, 0.34))));
      if (s.instanceColor) s.instanceColor.needsUpdate = true;
    }
  }, [groups, items, crowns, shrubs]);
  return (
    <group>
      <instancedMesh ref={trunkRef} args={[trunk, trunkMat, items.length]} castShadow={quality !== 'low'} />
      <instancedMesh key={`shrubs-${quality}`} ref={shrubRef} args={[crowns[1], crownMat, shrubs.length]} castShadow={quality !== 'low'} />
      {groups.map((g, i) => <instancedMesh key={`${i}-${quality}`} ref={(m) => { refs.current[i] = m; }} args={[crowns[i], crownMat, g.length]} castShadow={quality !== 'low'} receiveShadow={quality === 'high'} />)}
    </group>
  );
}

/** Grass tufts, flowers and shoreline rocks. */
export function GroundCover({ quality }: { quality: Quality }) {
  const count = quality === 'high' ? 5200 : 2200;
  const rocks = useMemo(() => {
    const rnd = seeded(19);
    const out: Prop[] = [];
    for (let i = 0; i < 6000 && out.length < 230; i++) {
      const x = (rnd() - 0.5) * 146 + 3;
      const z = (rnd() - 0.5) * 138;
      const c = coast(x, z);
      if (c > 3.4 || c < -1.6) continue;
      out.push({ x, z, y: groundHeight(x, z) + 0.1, ry: rnd() * 6, s: 0.6 + rnd() ** 2 * 1.9 });
    }
    return out;
  }, []);
  const tufts = useMemo(() => {
    const rnd = seeded(29);
    const out: Prop[] = [];
    for (let i = 0; i < 40000 && out.length < count; i++) {
      const x = (rnd() - 0.5) * 132 + 3;
      const z = (rnd() - 0.5) * 124;
      if (coast(x, z) < 4 || roadDistance(x, z) < 0.35 || padDistance(x, z) < 0.35) continue;
      out.push({ x, z, y: groundHeight(x, z), ry: rnd() * 6, s: 0.55 + rnd() * 0.7 });
    }
    return out;
  }, [count]);
  const rockGeo = useMemo(() => {
    const g = new THREE.IcosahedronGeometry(1, 1);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const k = 1 + 0.32 * Math.sin(p.getX(i) * 4.1 + p.getY(i) * 2.7) * Math.cos(p.getZ(i) * 3.3 + p.getX(i));
      p.setXYZ(i, p.getX(i) * k * 1.15, p.getY(i) * k * 0.95, p.getZ(i) * k);
    }
    g.computeVertexNormals();
    return g;
  }, []);
  const tuftGeo = useMemo(() => {
    const pos: number[] = [];
    const nor: number[] = [];
    const col: number[] = [];
    const rnd = seeded(2);
    for (let i = 0; i < 9; i++) {
      const a = rnd() * 6.28;
      const r = rnd() * 0.17;
      const h = 0.24 + rnd() * 0.26;
      const lean = 0.05 + rnd() * 0.16;
      const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
      const [ux, uz] = [-Math.sin(a) * 0.026, Math.cos(a) * 0.026];
      pos.push(x - ux, 0, z - uz, x + ux, 0, z + uz, x + Math.cos(a) * lean, h, z + Math.sin(a) * lean);
      for (let k = 0; k < 3; k++) nor.push(0, 1, 0);
      col.push(0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 1.25, 1.25, 1.25);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return g;
  }, []);
  const rockMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#52514e', roughness: 0.95, flatShading: true }), []);
  const tuftMat = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide });
    m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', OUTWARD_NORMALS).replace('#include <emissivemap_fragment>', TRANSLUCENT); };
    return m;
  }, []);
  const rockRef = useRef<THREE.InstancedMesh>(null);
  const tuftRef = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    if (rockRef.current) instance(rockRef.current, rocks);
    const m = tuftRef.current;
    if (!m) return;
    instance(m, tufts);
    const rnd = seeded(6);
    tufts.forEach((t, i) => {
      const flower = rnd() < 0.07;
      m.setColorAt(i, treeTint(t, flower ? new THREE.Color(['#ff7ab8', '#c08bff', '#ffd75e', '#ffffff', '#7fb8ff'][Math.floor(rnd() * 5)]) : new THREE.Color().setHSL(0.26 + rnd() * 0.07, 0.72, 0.28 + rnd() * 0.1)));
    });
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [rocks, tufts]);
  return (
    <group>
      <instancedMesh ref={rockRef} args={[rockGeo, rockMat, rocks.length]} />
      {quality !== 'low' && <instancedMesh key={count} ref={tuftRef} args={[tuftGeo, tuftMat, tufts.length]} />}
    </group>
  );
}
