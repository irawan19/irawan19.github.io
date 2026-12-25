import { cutRect, ngon, type Kit } from '../build/kit';
import { seeded } from '../world/layout';
import { C, COOL_WINDOWS, WARM_WINDOWS, antenna, parapet, portal, rooftop, steps, type BuildingSpec } from './shared';

/** Headquarters: stepped tower block with a large portrait hologram above the entrance. */
export function profileHq(k: Kit, portrait: HTMLImageElement | null): BuildingSpec {
  const rnd = seeded(101);
  k.prism('stone', C.stoneDark, cutRect(8.8, 7.6, 2.2), 0, 0.45, { bevel: 0.1 });
  k.outline(C.cyan, cutRect(8.86, 7.66, 2.2), 0.24, 0.06);
  // lobby floor
  k.prism('stone', C.stone, cutRect(7.6, 6.4, 1.9), 0.45, 5.2);
  k.windows(2.6, 6.4, 5.5, 6.4, 1.2, 4.6, 2, 2, WARM_WINDOWS, { rnd, lit: 1, frame: C.metalDark });
  k.windows(-5.5, 6.4, -2.6, 6.4, 1.2, 4.6, 2, 2, WARM_WINDOWS, { rnd, lit: 1, frame: C.metalDark });
  for (const s of [1, -1]) {
    if (s > 0) k.windows(7.6, 4.2, 7.6, -4.2, 1.2, 4.6, 6, 2, WARM_WINDOWS, { rnd, lit: 0.85, frame: C.metalDark });
    else k.windows(-7.6, -4.2, -7.6, 4.2, 1.2, 4.6, 6, 2, WARM_WINDOWS, { rnd, lit: 0.85, frame: C.metalDark });
  }
  k.windows(5.4, -6.4, -5.4, -6.4, 1.2, 4.6, 7, 2, WARM_WINDOWS, { rnd, lit: 0.6, frame: C.metalDark });
  parapet(k, 7.6, 6.4, 1.9, 5.2, C.cyan);
  // main block
  k.prism('stone', C.stoneDark, cutRect(6.9, 5.8, 1.7), 5.6, 13.2);
  for (const [x, z] of [[-6.1, 5], [6.1, 5], [6.1, -5], [-6.1, -5]]) {
    k.prism('stone', C.stoneLight, ngon(4, 1.05, Math.PI / 4).map(([a, b]) => [a + x, b + z]), 5.4, 13.7, { bevel: 0.2 });
    k.strip(C.cyan, [x + Math.sign(x) * 0.78, 6.2, z], [x + Math.sign(x) * 0.78, 12.8, z], 0.1);
    k.strip(C.cyan, [x, 6.2, z + Math.sign(z) * 0.78], [x, 12.8, z + Math.sign(z) * 0.78], 0.1);
  }
  // portrait frame
  k.box('metal', C.metalDark, 0, 6.0, 5.95, 7.6, 7.2, 0.5, { bevel: 0.12 });
  for (const s of [-1, 1]) k.strip(C.cyan, [s * 3.55, 6.3, 6.26], [s * 3.55, 12.9, 6.26], 0.12);
  k.strip(C.cyan, [-3.55, 12.9, 6.26], [3.55, 12.9, 6.26], 0.12);
  k.strip(C.cyan, [-3.55, 6.3, 6.26], [3.55, 6.3, 6.26], 0.12);
  k.windows(6.9, 3.8, 6.9, -3.8, 6.4, 12.6, 4, 4, COOL_WINDOWS, { rnd, lit: 0.85, frame: C.metal });
  k.windows(-6.9, -3.8, -6.9, 3.8, 6.4, 12.6, 4, 4, COOL_WINDOWS, { rnd, lit: 0.85, frame: C.metal });
  k.windows(4.6, -5.8, -4.6, -5.8, 6.4, 12.6, 5, 4, COOL_WINDOWS, { rnd, lit: 0.6, frame: C.metal });
  parapet(k, 7, 5.9, 1.7, 13.2, C.cyan);
  // crown
  k.prism('stone', C.stone, cutRect(4.6, 3.9, 1.2), 13.6, 15.6);
  k.windows(-3.2, 3.9, 3.2, 3.9, 14, 15.2, 6, 1, COOL_WINDOWS, { rnd, lit: 1 });
  k.windows(4.6, 2.5, 4.6, -2.5, 14, 15.2, 4, 1, COOL_WINDOWS, { rnd, lit: 1 });
  k.windows(-4.6, -2.5, -4.6, 2.5, 14, 15.2, 4, 1, COOL_WINDOWS, { rnd, lit: 1 });
  parapet(k, 4.6, 3.9, 1.2, 15.6);
  k.prism('stone', C.stoneLight, ngon(8, 2.4, 0.39), 16, 17, { top: 0.72 });
  k.prism('glow', C.warm, ngon(8, 1.35, 0.39), 17, 17.35, { bevel: 0 });
  k.prism('metal', C.metal, ngon(8, 2.0, 0.39), 17.35, 18.3, { top: 0.2 });
  antenna(k, 0, 18.2, 0, 3.4, C.cyan);
  rooftop(k, [[-5.4, -3.6, 1.6, 0.9, 1.4], [5.2, -3.4, 1.4, 1.3, 1.6]], 13.6);
  steps(k, 7.4, 4.6);
  portal(k, 6.4, 3.2, 3.5, C.cyan, C.warm);
  // identification terminals beside the path
  for (const s of [-1, 1]) {
    k.prism('metal', C.metalDark, cutRect(0.45, 0.3, 0.12).map(([a, b]) => [a + s * 4.1, b + 9.2]), 0, 1.25, { bevel: 0.05 });
    k.strip(C.cyan, [s * 4.1 - 0.4, 0.2, 9.52], [s * 4.1 + 0.4, 0.2, 9.52], 0.06);
  }
  k.light(0, 9, 9, [0.12, 0.62, 1], 11, 1.2);
  return {
    screens: [
      { kind: { type: 'portrait', image: portrait }, color: '#46d8ff', size: [6.7, 6.3], pos: [0, 9.6, 6.36], power: 1.75, base: 0.16, res: [768, 720] },
      { kind: { type: 'data', seed: 4 }, color: '#46d8ff', size: [1.5, 1.1], pos: [-4.1, 2.1, 9.2], ry: 0.25, float: 0.05, double: true, power: 1.4 },
      { kind: { type: 'data', seed: 9 }, color: '#46d8ff', size: [1.5, 1.1], pos: [4.1, 2.1, 9.2], ry: -0.25, float: 0.05, double: true, power: 1.4 },
      { kind: { type: 'data', seed: 14 }, color: '#46d8ff', size: [2.4, 5.4], pos: [6.35, 9.5, 5.24], ry: Math.PI / 4, power: 1.1, res: [256, 512] },
      { kind: { type: 'data', seed: 15 }, color: '#46d8ff', size: [2.4, 5.4], pos: [-6.35, 9.5, 5.24], ry: -Math.PI / 4, power: 1.1, res: [256, 512] },
    ],
  };
}
