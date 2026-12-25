import { WORLD_SIZE, isWalkable, roadDistance, type Vec2 } from './layout';

/** Grid A* used by "walk there" navigation. The grid is built once, on first use. */
const CELL = 1;
const N = Math.ceil(WORLD_SIZE / CELL);
const HALF = WORLD_SIZE / 2;
let cost: Float32Array | null = null;

const toCell = (v: number) => Math.max(0, Math.min(N - 1, Math.floor((v + HALF) / CELL)));
const toPos = (c: number) => (c + 0.5) * CELL - HALF;

function grid(): Float32Array {
  if (cost) return cost;
  cost = new Float32Array(N * N);
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const x = toPos(i);
      const z = toPos(j);
      // prefer paving, avoid obstacles entirely
      cost[j * N + i] = isWalkable(x, z, 0.75) ? (roadDistance(x, z) < 0 ? 1 : 2.4) : 0;
    }
  }
  return cost;
}

function nearestOpen(g: Float32Array, i: number, j: number): number {
  for (let r = 0; r < 10; r++) {
    let best = -1;
    let bd = Infinity;
    for (let dj = -r; dj <= r; dj++) {
      for (let di = -r; di <= r; di++) {
        const a = i + di;
        const b = j + dj;
        if (a < 0 || b < 0 || a >= N || b >= N || !g[b * N + a]) continue;
        const d = di * di + dj * dj;
        if (d < bd) { bd = d; best = b * N + a; }
      }
    }
    if (best >= 0) return best;
  }
  return -1;
}

export function lineOfSight(a: Vec2, b: Vec2, r = 0.6): boolean {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const n = Math.ceil(d / 0.4);
  for (let i = 1; i < n; i++) if (!isWalkable(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n, r)) return false;
  return true;
}

export function findPath(from: Vec2, to: Vec2): Vec2[] {
  const g = grid();
  const start = nearestOpen(g, toCell(from[0]), toCell(from[1]));
  const goal = nearestOpen(g, toCell(to[0]), toCell(to[1]));
  if (start < 0 || goal < 0) return [];
  const gi = goal % N;
  const gj = (goal / N) | 0;
  const dist = new Float32Array(N * N).fill(Infinity);
  const prev = new Int32Array(N * N).fill(-1);
  const heap: [number, number][] = [[0, start]];
  dist[start] = 0;
  const push = (e: [number, number]) => {
    let i = heap.push(e) - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heap[p][0] <= heap[i][0]) break;
      [heap[p], heap[i]] = [heap[i], heap[p]];
      i = p;
    }
  };
  const pop = () => {
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      for (let i = 0; ; ) {
        const l = 2 * i + 1;
        let m = i;
        if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
        if (l + 1 < heap.length && heap[l + 1][0] < heap[m][0]) m = l + 1;
        if (m === i) break;
        [heap[m], heap[i]] = [heap[i], heap[m]];
        i = m;
      }
    }
    return top;
  };
  while (heap.length) {
    const [f, cur] = pop();
    if (cur === goal) break;
    const ci = cur % N;
    const cj = (cur / N) | 0;
    if (f > dist[cur] + Math.hypot(ci - gi, cj - gj) + 1e-3) continue;
    for (let dj = -1; dj <= 1; dj++) {
      for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const a = ci + di;
        const b = cj + dj;
        if (a < 0 || b < 0 || a >= N || b >= N) continue;
        const k = b * N + a;
        if (!g[k] || (di && dj && (!g[cj * N + a] || !g[b * N + ci]))) continue;
        const nd = dist[cur] + g[k] * (di && dj ? Math.SQRT2 : 1);
        if (nd < dist[k]) {
          dist[k] = nd;
          prev[k] = cur;
          push([nd + Math.hypot(a - gi, b - gj), k]);
        }
      }
    }
  }
  if (dist[goal] === Infinity) return [];
  const cells: Vec2[] = [];
  for (let c = goal; c >= 0; c = prev[c]) cells.unshift([toPos(c % N), toPos((c / N) | 0)]);
  cells.push(to);
  // string pulling: drop points that can be skipped, but look only a short way ahead to stay on roads
  const out: Vec2[] = [];
  let i = 0;
  while (i < cells.length - 1) {
    let j = Math.min(cells.length - 1, i + 9);
    while (j > i + 1 && !lineOfSight(cells[i], cells[j])) j--;
    out.push(cells[j]);
    i = j;
  }
  return out;
}
