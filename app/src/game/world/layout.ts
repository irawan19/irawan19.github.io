import type { DestinationId } from '../../data/destinations';

/**
 * Single source of truth for where things are. Rendering, collision, path finding and the
 * minimap all read from here. +x is east, +z is south, y is up. Units are roughly metres.
 */
export type Vec2 = readonly [number, number];

export const WORLD_SIZE = 150;
export const WATER_LEVEL = -3.4;
export const PLAZA_RADIUS = 12;
export const FOUNTAIN_RADIUS = 4.4;
export const SPAWN = { x: 0, z: 49.5, heading: Math.PI };
export const OVERLOOK = { x: 0, z: 52, radius: 8.2, height: 4.8 };

export interface BuildingPlacement {
  id: DestinationId;
  x: number;
  z: number;
  /** Rotation around y. The entrance faces local +z. */
  ry: number;
  /** Local z of the front door. */
  doorZ: number;
  height: number;
  /** Footprint boxes in local space: centre x, centre z, half width, half depth, height. */
  solids: { x: number; z: number; hw: number; hd: number; h: number }[];
  /** Paved area in front of and around the building. */
  pad: number;
}

export const buildings: BuildingPlacement[] = [
  { id: 'profile', x: -35, z: -21, ry: 0.72, doorZ: 7.6, height: 20, pad: 11.5, solids: [{ x: 0, z: 0, hw: 8, hd: 7, h: 18 }] },
  { id: 'career', x: 0, z: -38, ry: 0, doorZ: 8.2, height: 50, pad: 12, solids: [{ x: 0, z: 0, hw: 9, hd: 7.6, h: 46 }] },
  { id: 'skills', x: 35, z: -22, ry: -0.72, doorZ: 9.6, height: 18, pad: 12.5, solids: [{ x: 0, z: 0, hw: 9, hd: 9, h: 14 }, { x: -11, z: -0.5, hw: 2.6, hd: 3.4, h: 6 }, { x: 11, z: -0.5, hw: 2.6, hd: 3.4, h: 6 }] },
  { id: 'projects', x: -33, z: 19, ry: 0.92, doorZ: 6.6, height: 11, pad: 13, solids: [{ x: 0, z: 0, hw: 12.4, hd: 6, h: 10 }] },
  { id: 'education', x: 32, z: 22, ry: -0.92, doorZ: 7.4, height: 15, pad: 12, solids: [{ x: 0, z: 0, hw: 10.6, hd: 6, h: 13 }] },
  { id: 'contact', x: 52, z: 0, ry: -1.2, doorZ: 7.2, height: 30, pad: 10.5, solids: [{ x: 0, z: 0, hw: 7, hd: 6.4, h: 22 }] },
];

export const getBuilding = (id: DestinationId) => buildings.find((b) => b.id === id)!;

/** Local building coordinates to world coordinates. */
export function toWorld(b: { x: number; z: number; ry: number }, lx: number, lz: number): [number, number] {
  const c = Math.cos(b.ry);
  const s = Math.sin(b.ry);
  return [b.x + lx * c + lz * s, b.z - lx * s + lz * c];
}

export function toLocal(b: { x: number; z: number; ry: number }, x: number, z: number): [number, number] {
  const c = Math.cos(b.ry);
  const s = Math.sin(b.ry);
  const dx = x - b.x;
  const dz = z - b.z;
  return [dx * c - dz * s, dx * s + dz * c];
}

/** Where the visitor stands to use a building. */
export const interactionPoint = (id: DestinationId): [number, number] => {
  const b = getBuilding(id);
  return toWorld(b, 0, b.doorZ + 2.4);
};
export const INTERACTION_RADIUS = 4.6;

const door = (id: DestinationId, out = 1): Vec2 => {
  const b = getBuilding(id);
  return toWorld(b, 0, b.doorZ + out);
};

export interface Road {
  points: Vec2[];
  half: number;
}

export const roads: Road[] = [
  { half: 3.1, points: [[0, 50], [0, 11]] },
  { half: 2.6, points: [[0, -11], door('career')] },
  { half: 2.4, points: [[-9, -7], [-20, -10.5], door('profile')] },
  { half: 2.4, points: [[9, -7], [20, -10.5], door('skills')] },
  { half: 2.4, points: [[11.5, 0], [28, 3.5], door('contact')] },
  { half: 2.4, points: [[0, 27], [-12, 29], door('projects')] },
  { half: 2.4, points: [[0, 27], [12, 29], door('education')] },
  { half: 1.9, points: [[-10, 6], [-17, 14], [-19, 27]] },
  { half: 1.9, points: [[10, 6], [17, 15], [19, 28]] },
  { half: 1.7, points: [[-3, -28], [-17, -28], [-27, -17]] },
  { half: 1.7, points: [[3, -28], [17, -28], [26, -17]] },
  { half: 1.7, points: [[-27, -12], [-29, 0], [-19, 12]] },
  { half: 1.7, points: [[30, -11], [36, -4], [37, 4]] },
  { half: 1.7, points: [[24, 31], [38, 33], [47, 22], [43, 8]] },
];

/** Museum forecourt stations, in museum-local coordinates. */
export const museumStations: Vec2[] = [[-9.6, 9.2], [-5.6, 10.8], [5.6, 10.8], [9.6, 9.2], [13.4, 5.2]];

export function distToSegment(px: number, pz: number, a: Vec2, b: Vec2): number {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(px - a[0] - dx * t, pz - a[1] - dz * t);
}

/** Signed distance to the nearest road or plaza edge. Negative means on the paving. */
export function roadDistance(x: number, z: number): number {
  let d = Math.hypot(x, z) - PLAZA_RADIUS;
  d = Math.min(d, Math.hypot(x - OVERLOOK.x, z - OVERLOOK.z) - OVERLOOK.radius);
  for (const r of roads) {
    for (let i = 0; i < r.points.length - 1; i++) d = Math.min(d, distToSegment(x, z, r.points[i], r.points[i + 1]) - r.half);
  }
  return d;
}

/** Signed distance to the nearest building pad (rounded box around the footprint). */
export function padDistance(x: number, z: number): number {
  let d = Infinity;
  for (const b of buildings) {
    const [lx, lz] = toLocal(b, x, z);
    for (const s of b.solids) {
      const front = lz > s.z ? 1.6 : 0;
      const qx = Math.abs(lx - s.x) - s.hw - 0.6;
      const qz = Math.abs(lz - s.z) - s.hd - 0.6 - front;
      d = Math.min(d, Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - 1);
    }
    if (b.id === 'projects') d = Math.min(d, Math.max(Math.abs(lx) - 13, Math.abs(lz - 8) - 5));
  }
  return d;
}

const ISLAND = { x: 3, z: 1, rx: 67, rz: 63 };
/** Approximate distance inland from the shoreline. Mirrored in the water shader. */
export function coast(x: number, z: number): number {
  const dx = (x - ISLAND.x) / ISLAND.rx;
  const dz = (z - ISLAND.z) / ISLAND.rz;
  const a = Math.atan2(dz, dx);
  const r = 1 + 0.05 * Math.sin(3 * a + 1.1) + 0.03 * Math.sin(5 * a + 2) + 0.018 * Math.sin(11 * a);
  return (r - Math.hypot(dx, dz)) * 64;
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function groundHeight(x: number, z: number): number {
  const c = coast(x, z);
  const hill = OVERLOOK.height * smooth(27, 8.6, Math.hypot(x - OVERLOOK.x, z - OVERLOOK.z));
  let h = hill;
  const off = Math.min(roadDistance(x, z), padDistance(x, z));
  if (off > 0) {
    const roll = Math.sin(x * 0.21 + 1.3) * Math.cos(z * 0.18) + 0.5 * Math.sin(x * 0.47 - z * 0.39);
    h += smooth(0.4, 7, off) * (0.32 + 0.34 * roll);
  }
  if (c < 3.2) h = h + (-8.5 - h) * smooth(3.2, -2.2, c);
  return h;
}

export interface CircleCollider { x: number; z: number; r: number }

/** Deterministic random numbers, so that every visitor sees the same city. */
export function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Prop { x: number; z: number; y: number; ry: number; s: number }

function placeLamps(): Prop[] {
  const out: Prop[] = [];
  const add = (x: number, z: number, ry: number) => {
    if (roadDistance(x, z) < 0.25 || coast(x, z) < 5) return;
    if (buildings.some((b) => b.solids.some((s) => { const [lx, lz] = toLocal(b, x, z); return Math.abs(lx - s.x) < s.hw + 1 && Math.abs(lz - s.z) < s.hd + 1; }))) return;
    if (out.some((l) => Math.hypot(l.x - x, l.z - z) < 6.2)) return;
    out.push({ x, z, y: groundHeight(x, z), ry, s: 1 });
  };
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.26;
    add(Math.cos(a) * (PLAZA_RADIUS + 0.7), Math.sin(a) * (PLAZA_RADIUS + 0.7), -a + Math.PI);
  }
  for (const r of roads) {
    for (let i = 0; i < r.points.length - 1; i++) {
      const [a, b] = [r.points[i], r.points[i + 1]];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const nx = -(b[1] - a[1]) / len;
      const nz = (b[0] - a[0]) / len;
      const n = Math.max(1, Math.round(len / 8));
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n;
        const side = k % 2 ? 1 : -1;
        const x = a[0] + (b[0] - a[0]) * t + nx * (r.half + 0.65) * side;
        const z = a[1] + (b[1] - a[1]) * t + nz * (r.half + 0.65) * side;
        add(x, z, Math.atan2(-nx * side, -nz * side));
      }
    }
  }
  return out;
}
export const lamps = placeLamps();

function placeBenches(): Prop[] {
  const out: Prop[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const x = Math.cos(a) * 9.6;
    const z = Math.sin(a) * 9.6;
    out.push({ x, z, y: 0, ry: Math.atan2(-x, -z), s: 1 });
  }
  for (const [x, z, ry] of [[-4.2, 37, Math.PI / 2], [4.2, 33, -Math.PI / 2], [-14, -25.3, Math.PI], [14, -25.3, Math.PI], [38.7, -1.6, -Math.PI / 2], [-26.6, 1, Math.PI / 2]] as const) {
    out.push({ x, z, y: groundHeight(x, z), ry, s: 1 });
  }
  return out;
}
export const benches = placeBenches();

function placeTrees(): Prop[] {
  const rnd = seeded(41);
  const out: Prop[] = [];
  for (let i = 0; i < 9000 && out.length < 185; i++) {
    const x = (rnd() - 0.5) * 140 + 3;
    const z = (rnd() - 0.5) * 132;
    const s = 0.75 + rnd() * 0.75;
    if (coast(x, z) < 6 || roadDistance(x, z) < 1.5 + s * 0.9 || padDistance(x, z) < 1.2 + s) continue;
    // keep the view from the overlook and the building entrances clear
    if (z > 24 && Math.abs(x) < 4 + (z - 24) * 0.38) continue;
    if (buildings.some((b) => { const [lx, lz] = toLocal(b, x, z); const d = lz - b.doorZ; return d > 0 && d < 24 && Math.abs(lx) < (b.id === 'projects' ? 14 : 7) - d * 0.12; })) continue;
    if (lamps.some((l) => Math.hypot(l.x - x, l.z - z) < 2.2) || benches.some((l) => Math.hypot(l.x - x, l.z - z) < 2.4)) continue;
    if (out.some((t) => Math.hypot(t.x - x, t.z - z) < 2.5 * Math.max(s, t.s))) continue;
    out.push({ x, z, y: groundHeight(x, z), ry: rnd() * 6.28, s });
  }
  return out;
}
export const trees = placeTrees();

/** Railing posts around the overlook, open towards the avenue. */
export const railing: Prop[] = Array.from({ length: 15 }, (_, i) => {
  const a = -Math.PI / 2 + 0.52 + (i / 14) * (Math.PI * 2 - 1.04);
  const x = OVERLOOK.x + Math.cos(a) * (OVERLOOK.radius - 0.5);
  const z = OVERLOOK.z + Math.sin(a) * (OVERLOOK.radius - 0.5);
  return { x, z, y: OVERLOOK.height, ry: -a, s: 1 };
});

export const circleColliders: CircleCollider[] = [
  { x: 0, z: 0, r: FOUNTAIN_RADIUS },
  ...trees.map((t) => ({ x: t.x, z: t.z, r: 0.34 * t.s + 0.1 })),
  ...lamps.map((l) => ({ x: l.x, z: l.z, r: 0.22 })),
  ...benches.map((b) => ({ x: b.x, z: b.z, r: 0.75 })),
  ...museumStations.map((s) => { const [x, z] = toWorld(getBuilding('projects'), s[0], s[1]); return { x, z, r: 0.85 }; }),
  ...railing.slice(0, -1).flatMap((p, i) => {
    const n = railing[i + 1];
    return [0, 1, 2, 3].map((k) => ({ x: p.x + ((n.x - p.x) * k) / 4, z: p.z + ((n.z - p.z) * k) / 4, r: 0.45 }));
  }),
];

export const PLAYER_RADIUS = 0.42;
/** Closest the visitor may get to the cliff edge. */
export const SHORE_MARGIN = 4.4;

/** Push a point out of every obstacle and keep it on the island. */
export function resolveCollision(x: number, z: number, r = PLAYER_RADIUS): [number, number] {
  for (let pass = 0; pass < 3; pass++) {
    for (const b of buildings) {
      if (Math.hypot(x - b.x, z - b.z) > 20) continue;
      const [lx0, lz0] = toLocal(b, x, z);
      let lx = lx0;
      let lz = lz0;
      for (const s of b.solids) {
        const ex = s.hw + r - Math.abs(lx - s.x);
        const ez = s.hd + r - Math.abs(lz - s.z);
        if (ex <= 0 || ez <= 0) continue;
        if (ex < ez) lx += Math.sign(lx - s.x || 1) * ex;
        else lz += Math.sign(lz - s.z || 1) * ez;
      }
      if (lx !== lx0 || lz !== lz0) [x, z] = toWorld(b, lx, lz);
    }
    for (const c of circleColliders) {
      const dx = x - c.x;
      const dz = z - c.z;
      const min = c.r + r;
      const d2 = dx * dx + dz * dz;
      if (d2 >= min * min) continue;
      const d = Math.sqrt(d2) || 1e-4;
      x = c.x + (dx / d) * min;
      z = c.z + (dz / d) * min;
    }
    const c = coast(x, z);
    if (c < SHORE_MARGIN) {
      const e = 0.2;
      const gx = coast(x + e, z) - coast(x - e, z);
      const gz = coast(x, z + e) - coast(x, z - e);
      const g = Math.hypot(gx, gz) || 1;
      x += (gx / g) * (SHORE_MARGIN - c + 0.01);
      z += (gz / g) * (SHORE_MARGIN - c + 0.01);
    }
  }
  return [x, z];
}

export function isWalkable(x: number, z: number, r = PLAYER_RADIUS): boolean {
  if (coast(x, z) < SHORE_MARGIN) return false;
  for (const b of buildings) {
    const [lx, lz] = toLocal(b, x, z);
    if (b.solids.some((s) => Math.abs(lx - s.x) < s.hw + r && Math.abs(lz - s.z) < s.hd + r)) return false;
  }
  return !circleColliders.some((c) => (x - c.x) ** 2 + (z - c.z) ** 2 < (c.r + r) ** 2);
}

/** Lights painted into the ground and baked into nearby geometry. Colours are linear RGB. */
export interface BakedLight { x: number; y: number; z: number; color: [number, number, number]; radius: number; power: number }
const WARM: [number, number, number] = [1, 0.56, 0.24];
export const groundLights: BakedLight[] = [
  ...lamps.map((l) => ({ x: l.x + Math.sin(l.ry) * 0.7, y: l.y + 3.4, z: l.z + Math.cos(l.ry) * 0.7, color: WARM, radius: 7.5, power: 1.15 })),
  { x: 0, y: 1.6, z: 0, color: [0.12, 0.62, 1], radius: 15, power: 1.7 },
  ...buildings.map((b) => { const [x, z] = toWorld(b, 0, b.doorZ + 1.5); return { x, y: 3, z, color: (b.id === 'skills' ? [0.62, 0.3, 1] : b.id === 'contact' ? [0.65, 0.3, 1] : b.id === 'projects' || b.id === 'education' ? WARM : [0.2, 0.62, 1]) as [number, number, number], radius: 11, power: 1.5 }; }),
  ...museumStations.map((s) => { const [x, z] = toWorld(getBuilding('projects'), s[0], s[1]); return { x, y: 1.6, z, color: [0.18, 0.7, 1] as [number, number, number], radius: 4.4, power: 1 }; }),
  ...railing.filter((_, i) => i % 2 === 0).map((p) => ({ x: p.x, y: p.y + 0.9, z: p.z, color: [0.15, 0.66, 1] as [number, number, number], radius: 3.6, power: 0.8 })),
];
