import { rgb, type Kit, type RGB, cutRect } from '../build/kit';
import type { HoloKind } from '../build/textures';

export interface Screen {
  kind: HoloKind;
  color: string;
  size: [number, number];
  pos: [number, number, number];
  ry?: number;
  rx?: number;
  power?: number;
  base?: number;
  /** Slow vertical bobbing, in units. */
  float?: number;
  /** Always turn towards the camera. */
  billboard?: boolean;
  /** Visible from both sides. */
  double?: boolean;
  /** Clicking the screen opens this project. */
  projectId?: string;
  res?: [number, number];
}
export interface BuildingSpec { screens: Screen[] }

export const C = {
  stone: rgb('#555451'),
  stoneDark: rgb('#343231'),
  stoneLight: rgb('#6f6d6a'),
  slate: rgb('#272625'),
  dark: rgb('#181716'),
  metal: rgb('#474543'),
  metalDark: rgb('#21201f'),
  cyan: rgb('#ffe6c2', 2.6),
  blue: rgb('#ffe6c2', 2.6),
  purple: rgb('#ffb25c', 2.8),
  pink: rgb('#ffb25c', 2.4),
  warm: rgb('#ffae55', 2.2),
  red: rgb('#ff4a3a', 4),
};
export const WARM_WINDOWS: RGB[] = [rgb('#ffb45c', 1.7), rgb('#ffa03e', 1.5), rgb('#ffcf8a', 1.7)];
export const COOL_WINDOWS: RGB[] = [rgb('#ffe6c2', 1.5), rgb('#ffe6c2', 1.4), rgb('#ffe6c2', 1.5)];
export const PURPLE_WINDOWS: RGB[] = [rgb('#ffb25c', 1.7), rgb('#ffb25c', 1.6), rgb('#ffe6c2', 1.4)];

/** Broad steps leading up to the door, sitting on the paving. */
export function steps(k: Kit, z: number, w: number, n = 3, rise = 0.16, run = 0.5) {
  for (let i = 0; i < n; i++) k.box('stone', C.stoneLight, 0, 0, z + (n - i) * run * 0.5, w + (n - i) * 0.5, rise * (i + 1), (n - i) * run, { bevel: 0.03 });
}

/** Door recess with a bright interior. The sliding leaves are added separately because they move. */
export function portal(k: Kit, z: number, w: number, h: number, color: RGB, inner: RGB, y = 0.45) {
  k.quad('glow', [inner, inner, [inner[0] * 0.35, inner[1] * 0.35, inner[2] * 0.4], [inner[0] * 0.35, inner[1] * 0.35, inner[2] * 0.4]], [-w / 2, y, z + 0.03], [w / 2, y, z + 0.03], [w / 2, y + h, z + 0.03], [-w / 2, y + h, z + 0.03]);
  for (const s of [-1, 1]) {
    k.box('metal', C.metal, s * (w / 2 + 0.35), y - 0.45, z + 0.45, 0.7, h + 0.75, 1.1);
    k.strip(color, [s * (w / 2 + 0.03), y, z + 1.0], [s * (w / 2 + 0.03), y + h, z + 1.0], 0.1);
    k.strip(color, [s * (w / 2 + 0.72), 0.2, z + 0.9], [s * (w / 2 + 0.72), y + h + 0.2, z + 0.9], 0.06);
  }
  k.box('metal', C.metal, 0, y + h, z + 0.55, w + 1.9, 0.75, 1.5);
  k.strip(color, [-w / 2, y + h - 0.02, z + 1.0], [w / 2, y + h - 0.02, z + 1.0], 0.1);
  k.light(0, y + h * 0.7, z + 2, [color[0] / 2.6, color[1] / 2.6, color[2] / 2.6], 7, 1.1);
}

/** Roof parapet with a lit edge. */
export function parapet(k: Kit, hw: number, hd: number, cut: number, y: number, color?: RGB, tint = C.stoneLight) {
  k.prism('stone', tint, cutRect(hw + 0.28, hd + 0.28, cut), y, y + 0.42, { bevel: 0.1, bottom: true });
  if (color) k.outline(color, cutRect(hw + 0.31, hd + 0.31, cut), y + 0.14, 0.08);
}

/** Roof clutter: vents, tanks and cable boxes. */
export function rooftop(k: Kit, items: [number, number, number, number, number][], y: number) {
  for (const [x, z, w, h, d] of items) {
    k.box('metal', C.metalDark, x, y, z, w, h, d);
    k.box('metal', C.metal, x, y + h, z, w * 0.7, 0.12, d * 0.7);
    for (let i = 0; i < 3; i++) k.strip(C.dark, [x - w * 0.36, y + h * (0.3 + i * 0.2), z + d / 2 + 0.02], [x + w * 0.36, y + h * (0.3 + i * 0.2), z + d / 2 + 0.02], 0.06, 'metal');
  }
}

export function antenna(k: Kit, x: number, y: number, z: number, h: number, tip: RGB = C.red) {
  k.cyl('metal', C.metal, x, y, z, 0.16, h * 0.45, 6);
  k.cyl('metal', C.metal, x, y + h * 0.45, z, 0.08, h * 0.55, 5);
  k.box('glow', tip, x, y + h, z, 0.2, 0.2, 0.2, { bevel: 0 });
}
