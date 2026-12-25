import { cutRect, ngon, rgb, type Kit } from '../build/kit';
import { seeded } from '../world/layout';
import { C, PURPLE_WINDOWS, WARM_WINDOWS, parapet, portal, steps, type BuildingSpec } from './shared';

/** Round laboratory with a glass dome, server racks behind glass and floating technology tags. */
export function skillLab(k: Kit): BuildingSpec {
  const rnd = seeded(303);
  const R = 8.6;
  k.prism('stone', C.stoneDark, ngon(16, R + 1.3, 0.196), 0, 0.45, { bevel: 0.1 });
  k.outline(C.purple, ngon(16, R + 1.34, 0.196), 0.24, 0.06);
  k.prism('stone', C.stone, ngon(16, R, 0.196), 0.45, 5.4);
  // bays: windows between buttresses
  const pts = ngon(16, R, 0.196);
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % 16];
    const l = Math.hypot(p[0], p[1]);
    k.at(p[0] * (1 + 0.25 / l), 0, p[1] * (1 + 0.25 / l), Math.atan2(p[0], p[1]), () => {
      k.box('stone', C.stoneLight, 0, 0.45, 0, 0.9, 5.4, 0.9);
      k.strip(C.purple, [0, 1, 0.48], [0, 5.2, 0.48], 0.09);
    });
    const front = (p[1] + q[1]) / 2 > R * 0.9;
    if (!front) k.windows(p[0] * 0.985 + q[0] * 0.015, p[1] * 0.985 + q[1] * 0.015, q[0], q[1], 1.3, 4.7, 2, 2, (p[1] + q[1]) / 2 > 0 ? PURPLE_WINDOWS : WARM_WINDOWS, { rnd, lit: 0.88, gap: 0.3, out: 0.06, frame: C.metalDark });
  });
  k.prism('stone', C.stoneLight, ngon(16, R + 0.7, 0.196), 5.4, 5.95, { bevel: 0.14, bottom: true });
  k.outline(C.purple, ngon(16, R + 0.74, 0.196), 5.6, 0.1);
  k.prism('stone', C.stoneDark, ngon(16, 7, 0.196), 5.95, 7.6);
  const p2 = ngon(16, 7, 0.196);
  p2.forEach((p, i) => { const q = p2[(i + 1) % 16]; k.windows(p[0], p[1], q[0], q[1], 6.2, 7.3, 2, 1, PURPLE_WINDOWS, { rnd, lit: 0.95, gap: 0.22 }); });
  k.prism('stone', C.stoneLight, ngon(16, 7.35, 0.196), 7.6, 8.1, { bevel: 0.12, bottom: true });
  k.outline(C.cyan, ngon(16, 7.4, 0.196), 7.8, 0.08);
  // dome: glass shell, metal ribs, glowing core
  const D = 6;
  const rings = 6;
  const at = (a: number, e: number, r: number) => [Math.cos(a) * Math.cos(e) * r, 8.1 + Math.sin(e) * r * 0.92, Math.sin(a) * Math.cos(e) * r];
  const glassA = rgb('#8a5cff', 0.9);
  for (let i = 0; i < 16; i++) {
    const a0 = -(i / 16) * Math.PI * 2;
    const a1 = -((i + 1) / 16) * Math.PI * 2;
    for (let j = 0; j < rings; j++) {
      const e0 = (j / rings) * 1.36;
      const e1 = ((j + 1) / rings) * 1.36;
      k.quad('glass', glassA, at(a0, e0, D), at(a1, e0, D), at(a1, e1, D), at(a0, e1, D));
      if (i % 2 === 0) k.strip(j > 3 ? C.pink : C.metal, at(a0, e0, D + 0.05), at(a0, e1, D + 0.05), 0.17, j > 3 ? 'glow' : 'metal');
      if (j === 2) k.strip(C.purple, at(a0, e0, D + 0.05), at(a1, e0, D + 0.05), 0.1);
      if (rnd() < 0.4) k.quad('glow', rgb(rnd() < 0.5 ? '#7a48ff' : '#c26bff', 0.35 + rnd() * 0.5), at(a0 - 0.05, e0 + 0.03, D - 0.1), at(a1 + 0.05, e0 + 0.03, D - 0.1), at(a1 + 0.05, e1 - 0.03, D - 0.1), at(a0 - 0.05, e1 - 0.03, D - 0.1));
    }
  }
  k.prism('metal', C.metal, ngon(12, 1.6), 13.75, 14.3, { bevel: 0.12 });
  k.prism('glow', C.pink, ngon(12, 0.9), 14.3, 14.55, { bevel: 0 });
  k.cyl('metal', C.metal, 0, 14.5, 0, 0.12, 2.6, 6);
  // side annexes
  for (const s of [-1, 1]) {
    k.at(s * 11, 0, -0.5, 0, () => {
      k.prism('stone', C.stoneDark, cutRect(2.6, 3.4, 0.7), 0, 5.2);
      k.windows(-1.8, 3.4, 1.8, 3.4, 0.9, 4.4, 2, 3, PURPLE_WINDOWS, { rnd, lit: 0.9, frame: C.metalDark });
      if (s > 0) k.windows(2.6, 2.6, 2.6, -2.6, 0.9, 4.4, 3, 3, PURPLE_WINDOWS, { rnd, lit: 0.8, frame: C.metalDark });
      else k.windows(-2.6, -2.6, -2.6, 2.6, 0.9, 4.4, 3, 3, PURPLE_WINDOWS, { rnd, lit: 0.8, frame: C.metalDark });
      parapet(k, 2.6, 3.4, 0.7, 5.2, C.purple);
      k.cyl('metal', C.metal, 0, 5.6, 0, 1.2, 0.9, 12);
      k.cyl('metal', C.metalDark, 0, 6.5, 0, 0.8, 0.2, 12);
    });
    // server racks under a canopy
    k.at(s * 5, 0, 8.7, s * 0.35, () => {
      for (let r = 0; r < 3; r++) {
        const x = (r - 1) * 1.05;
        k.box('metal', C.metalDark, x, 0.1, 0, 0.92, 2.7, 0.7);
        for (let y = 0; y < 9; y++) {
          k.quad('glow', rgb('#101010'), [x - 0.38, 0.35 + y * 0.27, 0.36], [x + 0.38, 0.35 + y * 0.27, 0.36], [x + 0.38, 0.56 + y * 0.27, 0.36], [x - 0.38, 0.56 + y * 0.27, 0.36]);
          for (let d = 0; d < 5; d++) if (rnd() < 0.72) { const c = rgb(['#39e6ff', '#a35cff', '#58ffb0', '#4a86ff'][Math.floor(rnd() * 4)], 2.4); const X = x - 0.32 + d * 0.14; k.quad('glow', c, [X, 0.42 + y * 0.27, 0.37], [X + 0.08, 0.42 + y * 0.27, 0.37], [X + 0.08, 0.49 + y * 0.27, 0.37], [X, 0.49 + y * 0.27, 0.37]); }
        }
      }
      k.box('metal', C.metal, 0, 2.85, 0.1, 3.5, 0.16, 1.2);
      k.strip(C.purple, [-1.7, 2.9, 0.72], [1.7, 2.9, 0.72], 0.08);
      k.light(0, 1.6, 1.4, [0.45, 0.35, 1], 5, 1);
    });
  }
  steps(k, 9.5, 4.4);
  portal(k, 8.64, 3, 3.5, C.purple, rgb('#8c4dff', 2.4));
  k.light(0, 11, 0, [0.6, 0.3, 1], 14, 0.9);
  return {
    screens: [
      { kind: { type: 'data', seed: 41 }, color: '#8f7bff', size: [2.4, 3.4], pos: [9.1, 3.3, 5.6], ry: 0.95, float: 0.06, double: true, power: 1.5, res: [256, 384] },
      { kind: { type: 'data', seed: 42 }, color: '#8f7bff', size: [2.4, 3.4], pos: [-9.1, 3.3, 5.6], ry: -0.95, float: 0.06, double: true, power: 1.5, res: [256, 384] },
    ],
  };
}
