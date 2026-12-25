import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { live, useGame } from '../../stores/useGame';
import { uTime } from '../build/materials';
import { input } from '../controls/input';
import { SPAWN, buildings, groundHeight, toLocal, toWorld, trees, type BuildingPlacement } from '../world/layout';

const MIN_DIST = 2.6;
const MAX_DIST = 15;

/** Shorten the camera boom when a building is in the way. */
function clearDistance(tx: number, ty: number, tz: number, dx: number, dy: number, dz: number, dist: number): number {
  const n = Math.ceil(dist / 0.4);
  for (let i = 2; i <= n; i++) {
    const t = (i / n) * dist;
    const x = tx + dx * t;
    const y = ty + dy * t;
    const z = tz + dz * t;
    for (const b of buildings) {
      const [lx, lz] = toLocal(b, x, z);
      for (const s of b.solids) if (y < s.h && Math.abs(lx - s.x) < s.hw + 0.4 && Math.abs(lz - s.z) < s.hd + 0.4) return Math.max(1.5, t - 0.6);
    }
  }
  return dist;
}

/** Viewpoint for each building's panel: the least obstructed spot in front of the entrance. */
const viewpoints = new Map<string, [number, number, number]>();
function viewpoint(b: BuildingPlacement): [number, number, number] {
  const known = viewpoints.get(b.id);
  if (known) return known;
  let best: [number, number, number] = [b.x, 10, b.z];
  let bestScore = Infinity;
  const back = Math.max(20, b.height * 0.82);
  for (let ai = -5; ai <= 5; ai++) {
    for (const reach of [0.75, 1, 1.25]) {
      for (const lift of [0.2, 0.42, 0.65]) {
        const a = ai * 0.13;
        const [x, z] = toWorld(b, Math.sin(a) * back * reach, b.doorZ + Math.cos(a) * back * reach);
        const y = Math.max(groundHeight(x, z) + 2.4, b.height * lift);
        let score = Math.abs(ai) * 0.35 + Math.abs(reach - 1) * 5 + Math.abs(lift - 0.3) * 5;
        for (const [tx, ty] of [[-6, 0.2], [6, 0.2], [0, 0.12], [0, 0.45], [-5, 0.6], [5, 0.6]]) {
          const [wx, wz] = toWorld(b, tx, b.doorZ);
          for (let i = 0; i < 40; i++) {
            const t = i / 40;
            const [px, py, pz] = [x + (wx - x) * t, y + (b.height * ty - y) * t, z + (wz - z) * t];
            if (trees.some((q) => Math.hypot(q.x - px, q.y + 2.7 * q.s - py, q.z - pz) < 1.9 * q.s + (i < 6 ? 1.6 : 0))) score += i < 6 ? 6 : 0.5;
            if (buildings.some((q) => { if (q === b) return false; const [lx, lz] = toLocal(q, px, pz); return q.solids.some((s) => py < s.h + 1 && Math.abs(lx - s.x) < s.hw + 1.5 && Math.abs(lz - s.z) < s.hd + 1.5); })) score += 4;
          }
        }
        if (score < bestScore) { bestScore = score; best = [x, y, z]; }
      }
    }
  }
  viewpoints.set(b.id, best);
  return best;
}

/** Third-person orbit camera, with separate framing for the menu and for open panels. */
export function CameraRig() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const c = useRef({ yaw: 0, pitch: 0.2, dist: 7, zoom: 7, ready: false, look: new THREE.Vector3(), blend: 1, offset: 0 });
  const v = useMemo(() => ({ pos: new THREE.Vector3(), look: new THREE.Vector3() }), []);
  const phase = useGame((s) => s.phase);
  const panel = useGame((s) => s.panel);

  useEffect(() => {
    c.current.blend = 0;
    if (phase === 'play') { c.current.yaw = 0; c.current.pitch = 0.2; c.current.zoom = 7; }
  }, [phase]);
  useEffect(() => { c.current.blend = 0; }, [panel]);

  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05);
    const s = c.current;
    const g = useGame.getState();
    const portrait = size.width < size.height;
    let rate = 7;
    let offset = 0;

    if (g.phase === 'menu') {
      const t = g.reducedMotion ? 0 : uTime.value;
      const y = groundHeight(SPAWN.x, SPAWN.z);
      const sway = Math.sin(t * 0.16) * 0.35;
      if (portrait) {
        v.pos.set(0.95 + sway * 0.6, y + 1.55, SPAWN.z + 3);
        v.look.set(0.1, y + 0.5, SPAWN.z);
      } else {
        v.pos.set(1.3 + sway, y + 1.7 + Math.sin(t * 0.21) * 0.06, SPAWN.z + 3.1);
        v.look.set(-0.55 + sway * 0.2, y + 1.36, SPAWN.z - 2.6);
      }
      rate = 2.4;
      // on narrower windows, move the character clear of the text
      offset = portrait ? 0 : -Math.min(0.17, Math.max(0, (1560 - size.width) / 3000));
      input.look.x = input.look.y = input.zoom = 0;
    } else if (g.panel) {
      const b = buildings.find((q) => q.id === g.panel)!;
      const [px, py, pz] = viewpoint(b);
      const drift = g.reducedMotion ? 0 : Math.sin(uTime.value * 0.12) * 1.1;
      v.pos.set(px + Math.cos(b.ry) * drift, py, pz - Math.sin(b.ry) * drift);
      const [lx, lz] = toWorld(b, 0, 0);
      v.look.set(lx, b.height * 0.42, lz);
      rate = 2.6;
      offset = portrait ? 0 : 0.27;
      input.look.x = input.look.y = input.zoom = 0;
    } else {
      s.yaw -= input.look.x * 0.0052;
      s.pitch = THREE.MathUtils.clamp(s.pitch + input.look.y * 0.004, -0.12, 1.2);
      s.zoom = THREE.MathUtils.clamp(s.zoom * Math.exp(input.zoom * 0.0011), MIN_DIST, MAX_DIST);
      if (input.look.x || input.look.y) input.lastLook = performance.now();
      input.look.x = input.look.y = input.zoom = 0;
      // drift back behind the character once the visitor stops steering the camera
      if (live.speed > 1 && performance.now() - input.lastLook > 1400) {
        const want = live.heading + Math.PI;
        const d = Math.atan2(Math.sin(want - s.yaw), Math.cos(want - s.yaw));
        if (Math.abs(d) < 2.5) s.yaw += d * (1 - Math.exp(-dt * (g.walkTarget ? 2.2 : 0.9)));
      }
      const tx = live.x;
      const ty = live.y + 1.45;
      const tz = live.z;
      const cp = Math.cos(s.pitch);
      const dx = Math.sin(s.yaw) * cp;
      const dy = Math.sin(s.pitch);
      const dz = Math.cos(s.yaw) * cp;
      const free = clearDistance(tx, ty, tz, dx, dy, dz, s.zoom + (portrait ? 1.6 : 0));
      s.dist += (free - s.dist) * (1 - Math.exp(-dt * (free < s.dist ? 16 : 3.5)));
      v.pos.set(tx + dx * s.dist, ty + dy * s.dist, tz + dz * s.dist);
      v.pos.y = Math.max(v.pos.y, groundHeight(v.pos.x, v.pos.z) + 0.4);
      v.look.set(tx, ty + 0.12, tz);
      rate = 13;
    }

    if (!s.ready) {
      s.ready = true;
      s.blend = 1;
      camera.position.copy(v.pos);
      s.look.copy(v.look);
      s.offset = offset;
    } else {
      // ease into a new framing, then track tightly
      s.blend = Math.min(1, s.blend + dt / (g.reducedMotion ? 0.05 : 1.7));
      const e = g.phase === 'play' && !g.panel ? 2.2 + (rate - 2.2) * s.blend ** 2 : rate;
      const k = 1 - Math.exp(-dt * (g.reducedMotion ? 40 : e));
      camera.position.lerp(v.pos, k);
      s.look.lerp(v.look, k);
      s.offset += (offset - s.offset) * k;
    }
    // keep clear of the hillside while moving between framings
    camera.position.y = Math.max(camera.position.y, groundHeight(camera.position.x, camera.position.z) + 0.35);
    camera.lookAt(s.look);
    const fov = portrait ? 62 : g.phase === 'menu' ? 46 : 52;
    camera.fov += (fov - camera.fov) * (1 - Math.exp(-dt * 3));
    if (Math.abs(s.offset) > 0.002) camera.setViewOffset(size.width, size.height, size.width * s.offset, 0, size.width, size.height);
    else if (camera.view?.enabled) camera.clearViewOffset();
    camera.updateProjectionMatrix();
    live.camYaw = Math.atan2(camera.position.x - s.look.x, camera.position.z - s.look.z);
  });

  return null;
}
