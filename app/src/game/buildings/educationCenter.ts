import { certifications } from '../../data/certifications';
import { education } from '../../data/education';
import { cutRect, ngon, rgb, type Kit } from '../build/kit';
import { seeded } from '../world/layout';
import { C, COOL_WINDOWS, WARM_WINDOWS, parapet, portal, rooftop, steps, type BuildingSpec } from './shared';

const MINT = rgb('#f0d8b6', 2.2);

/** Academy: colonnade, stepped library block and a floating graduation emblem. */
export function educationCenter(k: Kit): BuildingSpec {
  const rnd = seeded(505);
  k.prism('stone', C.stoneDark, cutRect(11.2, 6.9, 1), 0, 0.45, { bevel: 0.1 });
  k.outline(MINT, cutRect(11.25, 6.95, 1), 0.24, 0.06);
  k.prism('stone', C.stone, cutRect(10.2, 5.2, 0.6), 0.45, 6.2);
  for (const [a, b] of [[-9.4, -2.6], [2.6, 9.4]]) k.windows(a, 5.2, b, 5.2, 1.1, 5.6, 4, 3, WARM_WINDOWS, { rnd, lit: 0.95, frame: C.metalDark, gap: 0.26 });
  k.windows(10.2, 4.2, 10.2, -4.2, 1.1, 5.6, 5, 3, WARM_WINDOWS, { rnd, lit: 0.8, frame: C.metalDark });
  k.windows(-10.2, -4.2, -10.2, 4.2, 1.1, 5.6, 5, 3, WARM_WINDOWS, { rnd, lit: 0.8, frame: C.metalDark });
  k.windows(9.2, -5.2, -9.2, -5.2, 1.1, 5.6, 10, 3, WARM_WINDOWS, { rnd, lit: 0.5, frame: C.metalDark });
  // colonnade
  for (let i = 0; i < 8; i++) {
    const x = -9.8 + i * 2.8;
    if (Math.abs(x) < 2.4) continue;
    k.box('stone', C.stoneLight, x, 0.45, 6.25, 0.95, 0.4, 0.95);
    k.cyl('stone', C.stoneLight, x, 0.85, 6.25, 0.34, 4.9, 10, { top: 0.86 });
    k.box('stone', C.stoneLight, x, 5.7, 6.25, 0.85, 0.35, 0.85);
    k.box('glow', MINT, x, 0.86, 6.7, 0.36, 0.06, 0.06, { bevel: 0 });
  }
  k.box('stone', C.stoneLight, 0, 6.05, 0.7, 21.6, 0.75, 12.6, { bevel: 0.14, bottom: true });
  k.strip(MINT, [-10.6, 6.3, 7.04], [10.6, 6.3, 7.04], 0.1);
  k.strip(MINT, [10.84, 6.3, 6.8], [10.84, 6.3, -5.4], 0.1);
  k.strip(MINT, [-10.84, 6.3, 6.8], [-10.84, 6.3, -5.4], 0.1);
  // library block
  k.prism('stone', C.stoneDark, cutRect(6.4, 4.2, 0.6), 6.8, 11.2);
  k.windows(-5.6, 4.2, 5.6, 4.2, 7.4, 10.7, 8, 2, COOL_WINDOWS, { rnd, lit: 0.85, frame: C.metal });
  k.windows(6.4, 3.4, 6.4, -3.4, 7.4, 10.7, 4, 2, COOL_WINDOWS, { rnd, lit: 0.8, frame: C.metal });
  k.windows(-6.4, -3.4, -6.4, 3.4, 7.4, 10.7, 4, 2, COOL_WINDOWS, { rnd, lit: 0.8, frame: C.metal });
  parapet(k, 6.4, 4.2, 0.6, 11.2, MINT);
  k.prism('stone', C.stone, ngon(8, 2.8, 0.39), 11.6, 12.6);
  k.prism('metal', C.metal, ngon(8, 2.2, 0.39), 12.6, 12.95);
  k.prism('glow', MINT, ngon(8, 1.6, 0.39), 12.95, 13.05, { bevel: 0 });
  for (const s of [-1, 1]) {
    k.prism('stone', C.slate, cutRect(1.5, 3, 0.4).map(([a, b]) => [a + s * 8.6, b - 0.8]), 6.8, 8.6);
    k.windows(s * 8.6 - 1, 2.2, s * 8.6 + 1, 2.2, 7.2, 8.2, 2, 1, WARM_WINDOWS, { rnd, lit: 1 });
  }
  rooftop(k, [[-4.6, -2.4, 1.4, 0.8, 1.2], [4.4, -2.2, 1.2, 1, 1.4]], 11.6);
  steps(k, 6.9, 5, 3);
  portal(k, 5.2, 3.4, 3.8, MINT, C.warm);
  k.light(0, 14, 2, [0.9, 0.81, 0.684], 11, 0.8);
  k.light(-6, 3, 7, [1, 0.6, 0.28], 6.5, 0.6);
  k.light(6, 3, 7, [1, 0.6, 0.28], 6.5, 0.6);
  for (const s of [-1, 1]) k.prism('metal', C.metalDark, cutRect(0.7, 0.35, 0.1).map(([a, b]) => [a + s * 6.4, b + 9.2]), 0, 0.8, { bevel: 0.06 });
  return {
    screens: [
      { kind: { type: 'cap' }, color: '#f0d8b6', size: [4.4, 4.4], pos: [0, 15.6, 0], float: 0.22, billboard: true, double: true, power: 1.7, base: 0 },
      { kind: { type: 'certificate', title: education[0].title.split(',')[0], issuer: education[0].institution }, color: '#f5dcba', size: [2.6, 1.95], pos: [-6.4, 2.1, 9.2], ry: 0.3, float: 0.06, double: true, power: 1.5, res: [512, 384] },
      { kind: { type: 'certificate', title: certifications[0].title.replace(' Certification', ''), issuer: certifications[0].issuer }, color: '#f5dcba', size: [2.6, 1.95], pos: [6.4, 2.1, 9.2], ry: -0.3, float: 0.06, double: true, power: 1.5, res: [512, 384] },
    ],
  };
}
