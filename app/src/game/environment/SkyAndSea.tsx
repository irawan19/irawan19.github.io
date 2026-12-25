import { useMemo } from 'react';
import * as THREE from 'three';
import { uTime } from '../build/materials';
import { Kit, cutRect, rgb } from '../build/kit';
import * as mats from '../build/materials';
import { WATER_LEVEL, buildings, seeded } from '../world/layout';

export const FOG = { color: '#1f1e1e', density: 0.0062 };

const skyGLSL = `
vec3 skyColor(vec3 d){
  float h = clamp(d.y, -0.2, 1.0);
  float west = 0.5 - 0.5 * d.z;
  vec3 low = mix(vec3(0.045, 0.043, 0.042), vec3(0.150, 0.118, 0.088), west * west);
  vec3 mid = mix(vec3(0.020, 0.020, 0.020), vec3(0.040, 0.036, 0.033), west);
  vec3 top = vec3(0.004, 0.004, 0.005);
  vec3 c = mix(low, mid, smoothstep(0.0, 0.17, h));
  return mix(c, top, smoothstep(0.10, 0.62, h));
}`;

export function Sky() {
  const material = useMemo(() => new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: { uTime },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 vP; uniform float uTime; ${skyGLSL}
float h(vec3 p){ p = fract(p * 0.3183099 + .1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
 return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
void main(){
  vec3 d = normalize(vP);
  vec3 c = skyColor(d);
  vec3 q = d * 210.0; vec3 id = floor(q); float r = h(id);
  float st = step(0.9965, r) * smoothstep(0.42, 0.05, length(fract(q) - 0.5)) * smoothstep(0.03, 0.3, d.y);
  c += st * mix(vec3(0.816, 0.8, 0.776), vec3(1.0,0.85,0.75), fract(r * 91.0)) * (0.7 + 0.3 * sin(uTime * 1.7 + r * 900.0)) * 1.5;
  vec3 cp = vec3(d.xz / (d.y + 0.16), uTime * 0.012) * vec3(1.1, 1.1, 1.0) + vec3(uTime * 0.008, 0.0, 0.0);
  float cl = n(cp) * 0.55 + n(cp * 2.3) * 0.3 + n(cp * 5.1) * 0.15;
  cl = smoothstep(0.50, 0.85, cl) * smoothstep(0.02, 0.16, d.y) * smoothstep(0.75, 0.25, d.y);
  c = mix(c, mix(vec3(0.108, 0.106, 0.103), vec3(0.44, 0.308, 0.158), smoothstep(0.35, 0.02, d.y) * (0.5 - 0.5 * d.z)), cl * 0.65);
  vec3 m = normalize(vec3(-0.52, 0.40, -0.62)); float md = dot(d, m);
  c += vec3(1.003, 0.984, 0.954) * smoothstep(0.99935, 0.99955, md) * (0.85 + 0.3 * n(d * 90.0)) * 1.5 + vec3(0.5, 0.45, 0.38) * pow(max(md, 0.0), 260.0) * 0.8 + vec3(0.065, 0.063, 0.062) * pow(max(md, 0.0), 24.0);
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  }), []);
  return <mesh material={material} frustumCulled={false} renderOrder={-10}><sphereGeometry args={[1, 40, 24]} /></mesh>;
}

const SEA_LIGHTS: Record<string, [number, number, number]> = { profile: [1, 0.9, 0.76], career: [1, 0.9, 0.76], skills: [1, 0.7, 0.36], projects: [1, 0.6, 0.3], education: [0.8, 0.75, 0.5], contact: [1, 0.7, 0.36] };

export function Sea({ detail }: { detail: boolean }) {
  const material = useMemo(() => new THREE.ShaderMaterial({
    uniforms: {
      uTime,
      fogColor: { value: new THREE.Color(FOG.color) },
      lp: { value: buildings.map((b) => new THREE.Vector3(b.x, b.height * 0.62, b.z)) },
      lc: { value: buildings.map((b) => new THREE.Vector3(...SEA_LIGHTS[b.id])) },
    },
    defines: detail ? { DETAIL: 1 } : {},
    vertexShader: 'varying vec3 vP; void main(){ vP = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }',
    fragmentShader: `varying vec3 vP; uniform float uTime; uniform vec3 fogColor; uniform vec3 lp[6]; uniform vec3 lc[6]; ${skyGLSL}
float hh(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(hh(i), hh(i+vec2(1,0)), f.x), mix(hh(i+vec2(0,1)), hh(i+vec2(1,1)), f.x), f.y); }
float wave(vec2 p){ float t = uTime;
  float w = vn(p * 0.22 + vec2(t * 0.16, t * 0.10)) * 0.9 + vn(p * 0.61 - vec2(t * 0.22, -t * 0.17)) * 0.42;
  #ifdef DETAIL
  w += vn(p * 1.9 + vec2(-t * 0.4, t * 0.5)) * 0.14;
  #endif
  return w; }
float coast(vec2 p){ vec2 d = (p - vec2(3.0, 1.0)) / vec2(67.0, 63.0); float a = atan(d.y, d.x);
  return (1.0 + 0.05 * sin(3.0 * a + 1.1) + 0.03 * sin(5.0 * a + 2.0) + 0.018 * sin(11.0 * a) - length(d)) * 64.0; }
void main(){
  vec3 V = cameraPosition - vP; float dist = length(V); V /= dist;
  float e = 0.25 + dist * 0.004; float w0 = wave(vP.xz);
  float amp = 1.0 / (1.0 + dist * 0.012);
  vec3 N = normalize(vec3((w0 - wave(vP.xz + vec2(e, 0.0))) / e * amp, 1.0, (w0 - wave(vP.xz + vec2(0.0, e))) / e * amp));
  float fr = 0.03 + 0.97 * pow(clamp(1.0 - dot(N, V), 0.0, 1.0), 5.0);
  vec3 R = reflect(-V, N); R.y = abs(R.y);
  float c = -coast(vP.xz);
  vec3 deep = mix(vec3(0.107, 0.104, 0.101), vec3(0.024, 0.023, 0.022), smoothstep(0.0, 17.0, c));
  vec3 col = mix(deep, skyColor(R) * 1.1, clamp(fr, 0.0, 1.0));
  for (int i = 0; i < 6; i++) { vec3 L = lp[i] - vP; float dl = length(L); vec3 H = normalize(L / dl + V); col += lc[i] * pow(max(dot(N, H), 0.0), 150.0) * 1.5 * smoothstep(150.0, 20.0, dl); }
  vec3 M = normalize(normalize(vec3(-0.52, 0.40, -0.62)) + V); col += vec3(0.896, 0.878, 0.852) * pow(max(dot(N, M), 0.0), 340.0) * 1.3;
  float f = vn(vP.xz * 1.3 + uTime * 0.15) * 0.6 + vn(vP.xz * 3.1 - uTime * 0.2) * 0.4;
  float line = smoothstep(0.62, 0.9, sin(c * 1.15 - uTime * 0.9 + f * 3.0) * 0.5 + 0.5) * smoothstep(7.5, 1.0, c);
  float edge = smoothstep(2.6, 0.4, c + f * 1.4);
  col = mix(col, vec3(0.78, 0.702, 0.593), clamp(line * f * 0.75 + edge * 0.6, 0.0, 0.8));
  col = mix(fogColor, col, exp(-pow(dist * ${FOG.density.toFixed(4)}, 2.0)));
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  }), [detail]);
  return (
    <mesh material={material} position={[0, WATER_LEVEL, 0]} rotation-x={-Math.PI / 2}>
      <planeGeometry args={[1400, 1400]} />
    </mesh>
  );
}

/** Mountains, and a far shore with its own towers. Built once, two draw calls. */
export function Horizon() {
  const { mountains, city } = useMemo(() => {
    const rnd = seeded(77);
    const pos: number[] = [];
    const col: number[] = [];
    const idx: number[] = [];
    const ridge = (r: number, hMin: number, hMax: number, c: string, top: string, n: number, seed: number) => {
      const a = new THREE.Color(c);
      const b = new THREE.Color(top);
      const base = pos.length / 3;
      for (let i = 0; i <= n; i++) {
        const t = (i / n) * Math.PI * 2;
        const f = Math.abs(Math.sin(t * 3 + seed)) * 0.45 + Math.abs(Math.sin(t * 7.3 + seed * 2)) * 0.3 + Math.abs(Math.sin(t * 17.1 + seed * 5)) * 0.17 + rnd() * 0.1;
        const north = 0.45 + 0.55 * (0.5 - 0.5 * Math.sin(t));
        const h = (hMin + (hMax - hMin) * f) * north;
        const R = r + rnd() * 12;
        pos.push(Math.cos(t) * R, -6, Math.sin(t) * R, Math.cos(t) * R, h, Math.sin(t) * R);
        col.push(a.r, a.g, a.b, b.r, b.g, b.b);
        if (i < n) { const k = base + i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
      }
    };
    ridge(420, 30, 118, '#704e28', '#2f2e2d', 190, 0.7);
    ridge(335, 16, 74, '#353432', '#242322', 210, 2.1);
    ridge(262, 3, 30, '#232221', '#191818', 230, 4.4);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    const k = new Kit();
    const pal = [rgb('#ffe6c2', 0.85), rgb('#ffb25e', 0.8), rgb('#ffb25c', 0.85), rgb('#ffe6c2', 0.8)];
    for (let i = 0; i < 74; i++) {
      const cluster = Math.floor(rnd() * 6);
      const a = -Math.PI / 2 + (cluster - 2.5) * 0.55 + (rnd() - 0.5) * 0.4;
      const R = 185 + rnd() * 55;
      const h = 9 + rnd() ** 2.4 * 50;
      const w = 2.4 + rnd() * 2.8;
      k.at(Math.cos(a) * R, -4, Math.sin(a) * R, -a + Math.PI / 2 + Math.PI, () => {
        k.prism('glow', rgb('#1c1b1b', 0.8), cutRect(w, w, w * 0.3), 0, h, { bevel: 0, top: rnd() < 0.4 ? 0.7 : 1 });
        k.windows(-w * 0.65, w, w * 0.65, w, 3, h * 0.95, 3, Math.ceil(h / 4), [pal[Math.floor(rnd() * 4)], pal[1]], { rnd, lit: 0.42, gap: 0.9, off: rgb('#1c1b1b', 0.8), out: 0.2 });
        if (h > 30) { k.box('glow', rgb('#1c1b1b', 0.8), 0, h, 0, 0.6, h * 0.22, 0.6, { bevel: 0 }); k.box('glow', rgb('#ff5a4a', 3), 0, h * 1.22, 0, 0.8, 0.8, 0.8, { bevel: 0 }); }
      });
    }
    return { mountains: g, city: k.build().glow! };
  }, []);
  const mountainMat = useMemo(() => new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }), []);
  const cityMat = useMemo(() => { const m = mats.glow.clone(); m.fog = false; return m; }, []);
  return (
    <group>
      <mesh geometry={mountains} material={mountainMat} />
      <mesh geometry={city} material={cityMat} />
    </group>
  );
}
