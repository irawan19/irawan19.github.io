import { useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { live, useGame } from '../../stores/useGame';
import { buildings } from '../world/layout';
import { labelNodes } from './visit';

const LIFT: Record<string, number> = { profile: 21, career: 36, skills: 18.5, projects: 13.5, education: 19, contact: 28 };

/** Projects each building's anchor to the screen and moves its HTML label there. */
export function Labels() {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const { v, order, placed } = useMemo(() => ({ v: new THREE.Vector3(), order: [...buildings], placed: [] as [number, number, number][] }), []);
  useFrame(() => {
    if (!labelNodes.size) return;
    const g = useGame.getState();
    placed.length = 0;
    // nearest first, so that a closer building wins when two labels would overlap
    order.sort((a, b) => Math.hypot(live.x - a.x, live.z - a.z) - Math.hypot(live.x - b.x, live.z - b.z));
    for (const b of order) {
      const el = labelNodes.get(b.id);
      if (!el) continue;
      const near = g.phase === 'play' ? Math.hypot(live.x - b.x, live.z - b.z) : 60;
      // the label comes down as the visitor walks up to the building
      const k = THREE.MathUtils.clamp((near - 14) / 30, 0, 1);
      v.set(b.x, THREE.MathUtils.lerp(Math.min(LIFT[b.id], 9), LIFT[b.id], k), b.z).project(camera);
      const w = el.offsetWidth / 2 + 8;
      const x = THREE.MathUtils.clamp((v.x * 0.5 + 0.5) * size.width, w, size.width - w);
      const y = THREE.MathUtils.clamp((-v.y * 0.5 + 0.5) * size.height, Math.min(132, size.height * 0.36), size.height - 160);
      const hidden = v.z > 1 || Math.abs(v.x) > 1.15 || v.y < -1 || v.y > 1.6 || g.panel !== null || near < 13 || placed.some(([px, py, pw]) => Math.abs(px - x) < pw + w - 8 && Math.abs(py - y) < el.offsetHeight + 4);
      el.style.opacity = hidden ? '0' : '1';
      el.style.pointerEvents = hidden ? 'none' : 'auto';
      el.style.visibility = hidden ? 'hidden' : 'visible';
      if (hidden) continue;
      placed.push([x, y, w]);
      el.style.transform = `translate(-50%, -100%) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    }
  });
  return null;
}
