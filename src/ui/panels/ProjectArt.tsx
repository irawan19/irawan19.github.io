import type { Project, ProjectCategory } from '../../data/types';

const HUE: Record<ProjectCategory, number> = {
  Enterprise: 212, Government: 172, 'Web Application': 196, 'Mobile Application': 268, Dashboard: 238, 'API and Backend': 286, 'Cloud and Infrastructure': 205, Other: 32,
};
const hash = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const rng = (seed: number) => () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };

export type Slide = 'cover' | 'features' | 'stack';
export const SLIDES: Slide[] = ['cover', 'features', 'stack'];

/** Break a label into at most `n` lines of about `w` characters. */
const lines = (s: string, w: number, n: number) => {
  const out: string[] = [''];
  for (const word of s.split(' ')) {
    const next = `${out[out.length - 1]} ${word}`.trim();
    if (next.length > w && out[out.length - 1]) out.push(word);
    else out[out.length - 1] = next;
  }
  if (out.length > n) { out.length = n; out[n - 1] += '...'; }
  return out;
};

function Motif({ category, r, c }: { category: ProjectCategory; r: () => number; c: string }) {
  const s = { fill: 'none', stroke: c, strokeWidth: 2 } as const;
  switch (category) {
    case 'Mobile Application':
      return (
        <g {...s}>
          {[0, 1].map((i) => (
            <g key={i} transform={`translate(${412 + i * 84} ${40 + i * 26}) rotate(${i ? 7 : -5})`}>
              <rect width="86" height="164" rx="14" fill="#0a1230" />
              <path d="M31 10h24" />
              {[0, 1, 2, 3].map((k) => <rect key={k} x="12" y={24 + k * 33} width={36 + r() * 26} height="22" rx="5" fill={c} fillOpacity={0.12 + r() * 0.3} stroke="none" />)}
            </g>
          ))}
        </g>
      );
    case 'Government':
      return (
        <g {...s} transform="translate(396 40)">
          <path d="M0 50 90 4l90 46z" fill={c} fillOpacity=".16" />
          <path d="M0 62h180M-8 162h196M4 150h172" />
          {[0, 1, 2, 3, 4].map((i) => <path key={i} d={`M${18 + i * 36} 66v80`} strokeWidth="10" strokeOpacity=".55" />)}
        </g>
      );
    case 'API and Backend':
    case 'Cloud and Infrastructure':
      return (
        <g {...s} transform="translate(406 34)">
          {[0, 1, 2, 3].map((i) => (
            <g key={i} transform={`translate(0 ${i * 44})`}>
              <rect width="170" height="34" rx="6" fill={c} fillOpacity={0.1 + i * 0.05} />
              <circle cx="18" cy="17" r="4" fill={c} />
              <path d={`M36 17h${50 + r() * 60}`} strokeOpacity=".6" />
            </g>
          ))}
        </g>
      );
    case 'Enterprise': {
      const p = Array.from({ length: 7 }, (_, i) => [492 + Math.cos(i * 1.047) * (i ? 76 : 0), 120 + Math.sin(i * 1.047) * (i ? 72 : 0)]);
      return (
        <g {...s}>
          {p.slice(1).map((q, i) => <path key={i} d={`M492 120 ${q[0]} ${q[1]} ${p[1 + ((i + 1) % 6)].join(' ')}`} strokeOpacity=".45" />)}
          {p.map((q, i) => <circle key={i} cx={q[0]} cy={q[1]} r={i ? 9 + r() * 7 : 22} fill="#0a1230" />)}
          <circle cx="492" cy="120" r="9" fill={c} />
        </g>
      );
    }
    case 'Other':
      return (
        <g {...s} transform="translate(424 40)">
          <rect x="20" y="20" width="110" height="110" rx="10" fill={c} fillOpacity=".12" />
          <rect x="50" y="50" width="50" height="50" rx="5" />
          {[0, 1, 2, 3].map((i) => <path key={i} d={`M${38 + i * 25} 20V0M${38 + i * 25} 130v20M20 ${38 + i * 25}H0M130 ${38 + i * 25}h20`} />)}
        </g>
      );
    default:
      return (
        <g {...s} transform="translate(384 38)">
          <rect width="206" height="156" rx="9" fill="#0a1230" fillOpacity=".7" />
          <path d="M0 26h206" />
          {[14, 26, 38].map((x) => <circle key={x} cx={x} cy="13" r="3" />)}
          <rect x="14" y="40" width="50" height="100" rx="4" fill={c} fillOpacity=".12" stroke="none" />
          {Array.from({ length: 7 }, (_, i) => { const h = 14 + r() * 46; return <rect key={i} x={78 + i * 16} y={104 - h} width="9" height={h} fill={c} fillOpacity=".55" stroke="none" />; })}
          <path d="M78 118h112M78 130h74" strokeOpacity=".5" />
        </g>
      );
  }
}

/** Artwork drawn from the project's own data. Used when no real screenshot exists. */
export function ProjectArt({ project: p, slide = 'cover' }: { project: Project; slide?: Slide }) {
  const main = p.categories.find((c) => c !== 'Enterprise' && c !== 'Web Application') ?? p.categories[0];
  const hue = HUE[main];
  const c = `hsl(${hue} 90% 68%)`;
  const uid = `${p.id}-${slide}`;
  const font = { fontFamily: '"Barlow Condensed", sans-serif' };
  const heading = <text x="40" y="58" fill="#fff" fontSize="30" fontWeight="700" style={font}>{lines(p.title, 44, 1)[0]}</text>;
  return (
    <svg className="art" viewBox="0 0 640 400" role="img" aria-label={`${p.title}: ${p.kind}`} preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id={`g-${uid}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={`hsl(${hue + 22} 60% 9%)`} /><stop offset="1" stopColor={`hsl(${hue} 62% 21%)`} /></linearGradient>
        <radialGradient id={`h-${uid}`} cx=".78" cy=".3" r=".6"><stop offset="0" stopColor={`hsl(${hue} 90% 55%)`} stopOpacity=".42" /><stop offset="1" stopColor={`hsl(${hue} 90% 50%)`} stopOpacity="0" /></radialGradient>
        <pattern id={`p-${uid}`} width="32" height="32" patternUnits="userSpaceOnUse"><path d="M32 0H0v32" fill="none" stroke="#fff" strokeOpacity=".045" /></pattern>
      </defs>
      {['g', 'p', 'h'].map((k) => <rect key={k} width="640" height="400" fill={`url(#${k}-${uid})`} />)}
      {slide === 'cover' && (
        <>
          <Motif category={main} r={rng(hash(p.id))} c={c} />
          <path d="M44 214h38" stroke={c} strokeWidth="5" />
          {lines(p.title, 27, 2).map((l, i, a) => <text key={i} x="44" y={(a.length > 1 ? 264 : 286) + i * 44} fill="#fff" fontSize="44" fontWeight="700" style={font}>{l}</text>)}
          <text x="44" y="350" fill={c} fontSize="25" fontWeight="500" style={font}>{lines(p.kind, 52, 1)[0]}</text>
        </>
      )}
      {slide === 'features' && (
        <>
          {heading}
          {p.features.slice(0, 8).map((f, i) => (
            <g key={f} transform={`translate(${40 + (i % 2) * 284} ${88 + Math.floor(i / 2) * 72})`}>
              <rect width="272" height="58" rx="6" fill="#050a1e" fillOpacity=".5" stroke={c} strokeOpacity=".45" />
              <rect width="4" height="58" fill={c} />
              {lines(f, 32, 2).map((l, k, a) => <text key={k} x="20" y={(a.length > 1 ? 25 : 36) + k * 22} fill="#eaf4ff" fontSize="20" fontWeight="500" style={font}>{l}</text>)}
            </g>
          ))}
        </>
      )}
      {slide === 'stack' && (
        <>
          {heading}
          <circle cx="320" cy="226" r="46" fill="#050a1e" stroke={c} strokeWidth="2.5" />
          <text x="320" y="233" textAnchor="middle" fill="#fff" fontSize="22" fontWeight="700" style={font}>{p.title.replace(/[^A-Za-z ]/g, '').split(' ').filter(Boolean).slice(0, 3).map((w) => w[0]).join('').toUpperCase()}</text>
          {p.stack.slice(0, 10).map((s, i, a) => {
            const t = (i / a.length) * Math.PI * 2 - Math.PI / 2 + (a.length === 2 ? Math.PI / 2 : 0);
            const x = 320 + Math.cos(t) * 212;
            const y = 226 + Math.sin(t) * 118;
            const label = lines(s, 16, 1)[0];
            const w = 30 + label.length * 9.5;
            return (
              <g key={s}>
                <path d={`M${320 + Math.cos(t) * 48} ${226 + Math.sin(t) * 48}L${x} ${y}`} stroke={c} strokeOpacity=".4" />
                <rect x={x - w / 2} y={y - 18} width={w} height="36" rx="6" fill="#081030" stroke={c} strokeOpacity=".7" />
                <text x={x} y={y + 7} textAnchor="middle" fill="#eaf4ff" fontSize="20" fontWeight="600" style={font}>{label}</text>
              </g>
            );
          })}
        </>
      )}
    </svg>
  );
}
