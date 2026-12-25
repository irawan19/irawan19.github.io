import { experience } from '../../data/experience';
import { cutRect, ngon, type Kit } from '../build/kit';
import { seeded } from '../world/layout';
import { C, COOL_WINDOWS, PURPLE_WINDOWS, WARM_WINDOWS, antenna, parapet, portal, rooftop, steps, type BuildingSpec } from './shared';

/** Skyscraper with a vertical light channel. The years on it come from the employment data. */
export function careerTower(k: Kit): BuildingSpec {
  const rnd = seeded(202);
  k.prism('stone', C.stoneDark, cutRect(9.8, 8.4, 2), 0, 0.45, { bevel: 0.1 });
  k.outline(C.blue, cutRect(9.86, 8.46, 2), 0.24, 0.06);
  k.prism('stone', C.stone, cutRect(8.6, 7.2, 2), 0.45, 6);
  k.windows(3, 7.2, 6.4, 7.2, 1.2, 5.3, 3, 3, WARM_WINDOWS, { rnd, lit: 0.95, frame: C.metalDark });
  k.windows(-6.4, 7.2, -3, 7.2, 1.2, 5.3, 3, 3, WARM_WINDOWS, { rnd, lit: 0.95, frame: C.metalDark });
  k.windows(8.6, 5, 8.6, -5, 1.2, 5.3, 7, 3, WARM_WINDOWS, { rnd, lit: 0.7, frame: C.metalDark });
  k.windows(-8.6, -5, -8.6, 5, 1.2, 5.3, 7, 3, WARM_WINDOWS, { rnd, lit: 0.7, frame: C.metalDark });
  parapet(k, 8.6, 7.2, 2, 6, C.blue);

  const tiers: [number, number, number, number, number][] = [[7, 5.9, 1.5, 6.4, 19], [6.1, 5.2, 1.3, 19.4, 31], [5.1, 4.4, 1.1, 31.4, 40]];
  tiers.forEach(([hw, hd, cut, y0, y1], i) => {
    k.prism('stone', i === 1 ? C.slate : C.stoneDark, cutRect(hw, hd, cut), y0, y1);
    const rows = Math.round((y1 - y0) / 1.9);
    const pal = i === 1 ? PURPLE_WINDOWS : [...COOL_WINDOWS, ...WARM_WINDOWS];
    const inner = 1.75;
    const edge = hw - cut - 0.25;
    k.windows(inner + 0.7, hd, edge, hd, y0 + 0.7, y1 - 0.7, 2, rows, pal, { rnd, lit: 0.72, gap: 0.3 });
    k.windows(-edge, hd, -inner - 0.7, hd, y0 + 0.7, y1 - 0.7, 2, rows, pal, { rnd, lit: 0.72, gap: 0.3 });
    k.windows(hw, hd - cut - 0.3, hw, -hd + cut + 0.3, y0 + 0.7, y1 - 0.7, 5, rows, pal, { rnd, lit: 0.6, gap: 0.3 });
    k.windows(-hw, -hd + cut + 0.3, -hw, hd - cut - 0.3, y0 + 0.7, y1 - 0.7, 5, rows, pal, { rnd, lit: 0.6, gap: 0.3 });
    k.windows(edge, -hd, -edge, -hd, y0 + 0.7, y1 - 0.7, 6, rows, pal, { rnd, lit: 0.45, gap: 0.3 });
    parapet(k, hw, hd, cut, y1, i === 1 ? C.purple : C.blue);
    // corner fins and light lines
    for (const s of [-1, 1]) {
      k.box('metal', C.metal, s * (hw - cut * 0.5), y0, hd - cut * 0.5 + 0.25, 0.55, y1 - y0 + 1.4, 0.55);
      k.strip(i === 1 ? C.purple : C.blue, [s * (hw - cut * 0.5) + s * 0.3, y0 + 0.4, hd - cut * 0.5 + 0.55], [s * (hw - cut * 0.5) + s * 0.3, y1 + 0.8, hd - cut * 0.5 + 0.55], 0.12);
      k.box('metal', C.metalDark, s * inner, y0, hd + 0.35, 0.7, y1 - y0 + 0.5, 0.9);
      k.strip(C.cyan, [s * (inner - 0.38), y0, hd + 0.82], [s * (inner - 0.38), y1 + 0.3, hd + 0.82], 0.1);
    }
    // light channel
    const dim: [number, number, number] = [0.035, 0.025, 0.015];
    const mid: [number, number, number] = [0.2, 0.13, 0.06];
    k.quad('glow', [mid, mid, dim, dim], [-inner + 0.35, y0, hd + 0.12], [inner - 0.35, y0, hd + 0.12], [inner - 0.35, y1 + 0.3, hd + 0.12], [-inner + 0.35, y1 + 0.3, hd + 0.12]);
    k.light(0, (y0 + y1) / 2, hd + 3, [1, 0.9, 0.76], 9, 1.2);
  });
  // crown
  k.prism('stone', C.stone, cutRect(3.6, 3.1, 0.8), 40.4, 44);
  k.windows(3.6, 1.8, 3.6, -1.8, 41, 43.4, 3, 1, COOL_WINDOWS, { rnd, lit: 1 });
  k.windows(-3.6, -1.8, -3.6, 1.8, 41, 43.4, 3, 1, COOL_WINDOWS, { rnd, lit: 1 });
  parapet(k, 3.6, 3.1, 0.8, 44, C.cyan);
  k.prism('metal', C.metal, ngon(8, 2, 0.39), 44.4, 46.4, { top: 0.55 });
  k.prism('glow', C.cyan, ngon(8, 0.95, 0.39), 46.4, 46.8, { bevel: 0 });
  antenna(k, 0, 46.8, 0, 6);
  antenna(k, 2.6, 44.4, -1.8, 3.2);
  rooftop(k, [[-6.4, -4.4, 2, 1.2, 2], [6.6, -4, 1.6, 1.8, 2.2]], 6.4);
  steps(k, 8.0, 5.4, 3);
  portal(k, 7.2, 3.6, 3.9, C.blue, [0.5, 1.5, 2.6]);

  const years = [...new Set(experience.map((e) => e.startYear))].sort();
  return {
    screens: [
      ...years.map((y, i) => {
        const h = 9 + (i * 28.5) / (years.length - 1);
        const z = h < 19.3 ? 5.9 : h < 31.2 ? 5.2 : 4.4;
        return { kind: { type: 'years' as const, text: String(y) }, color: '#ffe6c2', size: [3.5, 1.5] as [number, number], pos: [0, h, z + 1.05] as [number, number, number], power: 2.4, base: 0, res: [256, 110] as [number, number] };
      }),
      { kind: { type: 'data', seed: 31 }, color: '#ffe6c2', size: [4.2, 2.8], pos: [0, 42.2, 3.3], power: 1.6, base: 0.14 },
      { kind: { type: 'data', seed: 33, lines: experience.slice(0, 5).map((e) => e.company.split(' - ')[0]) }, color: '#ffe6c2', size: [2.6, 2.3], pos: [-6.6, 3.1, 9.6], ry: 0.4, float: 0.08, double: true, power: 1.5 },
      { kind: { type: 'data', seed: 34, lines: experience.slice(0, 5).map((e) => e.period.split(' - ')[0]) }, color: '#ffe6c2', size: [2.6, 2.3], pos: [6.6, 3.1, 9.6], ry: -0.4, float: 0.08, double: true, power: 1.5 },
    ],
  };
}
