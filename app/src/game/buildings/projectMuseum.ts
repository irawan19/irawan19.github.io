import { featuredProjectIds, getProject, projects } from '../../data/projects';
import { cutRect, rgb, type Kit } from '../build/kit';
import { museumStations, seeded } from '../world/layout';
import { C, WARM_WINDOWS, portal, rooftop, steps, type BuildingSpec } from './shared';

/** Exhibition hall: long glazed front, folded roof, and one outdoor display station per featured project. */
export function projectMuseum(k: Kit): BuildingSpec {
  const rnd = seeded(404);
  const hw = 12;
  const hd = 5.6;
  k.prism('stone', C.stoneDark, cutRect(hw + 1, hd + 1, 1.6), 0, 0.45, { bevel: 0.1 });
  k.outline(C.cyan, cutRect(hw + 1.05, hd + 1.05, 1.6), 0.24, 0.06);
  k.prism('stone', C.stone, cutRect(hw, hd, 1.2), 0.45, 6.4);
  // glazed gallery either side of the entrance: warm interior with framed exhibits
  for (const s of [-1, 1]) {
    const [x0, x1] = s > 0 ? [2.9, 10.6] : [-10.6, -2.9];
    const hi = rgb('#ffb869', 1.35);
    const lo = rgb('#8a5a34', 0.5);
    k.quad('glow', [hi, hi, lo, lo], [x0, 0.7, hd + 0.05], [x1, 0.7, hd + 0.05], [x1, 5.7, hd + 0.05], [x0, 5.7, hd + 0.05]);
    for (let i = 0; i < 3; i++) {
      const cx = x0 + 1.35 + i * 2.5;
      k.quad('glow', rgb('#111111'), [cx - 0.85, 1.7, hd + 0.07], [cx + 0.85, 1.7, hd + 0.07], [cx + 0.85, 4, hd + 0.07], [cx - 0.85, 4, hd + 0.07]);
      const c = rgb(['#39d6ff', '#a86bff', '#ffb45e'][i], 1.5);
      for (let b = 0; b < 4; b++) { const h = 0.3 + rnd() * 1.4; k.quad('glow', c, [cx - 0.65 + b * 0.35, 1.9, hd + 0.08], [cx - 0.42 + b * 0.35, 1.9, hd + 0.08], [cx - 0.42 + b * 0.35, 1.9 + h, hd + 0.08], [cx - 0.65 + b * 0.35, 1.9 + h, hd + 0.08]); }
    }
    for (let i = 0; i <= 5; i++) k.box('metal', C.metalDark, x0 + ((x1 - x0) * i) / 5, 0.5, hd + 0.25, 0.2, 5.5, 0.4);
    k.box('metal', C.metalDark, (x0 + x1) / 2, 4.55, hd + 0.2, x1 - x0, 0.14, 0.24);
    k.quad('glass', rgb('#e2ded7', 0.5), [x0, 0.6, hd + 0.42], [x1, 0.6, hd + 0.42], [x1, 5.8, hd + 0.42], [x0, 5.8, hd + 0.42]);
    k.light((x0 + x1) / 2, 2.4, hd + 2, [1, 0.6, 0.28], 8, 1.3);
  }
  k.windows(hw, 4, hw, -4, 1.4, 5.2, 4, 2, WARM_WINDOWS, { rnd, lit: 0.9, frame: C.metalDark });
  k.windows(-hw, -4, -hw, 4, 1.4, 5.2, 4, 2, WARM_WINDOWS, { rnd, lit: 0.9, frame: C.metalDark });
  k.windows(10, -hd, -10, -hd, 3.2, 5.2, 10, 1, WARM_WINDOWS, { rnd, lit: 0.6, frame: C.metalDark });
  // folded roof slabs
  k.prism('stone', C.stoneLight, cutRect(hw + 1.1, hd + 1.3, 1.6), 6.4, 7.1, { bevel: 0.16, bottom: true });
  k.outline(C.cyan, cutRect(hw + 1.14, hd + 1.34, 1.6), 6.62, 0.1);
  k.at(-5.4, 7.1, -0.4, 0, () => { k.prism('stone', C.stoneDark, cutRect(5.6, 4.4, 1), 0, 2.1, { top: 0.82, topOffset: [0.4, -0.4] }); k.windows(-4.4, 4.28, 4.4, 4.28, 0.35, 1.5, 9, 1, WARM_WINDOWS, { rnd, lit: 0.95, out: -0.02 }); });
  k.at(5.8, 7.1, -0.6, 0, () => { k.prism('stone', C.slate, cutRect(4.8, 4, 1), 0, 3, { top: 0.78, topOffset: [-0.3, -0.5] }); });
  k.strip(C.cyan, [-9.4, 9.25, 2.7], [-0.8, 9.25, 2.7], 0.1);
  k.strip(C.purple, [2.1, 10.15, 2.05], [8.9, 10.15, 2.05], 0.1);
  for (const s of [-1, 1]) { k.box('stone', C.stoneLight, s * (hw + 0.2), 0.45, hd + 0.3, 1.1, 6.6, 1.5); k.strip(C.cyan, [s * (hw + 0.2), 0.8, hd + 1.08], [s * (hw + 0.2), 6.6, hd + 1.08], 0.12); }
  rooftop(k, [[9.4, -4, 1.6, 0.8, 1.4]], 7.1);
  steps(k, 6.4, 4.8);
  portal(k, hd, 3.6, 3.8, C.cyan, C.warm);
  // forecourt stations
  museumStations.forEach(([x, z]) => {
    k.at(x, 0, z, 0, () => {
      k.cyl('stone', C.stoneDark, 0, 0, 0, 0.95, 0.24, 12);
      k.cyl('metal', C.metal, 0, 0.24, 0, 0.62, 0.5, 12, { top: 0.72 });
      k.cyl('glow', C.cyan, 0, 0.74, 0, 0.34, 0.05, 12, { bevel: 0 });
    });
  });
  return {
    screens: [
      ...featuredProjectIds.map((id, i) => {
        const p = getProject(id)!;
        const [x, z] = museumStations[i];
        return {
          kind: { type: 'project' as const, title: p.title.replace(/\s+[-(].*$/, ''), kind: p.kind, client: p.client, stack: p.stack, seed: i + 3 },
          color: i % 2 ? '#b98aff' : '#54dcff',
          size: [2.7, 2.7] as [number, number],
          pos: [x, 2.65, z] as [number, number, number],
          float: 0.1,
          billboard: true,
          double: true,
          power: 1.7,
          base: 0.1,
          projectId: id,
        };
      }),
      { kind: { type: 'title', number: '', text: `${projects.length} projects`, sub: 'Enterprise / Government / Web / Mobile' }, color: '#ffc27a', size: [7.6, 1.6], pos: [-5.0, 8.2, 4.7], power: 1.5, base: 0.05, res: [768, 160] },
    ],
  };
}
