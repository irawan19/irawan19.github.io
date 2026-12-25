import { useEffect, useMemo, useRef, useState } from 'react';
import { getDestination } from '../../data/destinations';
import { OVERLOOK, PLAZA_RADIUS, WORLD_SIZE, buildings, coast, roads, trees } from '../../game/world/layout';
import { useT } from '../../i18n/strings';
import { live, useGame } from '../../stores/useGame';
import { Icon } from '../icons';

const S = 300;
const HALF = WORLD_SIZE / 2;
const K = S / WORLD_SIZE;
const px = (v: number) => (v + HALF) * K;

/** The static part of the map, painted once from the same layout data as the 3D city. */
function drawBase(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = S * 2;
  const g = c.getContext('2d')!;
  g.scale(2, 2);
  const island = (inset: number) => {
    g.beginPath();
    for (let i = 0; i <= 160; i++) {
      const a = (i / 160) * Math.PI * 2;
      let r = 80;
      while (r > 0 && coast(3 + Math.cos(a) * r, 1 + Math.sin(a) * r) < inset) r -= 0.5;
      g.lineTo(px(3 + Math.cos(a) * r), px(1 + Math.sin(a) * r));
    }
    g.closePath();
  };
  const disc = (x: number, z: number, r: number, fill: string) => { g.fillStyle = fill; g.beginPath(); g.arc(px(x), px(z), r * K, 0, 7); g.fill(); };
  g.shadowColor = '#39c9ff';
  g.shadowBlur = 14;
  island(0);
  g.fillStyle = '#272625';
  g.fill();
  g.shadowBlur = 0;
  g.strokeStyle = '#ffe6c299';
  g.lineWidth = 1.2;
  g.stroke();
  island(2.5);
  g.fillStyle = '#302f2d';
  g.fill();
  for (const t of trees) disc(t.x, t.z, 1.15 * t.s, '#464543');
  g.lineCap = g.lineJoin = 'round';
  g.strokeStyle = '#9c9994';
  for (const r of roads) { g.lineWidth = r.half * 2 * K; g.beginPath(); r.points.forEach((p) => g.lineTo(px(p[0]), px(p[1]))); g.stroke(); }
  disc(0, 0, PLAZA_RADIUS, '#9c9994');
  disc(OVERLOOK.x, OVERLOOK.z, OVERLOOK.radius, '#9c9994');
  disc(0, 0, 3.6, '#39d4ff');
  for (const b of buildings) {
    g.save();
    g.translate(px(b.x), px(b.z));
    g.rotate(-b.ry);
    g.fillStyle = '#1b1b1a';
    g.strokeStyle = getDestination(b.id).color;
    g.lineWidth = 1.4;
    for (const s of b.solids) { g.beginPath(); g.rect((s.x - s.hw) * K, (s.z - s.hd) * K, s.hw * 2 * K, s.hd * 2 * K); g.fill(); g.stroke(); }
    g.restore();
  }
  return c;
}

export function Minimap() {
  const t = useT();
  const ref = useRef<HTMLCanvasElement>(null);
  const [zoom, setZoom] = useState(1);
  const base = useMemo(drawBase, []);
  const view = useRef({ x: 0, z: 0 });
  const half = HALF / zoom;

  useEffect(() => {
    const c = ref.current!;
    const g = c.getContext('2d')!;
    let raf = 0;
    let last = 0;
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      if (now - last < 50) return;
      last = now;
      const lim = HALF - half;
      view.current.x = Math.max(-lim, Math.min(lim, live.x));
      view.current.z = Math.max(-lim, Math.min(lim, live.z));
      const k = c.width / (half * 2);
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, c.width, c.height);
      g.setTransform(k, 0, 0, k, (half - view.current.x) * k, (half - view.current.z) * k);
      g.drawImage(base, -HALF, -HALF, WORLD_SIZE, WORLD_SIZE);
      if (live.route.length) {
        g.strokeStyle = '#fff';
        g.lineWidth = 1.3;
        g.setLineDash([2.4, 2.2]);
        g.beginPath();
        g.moveTo(live.x, live.z);
        live.route.forEach((p) => g.lineTo(p[0], p[1]));
        g.stroke();
        g.setLineDash([]);
      }
      g.translate(live.x, live.z);
      // view cone, then the visitor's arrow
      g.save();
      g.rotate(-live.camYaw);
      const cone = g.createRadialGradient(0, 0, 0, 0, 0, 22);
      cone.addColorStop(0, '#ffe6c299');
      cone.addColorStop(1, '#ffe6c200');
      g.fillStyle = cone;
      g.beginPath();
      g.moveTo(0, 0);
      g.arc(0, 0, 22, -Math.PI / 2 - 0.5, -Math.PI / 2 + 0.5);
      g.fill();
      g.restore();
      g.rotate(Math.PI - live.heading);
      const s = 3.6 / Math.sqrt(zoom);
      g.fillStyle = '#fff';
      g.strokeStyle = '#121212';
      g.lineWidth = 0.7;
      g.beginPath();
      g.moveTo(0, -s * 1.3);
      g.lineTo(s, s);
      g.lineTo(0, s * 0.45);
      g.lineTo(-s, s);
      g.closePath();
      g.fill();
      g.stroke();
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [base, half, zoom]);

  const click = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = view.current.x + ((e.clientX - r.left) / r.width - 0.5) * half * 2;
    const z = view.current.z + ((e.clientY - r.top) / r.height - 0.5) * half * 2;
    if (coast(x, z) > 3) useGame.getState().walkToPoint(x, z);
  };
  return (
    <div className="minimap glass">
      <canvas ref={ref} width={400} height={400} onClick={click} role="img" aria-label={t.mapHint} title={t.mapHint} />
      {zoom === 1 && buildings.map((b) => {
        const d = getDestination(b.id);
        return (
          <button key={b.id} type="button" className="pin" title={`${d.name}: ${t.walk}`} aria-label={`${d.name}: ${t.walk}`} onClick={() => useGame.getState().walkTo(b.id, false)}
            style={{ left: `${(px(b.x) / S) * 100}%`, top: `${(px(b.z) / S) * 100}%`, '--accent': d.color } as React.CSSProperties}>{Number(d.number)}</button>
        );
      })}
      <div className="map-zoom">
        <button type="button" aria-label={t.zoomIn} title={t.zoomIn} onClick={() => setZoom(Math.min(4, zoom * 2))} disabled={zoom >= 4}><Icon name="plus" size={15} /></button>
        <button type="button" aria-label={t.zoomOut} title={t.zoomOut} onClick={() => setZoom(Math.max(1, zoom / 2))} disabled={zoom <= 1}><Icon name="minus" size={15} /></button>
      </div>
    </div>
  );
}
