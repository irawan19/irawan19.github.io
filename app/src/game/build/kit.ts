import * as THREE from 'three';
import { groundLights, type BakedLight } from '../world/layout';

/**
 * Small geometry kit. Buildings and props are described with prisms, boxes, panes and light strips;
 * everything that shares a material is merged into one mesh, so a whole building costs about four draw calls.
 */
export type MatKey = 'stone' | 'metal' | 'glow' | 'glass';
export type RGB = [number, number, number];
type P2 = [number, number];

interface Bucket { pos: number[]; nor: number[]; col: number[]; idx: number[] }

const tmp = new THREE.Vector3();
const c0 = new THREE.Color();

/** Hex colour to linear RGB, with an optional intensity (above 1 feeds the bloom pass). */
export const rgb = (hex: string, k = 1): RGB => {
  c0.set(hex);
  return [c0.r * k, c0.g * k, c0.b * k];
};
export const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

export const ngon = (n: number, r: number, rot = 0, sx = 1, sz = 1): P2[] =>
  Array.from({ length: n }, (_, i) => { const a = rot - (i / n) * Math.PI * 2; return [Math.cos(a) * r * sx, Math.sin(a) * r * sz]; });

/** Rectangle with cut corners, counter-clockwise when seen from above. */
export const cutRect = (hw: number, hd: number, c = 0): P2[] =>
  c <= 0
    ? [[-hw, hd], [hw, hd], [hw, -hd], [-hw, -hd]]
    : [[-hw + c, hd], [hw - c, hd], [hw, hd - c], [hw, -hd + c], [hw - c, -hd], [-hw + c, -hd], [-hw, -hd + c], [-hw, hd - c]];

export interface PrismOptions { bevel?: number; top?: number; topOffset?: P2; seg?: number; cap?: boolean; topColor?: RGB; bottom?: boolean }

export class Kit {
  private buckets = new Map<MatKey, Bucket>();
  private m = new THREE.Matrix4();
  private nm = new THREE.Matrix3();
  lights: BakedLight[] = [];

  private bucket(k: MatKey) {
    let b = this.buckets.get(k);
    if (!b) this.buckets.set(k, (b = { pos: [], nor: [], col: [], idx: [] }));
    return b;
  }

  /** Run `fn` with a local transform applied to everything it adds. */
  at(x: number, y: number, z: number, ry: number, fn: () => void, scale = 1) {
    const prev = this.m.clone();
    this.m.multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(scale, scale, scale)));
    this.nm.getNormalMatrix(this.m);
    fn();
    this.m.copy(prev);
    this.nm.getNormalMatrix(this.m);
  }

  private v(b: Bucket, x: number, y: number, z: number, nx: number, ny: number, nz: number, c: RGB) {
    tmp.set(x, y, z).applyMatrix4(this.m);
    b.pos.push(tmp.x, tmp.y, tmp.z);
    tmp.set(nx, ny, nz).applyMatrix3(this.nm).normalize();
    b.nor.push(tmp.x, tmp.y, tmp.z);
    b.col.push(c[0], c[1], c[2]);
    return b.pos.length / 3 - 1;
  }

  /** Flat quad a-b-c-d (counter-clockwise from outside), split into cells so baked light has vertices to land on. */
  quad(mat: MatKey, c: RGB | RGB[], a: number[], b: number[], cc: number[], d: number[], seg = 0) {
    const k = this.bucket(mat);
    const col = Array.isArray(c[0]) ? (c as RGB[]) : ([c, c, c, c] as RGB[]);
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const nu = seg ? Math.max(1, Math.ceil(Math.hypot(...(u as [number, number, number])) / seg)) : 1;
    const nv = seg ? Math.max(1, Math.ceil(Math.hypot(...(v as [number, number, number])) / seg)) : 1;
    const base = k.pos.length / 3;
    for (let j = 0; j <= nv; j++) {
      for (let i = 0; i <= nu; i++) {
        const s = i / nu;
        const t = j / nv;
        const w = [(1 - s) * (1 - t), s * (1 - t), s * t, (1 - s) * t];
        const p = [0, 1, 2].map((q) => a[q] * w[0] + b[q] * w[1] + cc[q] * w[2] + d[q] * w[3]);
        const cl = [0, 1, 2].map((q) => col[0][q] * w[0] + col[1][q] * w[1] + col[2][q] * w[2] + col[3][q] * w[3]) as RGB;
        this.v(k, p[0], p[1], p[2], n[0], n[1], n[2], cl);
      }
    }
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        const q = base + j * (nu + 1) + i;
        k.idx.push(q, q + 1, q + nu + 2, q, q + nu + 2, q + nu + 1);
      }
    }
  }

  /** Convex outline extruded from y0 to y1 with an optional bevelled top edge and taper. */
  prism(mat: MatKey, c: RGB, poly: P2[], y0: number, y1: number, o: PrismOptions = {}) {
    const { bevel = 0.12, top = 1, topOffset = [0, 0], seg = 2.2, cap = true, topColor, bottom = false } = o;
    const n = poly.length;
    const up = poly.map(([x, z]) => [x * top + topOffset[0], z * top + topOffset[1]] as P2);
    const cx = up.reduce((s, p) => s + p[0], 0) / n;
    const cz = up.reduce((s, p) => s + p[1], 0) / n;
    const inset = up.map(([x, z]) => { const l = Math.hypot(x - cx, z - cz) || 1; const k = Math.max(0, 1 - (bevel * 1.25) / l); return [cx + (x - cx) * k, cz + (z - cz) * k] as P2; });
    const lo: RGB = [c[0] * 0.72, c[1] * 0.72, c[2] * 0.76];
    const s = mat === 'glow' ? 0 : seg;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const a = poly[i];
      const b = poly[j];
      const base = mat === 'stone' ? lo : c;
      this.quad(mat, [base, base, c, c], [a[0], y0, a[1]], [b[0], y0, b[1]], [up[j][0], y1 - bevel, up[j][1]], [up[i][0], y1 - bevel, up[i][1]], s);
      if (bevel > 0) {
        const e: RGB = mat === 'glow' ? c : [c[0] * 1.45, c[1] * 1.45, c[2] * 1.45];
        this.quad(mat, e, [up[i][0], y1 - bevel, up[i][1]], [up[j][0], y1 - bevel, up[j][1]], [inset[j][0], y1, inset[j][1]], [inset[i][0], y1, inset[i][1]], s);
      }
    }
    const k = this.bucket(mat);
    if (cap) {
      const t = topColor ?? c;
      const ce = this.v(k, cx, y1, cz, 0, 1, 0, t);
      const ring = inset.map((p) => this.v(k, p[0], y1, p[1], 0, 1, 0, t));
      for (let i = 0; i < n; i++) k.idx.push(ce, ring[i], ring[(i + 1) % n]);
    }
    if (bottom) {
      const ring = poly.map((p) => this.v(k, p[0], y0, p[1], 0, -1, 0, lo));
      for (let i = 1; i < n - 1; i++) k.idx.push(ring[0], ring[i + 1], ring[i]);
    }
  }

  /** Box by centre (x, z) and base height. */
  box(mat: MatKey, c: RGB, x: number, y: number, z: number, w: number, h: number, d: number, o: PrismOptions = {}) {
    const bevel = o.bevel ?? Math.min(0.08, h * 0.25, w * 0.2, d * 0.2);
    this.prism(mat, c, cutRect(w / 2, d / 2).map(([a, b]) => [a + x, b + z] as P2), y, y + h, { ...o, bevel });
  }

  cyl(mat: MatKey, c: RGB, x: number, y: number, z: number, r: number, h: number, n = 12, o: PrismOptions = {}) {
    this.prism(mat, c, ngon(n, r).map(([a, b]) => [a + x, b + z] as P2), y, y + h, { bevel: Math.min(0.05, r * 0.2, h * 0.2), ...o, topOffset: o.top !== undefined ? [x * (1 - o.top), z * (1 - o.top)] : [0, 0] });
  }

  /** Glowing tube between two points. */
  strip(c: RGB, a: number[], b: number[], w = 0.09, mat: MatKey = 'glow') {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const len = d.length();
    d.normalize();
    const u = new THREE.Vector3(0, 1, 0);
    if (Math.abs(d.y) > 0.95) u.set(1, 0, 0);
    const s = new THREE.Vector3().crossVectors(d, u).normalize().multiplyScalar(w / 2);
    u.crossVectors(s, d).normalize().multiplyScalar(w / 2);
    const p = (e: number, i: number, j: number) => [a[0] + d.x * len * e + s.x * i + u.x * j, a[1] + d.y * len * e + s.y * i + u.y * j, a[2] + d.z * len * e + s.z * i + u.z * j];
    const ring: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let i = 0; i < 4; i++) {
      const [q, r] = [ring[i], ring[(i + 1) % 4]];
      this.quad(mat, c, p(0, r[0], r[1]), p(0, q[0], q[1]), p(1, q[0], q[1]), p(1, r[0], r[1]), mat === 'glow' ? 0 : 2);
    }
  }

  /** Closed glowing outline at height y. */
  outline(c: RGB, poly: P2[], y: number, w = 0.09) {
    poly.forEach((p, i) => { const q = poly[(i + 1) % poly.length]; this.strip(c, [p[0], y, p[1]], [q[0], y, q[1]], w); });
  }

  /**
   * Grid of lit panes on a wall. The wall runs from (x0,z0) to (x1,z1); outside is to the right of that direction
   * when seen from above with z pointing down.
   */
  windows(x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, cols: number, rows: number, palette: RGB[], o: { gap?: number; lit?: number; off?: RGB; out?: number; frame?: RGB; rnd: () => number }) {
    const { gap = 0.22, lit = 0.8, off = rgb('#0d1424', 1), out = 0.05, frame, rnd } = o;
    const len = Math.hypot(x1 - x0, z1 - z0);
    const ux = (x1 - x0) / len;
    const uz = (z1 - z0) / len;
    const nx = -uz;
    const nz = ux;
    const cw = len / cols;
    const ch = (y1 - y0) / rows;
    for (let r = 0; r < rows; r++) {
      for (let i = 0; i < cols; i++) {
        const on = rnd() < lit;
        const base = on ? palette[Math.floor(rnd() * palette.length)] : off;
        const k = on ? 0.6 + rnd() * 0.65 : 1;
        const hi: RGB = [base[0] * k, base[1] * k, base[2] * k];
        const lo: RGB = [hi[0] * 0.45, hi[1] * 0.42, hi[2] * 0.45];
        const a = i * cw + gap / 2;
        const b = (i + 1) * cw - gap / 2;
        const ya = y0 + r * ch + gap / 2;
        const yb = y0 + (r + 1) * ch - gap / 2;
        const P = (t: number, y: number) => [x0 + ux * t + nx * out, y, z0 + uz * t + nz * out];
        this.quad('glow', [hi, hi, lo, lo], P(a, ya), P(b, ya), P(b, yb), P(a, yb));
      }
    }
    if (frame) {
      const F = (t: number, y: number) => [x0 + ux * t + nx * (out + 0.05), y, z0 + uz * t + nz * (out + 0.05)];
      for (let i = 0; i <= cols; i++) this.strip(frame, F(i * cw, y0), F(i * cw, y1), gap * 0.75, 'metal');
      for (let r = 0; r <= rows; r++) this.strip(frame, F(0, y0 + r * ch), F(len, y0 + r * ch), gap * 0.75, 'metal');
    }
  }

  light(x: number, y: number, z: number, color: RGB, radius: number, power = 1) {
    tmp.set(x, y, z).applyMatrix4(this.m);
    this.lights.push({ x: tmp.x, y: tmp.y, z: tmp.z, color, radius, power });
  }

  /** Merge into one geometry per material and bake nearby lights into the `aLight` attribute. */
  build(): Partial<Record<MatKey, THREE.BufferGeometry>> {
    const out: Partial<Record<MatKey, THREE.BufferGeometry>> = {};
    for (const [key, b] of this.buckets) {
      const g = new THREE.BufferGeometry();
      const pos = new Float32Array(b.pos);
      const nor = new Float32Array(b.nor);
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(b.col), 3));
      g.setIndex(b.pos.length / 3 > 65535 ? new THREE.BufferAttribute(new Uint32Array(b.idx), 1) : new THREE.BufferAttribute(new Uint16Array(b.idx), 1));
      if (key === 'stone' || key === 'metal') g.setAttribute('aLight', new THREE.BufferAttribute(bakeLight(pos, nor, [...groundLights, ...this.lights]), 3));
      g.computeBoundingSphere();
      out[key] = g;
    }
    this.buckets.clear();
    return out;
  }
}

export function bakeLight(pos: Float32Array, nor: Float32Array, lights: BakedLight[]): Float32Array {
  const out = new Float32Array(pos.length);
  for (const l of lights) {
    const r2 = l.radius * l.radius;
    for (let i = 0; i < pos.length; i += 3) {
      const dx = l.x - pos[i];
      const dy = l.y - pos[i + 1];
      const dz = l.z - pos[i + 2];
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > r2) continue;
      const d = Math.sqrt(d2) + 1e-4;
      const nl = (dx * nor[i] + dy * nor[i + 1] + dz * nor[i + 2]) / d;
      const f = 1 - d2 / r2;
      const k = Math.max(0, nl * 0.8 + 0.2) * f * f * l.power * 1.6;
      out[i] += l.color[0] * k;
      out[i + 1] += l.color[1] * k;
      out[i + 2] += l.color[2] * k;
    }
  }
  return out;
}
