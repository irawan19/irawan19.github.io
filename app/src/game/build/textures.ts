import * as THREE from 'three';
import { WORLD_SIZE, coast, groundHeight, groundLights, lamps, padDistance, roadDistance, seeded, trees } from '../world/layout';

export function canvas(w: number, h = w) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { c, g: c.getContext('2d')! };
}

const tile = (c: HTMLCanvasElement, srgb = true) => {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

/** Draw something so that it wraps around the tile edges. */
const wrap = (s: number, x: number, y: number, r: number, f: (x: number, y: number) => void) => {
  for (const ox of [-s, 0, s]) for (const oy of [-s, 0, s]) if (x + ox > -r && x + ox < s + r && y + oy > -r && y + oy < s + r) f(x + ox, y + oy);
};

export function grassTile() {
  const s = 512;
  const { c, g } = canvas(s);
  const rnd = seeded(3);
  g.fillStyle = '#35542f';
  g.fillRect(0, 0, s, s);
  for (let i = 0; i < 260; i++) {
    const r = 18 + rnd() * 50;
    const col = ['#2b4a2c', '#41653a', '#30503a', '#4b6e38'][Math.floor(rnd() * 4)];
    wrap(s, rnd() * s, rnd() * s, r, (x, y) => {
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, col + '55');
      gr.addColorStop(1, col + '00');
      g.fillStyle = gr;
      g.fillRect(x - r, y - r, 2 * r, 2 * r);
    });
  }
  for (let i = 0; i < 9000; i++) {
    const a = -Math.PI / 2 + (rnd() - 0.5) * 1.7;
    const l = 4 + rnd() * 9;
    const v = rnd();
    g.strokeStyle = v < 0.45 ? '#24402699' : v < 0.85 ? '#56804499' : '#7fa35a88';
    g.lineWidth = 0.8 + rnd();
    const ox = Math.cos(a) * l;
    const oy = Math.sin(a) * l;
    wrap(s, rnd() * s, rnd() * s, 14, (x, y) => { g.beginPath(); g.moveTo(x, y); g.lineTo(x + ox, y + oy); g.stroke(); });
  }
  return tile(c);
}

/** Irregular stone slabs. */
export function pavingTile() {
  const s = 1024;
  const n = 7;
  const { c, g } = canvas(s);
  const rnd = seeded(12);
  g.fillStyle = '#292827';
  g.fillRect(0, 0, s, s);
  const cell = s / n;
  const used = new Set<number>();
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      if (used.has(j * n + i)) continue;
      const w = i < n - 1 && !used.has(j * n + i + 1) && rnd() < 0.4 ? 2 : 1;
      const h = w === 1 && j < n - 1 && rnd() < 0.3 ? 2 : 1;
      for (let a = 0; a < w; a++) for (let b = 0; b < h; b++) used.add((j + b) * n + i + a);
      const x = i * cell + 4;
      const y = j * cell + 4;
      const W = w * cell - 8;
      const H = h * cell - 8;
      const l = 36 + rnd() * 12;
      const hue = 222 + rnd() * 30;
      g.fillStyle = `hsl(${hue} 2% ${l * 0.86}%)`;
      g.beginPath();
      g.roundRect(x, y, W, H, 9);
      g.fill();
      g.save();
      g.clip();
      for (let k = 0; k < 60 * w * h; k++) {
        const r = 2 + rnd() * 16;
        g.fillStyle = rnd() < 0.5 ? '#0000000b' : '#ffffff0b';
        g.beginPath();
        g.arc(x + rnd() * W, y + rnd() * H, r, 0, 7);
        g.fill();
      }
      g.lineWidth = 5;
      g.strokeStyle = '#ffffff16';
      g.beginPath();
      g.moveTo(x, y + H);
      g.lineTo(x, y);
      g.lineTo(x + W, y);
      g.stroke();
      g.strokeStyle = '#00000038';
      g.beginPath();
      g.moveTo(x + W, y);
      g.lineTo(x + W, y + H);
      g.lineTo(x, y + H);
      g.stroke();
      if (rnd() < 0.25) {
        g.strokeStyle = '#0000003a';
        g.lineWidth = 1.5;
        g.beginPath();
        let cx = x + rnd() * W;
        let cy = y;
        g.moveTo(cx, cy);
        while (cy < y + H) { cx += (rnd() - 0.5) * 26; cy += 10 + rnd() * 16; g.lineTo(cx, cy); }
        g.stroke();
      }
      g.restore();
    }
  }
  return tile(c);
}

const S = 768;
/**
 * Two world-sized maps for the ground shader.
 * splat: R road distance, G building pad distance, B occlusion. light: colour of every nearby lamp.
 */
export function groundMaps() {
  const splat = new Uint8Array(S * S * 4);
  const light = new Float32Array(S * S * 3);
  const px = WORLD_SIZE / S;
  const enc = (d: number) => Math.max(0, Math.min(255, 128 + d * 32));
  for (let j = 0; j < S; j++) {
    const z = (j + 0.5) * px - WORLD_SIZE / 2;
    for (let i = 0; i < S; i++) {
      const x = (i + 0.5) * px - WORLD_SIZE / 2;
      const k = (j * S + i) * 4;
      splat[k + 2] = 255;
      if (coast(x, z) < -2) { splat[k] = splat[k + 1] = 255; continue; }
      const p = padDistance(x, z);
      splat[k] = enc(roadDistance(x, z));
      splat[k + 1] = enc(p);
      splat[k + 2] = 255 * Math.min(1, 0.45 + Math.max(0, p + 2.6) * 0.2);
    }
  }
  const around = (cx: number, cz: number, r: number, f: (k: number, d: number, x: number, z: number) => void) => {
    const i0 = Math.max(0, Math.floor((cx - r + WORLD_SIZE / 2) / px));
    const i1 = Math.min(S - 1, Math.ceil((cx + r + WORLD_SIZE / 2) / px));
    const j0 = Math.max(0, Math.floor((cz - r + WORLD_SIZE / 2) / px));
    const j1 = Math.min(S - 1, Math.ceil((cz + r + WORLD_SIZE / 2) / px));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = (i + 0.5) * px - WORLD_SIZE / 2;
      const z = (j + 0.5) * px - WORLD_SIZE / 2;
      const d = Math.hypot(x - cx, z - cz);
      if (d < r) f(j * S + i, d, x, z);
    }
  };
  for (const t of trees) around(t.x, t.z, 2.3 * t.s, (k, d) => { splat[k * 4 + 2] *= 0.45 + 0.55 * (d / (2.3 * t.s)) ** 1.3; });
  for (const l of lamps) around(l.x, l.z, 0.5, (k, d) => { splat[k * 4 + 2] *= 0.6 + 0.8 * d; });
  for (const l of groundLights) {
    around(l.x, l.z, l.radius, (k, d, x, z) => {
      const h = l.y - groundHeight(x, z);
      const D2 = d * d + h * h;
      const f = Math.max(0, 1 - D2 / (l.radius * l.radius));
      const v = ((l.power * f * f * Math.max(0.25, h / Math.sqrt(D2 + 0.01))) * 1.5);
      light[k * 3] += l.color[0] * v;
      light[k * 3 + 1] += l.color[1] * v;
      light[k * 3 + 2] += l.color[2] * v;
    });
  }
  const l8 = new Uint8Array(S * S * 4);
  for (let i = 0; i < S * S; i++) for (let c = 0; c < 3; c++) l8[i * 4 + c] = Math.min(255, Math.sqrt(light[i * 3 + c] / 3) * 255);
  const mk = (d: Uint8Array) => {
    const t = new THREE.DataTexture(d as Uint8Array<ArrayBuffer>, S, S);
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.needsUpdate = true;
    return t;
  };
  return { splat: mk(splat), light: mk(l8) };
}

const DISPLAY = '"Barlow Condensed", "Arial Narrow", sans-serif';

export type HoloKind =
  | { type: 'title'; number: string; text: string; sub: string }
  | { type: 'years'; text: string }
  | { type: 'tag'; text: string }
  | { type: 'project'; title: string; kind: string; client: string; stack: string[]; seed: number }
  | { type: 'portrait'; image: HTMLImageElement | null }
  | { type: 'data'; seed: number; lines?: string[] }
  | { type: 'cap' }
  | { type: 'mail'; text: string }
  | { type: 'certificate'; title: string; issuer: string };

/** Hologram artwork: light on black, because the holo material is additive. */
export function holoTexture(k: HoloKind, w = 512, h = 512) {
  const { c, g } = canvas(w, h);
  g.fillStyle = '#000';
  g.fillRect(0, 0, w, h);
  const text = (s: string, x: number, y: number, size: number, o: { weight?: number; align?: CanvasTextAlign; color?: string; max?: number; space?: number } = {}) => {
    g.font = `${o.weight ?? 600} ${size}px ${DISPLAY}`;
    g.textAlign = o.align ?? 'left';
    g.fillStyle = o.color ?? '#fff';
    g.letterSpacing = `${o.space ?? 0}px`;
    g.fillText(s, x, y, o.max);
  };
  const frame = (inset: number, cut: number) => {
    g.strokeStyle = '#ffffffcc';
    g.lineWidth = Math.max(3, w / 130);
    g.beginPath();
    g.moveTo(inset + cut, inset);
    g.lineTo(w - inset, inset);
    g.lineTo(w - inset, h - inset - cut);
    g.lineTo(w - inset - cut, h - inset);
    g.lineTo(inset, h - inset);
    g.lineTo(inset, inset + cut);
    g.closePath();
    g.stroke();
  };
  const grid = (a = 0.1) => {
    g.strokeStyle = `rgba(255,255,255,${a})`;
    g.lineWidth = 1;
    for (let x = 0; x < w; x += w / 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    for (let y = 0; y < h; y += w / 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  };
  if (k.type === 'title') {
    g.fillStyle = '#ffffff14';
    g.fillRect(0, 0, w, h);
    frame(6, 18);
    text(k.text.toUpperCase(), w / 2, h * 0.6, h * 0.5, { weight: 700, align: 'center', space: 4, max: w * 0.88 });
    text(k.sub.toUpperCase(), w / 2, h * 0.84, h * 0.17, { weight: 500, align: 'center', space: 5, max: w * 0.85, color: '#ffffffb0' });
  } else if (k.type === 'years') {
    text(k.text, w / 2, h * 0.76, h * 0.8, { weight: 700, align: 'center' });
  } else if (k.type === 'tag') {
    g.fillStyle = '#ffffff1c';
    g.fillRect(8, 8, w - 16, h - 16);
    frame(8, 14);
    text(k.text, w / 2, h * 0.68, h * 0.52, { weight: 700, align: 'center', max: w * 0.84 });
  } else if (k.type === 'project') {
    g.fillStyle = '#ffffff12';
    g.fillRect(0, 0, w, h);
    grid(0.06);
    frame(10, 26);
    const rnd = seeded(k.seed);
    const m = w * 0.09;
    g.fillStyle = '#ffffff';
    g.fillRect(m, h * 0.1, w * 0.1, 6);
    text(k.client.toUpperCase(), m, h * 0.19, h * 0.05, { weight: 600, color: '#ffffffa8', space: 2, max: w * 0.8 });
    g.font = `700 ${h * 0.115}px ${DISPLAY}`;
    const lines: string[] = [''];
    for (const word of k.title.split(' ')) {
      const t = `${lines[lines.length - 1]} ${word}`.trim();
      if (g.measureText(t).width > w * 0.82 && lines[lines.length - 1]) lines.push(word);
      else lines[lines.length - 1] = t;
    }
    lines.slice(0, 2).forEach((l, i) => text(l + (i === 1 && lines.length > 2 ? '...' : ''), m, h * (0.32 + i * 0.12), h * 0.115, { weight: 700, max: w * 0.82 }));
    text(k.kind, m, h * 0.54, h * 0.055, { weight: 500, color: '#ffffffb8', max: w * 0.82 });
    g.fillStyle = '#ffffff55';
    for (let i = 0; i < 18; i++) { const bh = h * (0.03 + rnd() * 0.15); g.fillRect(m + i * (w * 0.82) / 18, h * 0.78 - bh, w * 0.03, bh); }
    text(k.stack.slice(0, 4).join('  /  '), m, h * 0.88, h * 0.052, { weight: 600, color: '#ffffffd8', max: w * 0.76 });
  } else if (k.type === 'portrait') {
    g.fillStyle = '#ffffff10';
    g.fillRect(0, 0, w, h);
    if (k.image) {
      // cover the canvas, turn the photo into a luminance hologram and fade it out towards the edges
      const s = Math.max(w / k.image.width, h / k.image.height);
      g.filter = 'grayscale(1) contrast(1.35) brightness(1.15)';
      g.drawImage(k.image, (w - k.image.width * s) / 2, (h - k.image.height * s) * 0.2, k.image.width * s, k.image.height * s);
      g.filter = 'none';
      const v = g.createRadialGradient(w / 2, h * 0.47, w * 0.28, w / 2, h * 0.47, w * 0.72);
      v.addColorStop(0, '#0000');
      v.addColorStop(1, '#000d');
      g.fillStyle = v;
      g.fillRect(0, 0, w, h);
    }
    grid(0.1);
    frame(8, 30);
  } else if (k.type === 'data') {
    const rnd = seeded(k.seed);
    g.fillStyle = '#ffffff0e';
    g.fillRect(0, 0, w, h);
    grid(0.07);
    if (k.lines) {
      k.lines.forEach((l, i) => text(l, w * 0.08, h * (0.12 + (i * 0.84) / k.lines!.length), Math.min(w * 0.13, (h * 0.6) / k.lines!.length), { weight: 600, max: w * 0.84, color: i % 3 === 0 ? '#fff' : '#ffffffa0' }));
    } else {
      for (let y = h * 0.05; y < h * 0.95; y += h * 0.035) {
        let x = w * 0.06;
        while (x < w * 0.9) {
          const l = w * (0.03 + rnd() * 0.16);
          g.fillStyle = `rgba(255,255,255,${0.12 + rnd() * 0.75})`;
          if (rnd() < 0.7) g.fillRect(x, y, Math.min(l, w * 0.94 - x), h * 0.012);
          x += l + w * 0.03;
        }
      }
    }
    frame(6, 16);
  } else if (k.type === 'cap') {
    g.lineWidth = 10;
    g.strokeStyle = '#fff';
    g.fillStyle = '#ffffff48';
    g.lineJoin = 'round';
    const P = (pts: number[][]) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x * w, y * h) : g.moveTo(x * w, y * h))); };
    P([[0.5, 0.2], [0.93, 0.4], [0.5, 0.6], [0.07, 0.4]]); g.closePath(); g.fill(); g.stroke();
    P([[0.26, 0.5], [0.26, 0.68]]); g.bezierCurveTo(0.36 * w, 0.82 * h, 0.64 * w, 0.82 * h, 0.74 * w, 0.68 * h); g.lineTo(0.74 * w, 0.5 * h); g.stroke();
    P([[0.5, 0.4], [0.86, 0.46], [0.86, 0.7]]); g.stroke();
    g.beginPath(); g.arc(0.86 * w, 0.73 * h, 14, 0, 7); g.fillStyle = '#fff'; g.fill();
  } else if (k.type === 'mail') {
    g.fillStyle = '#ffffff10';
    g.fillRect(0, 0, w, h);
    grid(0.07);
    frame(8, 26);
    g.lineWidth = w / 48;
    g.strokeStyle = '#fff';
    const [x, y, W, H] = [w * 0.2, h * 0.2, w * 0.6, w * 0.4];
    g.strokeRect(x, y, W, H);
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + W / 2, y + H * 0.58); g.lineTo(x + W, y); g.stroke();
    text(k.text, w / 2, h * 0.82, w * 0.13, { weight: 700, align: 'center', max: w * 0.84, space: 3 });
  } else if (k.type === 'certificate') {
    g.fillStyle = '#ffffff18';
    g.fillRect(0, 0, w, h);
    frame(10, 0);
    frame(24, 0);
    g.beginPath(); g.arc(w / 2, h * 0.3, w * 0.09, 0, 7); g.lineWidth = 7; g.stroke();
    text(k.title, w / 2, h * 0.6, w * 0.08, { weight: 700, align: 'center', max: w * 0.82 });
    text(k.issuer, w / 2, h * 0.74, w * 0.065, { weight: 500, align: 'center', max: w * 0.8, color: '#ffffffb8' });
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

