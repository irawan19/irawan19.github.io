import { cutRect, ngon, rgb, type Kit } from '../build/kit';
import { seeded } from '../world/layout';
import { C, PURPLE_WINDOWS, WARM_WINDOWS, antenna, parapet, portal, steps, type BuildingSpec } from './shared';

/** Where the rotating dish sits, in local space. */
export const DISH: [number, number, number] = [0, 22.6, -0.4];

/** Communication tower on a stepped base, topped by a satellite dish and signal masts. */
export function contactStation(k: Kit): BuildingSpec {
  const rnd = seeded(606);
  k.prism('stone', C.stoneDark, cutRect(8, 7.2, 2.4), 0, 0.45, { bevel: 0.1 });
  k.outline(C.purple, cutRect(8.05, 7.25, 2.4), 0.24, 0.06);
  k.prism('stone', C.stone, cutRect(6.8, 6, 2), 0.45, 5);
  k.windows(2.5, 6, 4.6, 6, 1.2, 4.4, 2, 2, WARM_WINDOWS, { rnd, lit: 1, frame: C.metalDark });
  k.windows(-4.6, 6, -2.5, 6, 1.2, 4.4, 2, 2, WARM_WINDOWS, { rnd, lit: 1, frame: C.metalDark });
  k.windows(6.8, 3.8, 6.8, -3.8, 1.2, 4.4, 5, 2, WARM_WINDOWS, { rnd, lit: 0.8, frame: C.metalDark });
  k.windows(-6.8, -3.8, -6.8, 3.8, 1.2, 4.4, 5, 2, WARM_WINDOWS, { rnd, lit: 0.8, frame: C.metalDark });
  parapet(k, 6.8, 6, 2, 5, C.purple);
  k.prism('stone', C.stoneDark, cutRect(5.4, 4.8, 1.6), 5.4, 7.6);
  parapet(k, 5.4, 4.8, 1.6, 7.6, C.purple);
  // tapered shaft
  const y0 = 8;
  const y1 = 19;
  k.prism('stone', C.slate, cutRect(4.2, 3.8, 1), y0, y1, { top: 0.8 });
  const at = (y: number) => 1 - 0.2 * ((y - y0) / (y1 - y0));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    k.strip(C.stoneLight, [sx * 3.75 * at(y0), y0, sz * 3.35 * at(y0)], [sx * 3.75 * at(y1), y1 + 0.6, sz * 3.35 * at(y1)], 0.75, 'stone');
    k.strip(C.purple, [sx * 4.12 * at(y0), y0, sz * 3.72 * at(y0)], [sx * 4.12 * at(y1), y1 + 0.3, sz * 3.72 * at(y1)], 0.12);
  }
  for (let i = 0; i < 6; i++) {
    const y = 8.7 + i * 1.7;
    const w = 4.24 * at(y + 0.6);
    k.windows(w, 2.2, w, -2.2, y, y + 1.2, 3, 1, PURPLE_WINDOWS, { rnd, lit: 0.85 });
    k.windows(-w, -2.2, -w, 2.2, y, y + 1.2, 3, 1, PURPLE_WINDOWS, { rnd, lit: 0.85 });
    const d = 3.84 * at(y + 0.6);
    k.windows(2.4, -d, -2.4, -d, y, y + 1.2, 3, 1, PURPLE_WINDOWS, { rnd, lit: 0.6 });
  }
  k.at(0, 8.4, 3.75, 0, () => { k.box('metal', C.metalDark, 0, 0, 0, 5.4, 9.6, 0.5, { bevel: 0.1 }); for (const s of [-1, 1]) k.strip(C.pink, [s * 2.55, 0.2, 0.3], [s * 2.55, 9.4, 0.3], 0.13); });
  // observation deck
  k.prism('stone', C.stoneLight, cutRect(4.9, 4.5, 1.4), 19, 19.6, { bevel: 0.14, bottom: true });
  k.outline(C.purple, cutRect(4.95, 4.55, 1.4), 19.2, 0.1);
  k.prism('stone', C.stoneDark, cutRect(3.6, 3.3, 1), 19.6, 21.6);
  k.windows(-2.4, 3.3, 2.4, 3.3, 20, 21.2, 4, 1, WARM_WINDOWS, { rnd, lit: 1 });
  k.windows(3.6, 2.2, 3.6, -2.2, 20, 21.2, 4, 1, WARM_WINDOWS, { rnd, lit: 1 });
  k.windows(-3.6, -2.2, -3.6, 2.2, 20, 21.2, 4, 1, WARM_WINDOWS, { rnd, lit: 1 });
  parapet(k, 3.6, 3.3, 1, 21.6);
  k.prism('metal', C.metal, ngon(10, 1.3), 22, 22.8, { top: 0.7 });
  antenna(k, 3, 22, 2.2, 7.4);
  antenna(k, -3, 22, 2.4, 5);
  antenna(k, 3.1, 22, -2.2, 4.2);
  steps(k, 7, 4.4);
  portal(k, 6, 3, 3.5, C.pink, rgb('#ffb25c', 2.2));
  // contact terminals
  for (const s of [-1, 1]) {
    k.prism('metal', C.metalDark, cutRect(0.5, 0.32, 0.12).map(([a, b]) => [a + s * 4, b + 9]), 0, 1.15, { bevel: 0.05 });
    k.strip(C.pink, [s * 4 - 0.42, 0.18, 9.34], [s * 4 + 0.42, 0.18, 9.34], 0.06);
  }
  k.light(0, 13, 7, [1, 0.7, 0.36], 13, 1.3);
  return {
    screens: [
      { kind: { type: 'mail', text: 'CONTACT' }, color: '#ffb25c', size: [4.8, 5.2], pos: [0, 14.6, 4.06], power: 1.6, base: 0.14, res: [512, 555] },
      { kind: { type: 'data', seed: 61 }, color: '#ffe6c2', size: [4.8, 3], pos: [0, 10.3, 4.06], power: 1.2, res: [512, 320] },
      { kind: { type: 'data', seed: 62, lines: ['Email', 'LinkedIn'] }, color: '#ffb25c', size: [1.7, 1.2], pos: [-4, 2, 9], ry: 0.25, float: 0.05, double: true, power: 1.5, res: [256, 180] },
      { kind: { type: 'data', seed: 63, lines: ['GitHub', 'GitLab'] }, color: '#ffb25c', size: [1.7, 1.2], pos: [4, 2, 9], ry: -0.25, float: 0.05, double: true, power: 1.5, res: [256, 180] },
    ],
  };
}
