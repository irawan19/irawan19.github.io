import { describe, expect, it } from 'vitest';
import { destinations } from '../app/src/data/destinations';
import { SPAWN, buildings, coast, groundHeight, interactionPoint, isWalkable, resolveCollision, seeded, trees } from '../app/src/game/world/layout';
import { findPath, lineOfSight } from '../app/src/game/world/navigation';

describe('world layout', () => {
  it('has a building and a reachable entrance for all six destinations', () => {
    expect(buildings.map((b) => b.id).sort()).toEqual(destinations.map((d) => d.id).sort());
    for (const b of buildings) expect(isWalkable(...interactionPoint(b.id)), b.id).toBe(true);
    expect(isWalkable(SPAWN.x, SPAWN.z)).toBe(true);
  });
  it('finds a clear walking route between every pair of places', () => {
    const places: [number, number][] = [[SPAWN.x, SPAWN.z], ...buildings.map((b) => interactionPoint(b.id))];
    for (const a of places) for (const b of places) {
      if (a === b) continue;
      const path = findPath(a, b);
      expect(path.length).toBeGreaterThan(0);
      expect(path.at(-1)).toEqual(b);
      let at = a;
      for (const p of path) { expect(lineOfSight(at, p, 0.3)).toBe(true); at = p as [number, number]; }
    }
  });
  it('never lets a wandering visitor enter an obstacle or leave the island', () => {
    const rnd = seeded(9);
    let [x, z] = [SPAWN.x, SPAWN.z];
    let a = 0;
    let off = 0;
    let worst = 99;
    for (let i = 0; i < 60000; i++) {
      if (i % 25 === 0) a = rnd() * Math.PI * 2;
      [x, z] = resolveCollision(x + Math.cos(a) * 0.3, z + Math.sin(a) * 0.3);
      worst = Math.min(worst, coast(x, z));
      if (!isWalkable(x, z, 0.12)) off++;
    }
    expect(worst).toBeGreaterThan(4);
    expect(off).toBe(0);
  });
  it('keeps the ground continuous and trees off the water', () => {
    for (let x = -60; x < 60; x += 0.5) if (coast(x, 0) > 5 && coast(x + 0.5, 0) > 5) expect(Math.abs(groundHeight(x + 0.5, 0) - groundHeight(x, 0))).toBeLessThan(0.45);
    expect(trees.length).toBeGreaterThan(120);
    for (const t of trees) expect(coast(t.x, t.z)).toBeGreaterThan(5);
  });
});
