import * as THREE from 'three';

/** Time shared by every animated material. Advanced once per frame. */
export const uTime = { value: 0 };

/**
 * Adds two things to a standard material: the light baked into `aLight`, and world-space
 * panel seams with a slight tint per panel, so large walls do not look like flat boxes.
 */
function litMaterial(m: THREE.MeshStandardMaterial, panels: number) {
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aLight; varying vec3 vBake; varying vec3 vWp; varying vec3 vWn;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBake = aLight; vWp = position; vWn = normal;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vBake; varying vec3 vWp; varying vec3 vWn;
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec2 panel(vec2 p, vec2 size){
  vec2 q = p / size; float row = floor(q.y); q.x += mod(row, 2.0) * 0.5;
  vec2 f = fract(q); vec2 e = min(f, 1.0 - f) * size;
  float w = max(0.022, fwidth(p.x + p.y) * 0.8);
  return vec2(smoothstep(0.0, w, min(e.x, e.y)), h21(floor(q)));
}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{ vec3 an = abs(vWn);
  vec2 uv = an.y > 0.6 ? vWp.xz : vec2(vWp.x * vWn.z - vWp.z * vWn.x, vWp.y);
  vec2 pn = panel(uv, vec2(2.1, 1.15));
  float far = smoothstep(120.0, 40.0, length(vViewPosition));
  float k = ${panels.toFixed(2)} * far;
  diffuseColor.rgb *= mix(1.0, 0.86 + 0.24 * pn.y, ${panels.toFixed(2)}) * mix(1.0, pn.x * 0.55 + 0.45, k);
  diffuseColor.rgb *= 0.93 + 0.14 * h21(floor(uv * 9.0)) * far; }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vBake * 1.75;');
  };
  return m;
}

export const stone = litMaterial(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.05 }), 0.9);
export const metal = litMaterial(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.65, envMapIntensity: 0.9 }), 0.35);
export const glow = new THREE.MeshBasicMaterial({ vertexColors: true });
export const glass = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.32, roughness: 0.08, metalness: 0.2, depthWrite: false, envMapIntensity: 1.6 });

const holoVert = `varying vec2 vUv; varying float vD;
void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vD = -mv.z; gl_Position = projectionMatrix * mv; }`;
const holoFrag = `uniform sampler2D map; uniform vec3 color; uniform float uTime, power, seed, base; varying vec2 vUv; varying float vD;
void main(){
  float t = uTime + seed * 7.0;
  float jump = step(0.985, fract(sin(floor(t * 6.0) * 12.9898 + seed) * 43758.5453));
  vec2 uv = vUv; uv.x += jump * 0.018 * sin(uv.y * 40.0 + t * 30.0);
  float l = dot(texture2D(map, uv).rgb, vec3(0.3333));
  float detail = smoothstep(60.0, 15.0, vD);
  float scan = 1.0 - 0.28 * detail * (0.5 + 0.5 * sin(vUv.y * 420.0));
  float sweep = smoothstep(0.10, 0.0, abs(fract(vUv.y - t * 0.11) - 0.5)) * 0.18;
  float a = (l * (1.0 + sweep) + base * (0.6 + 0.4 * vUv.y) + sweep * base) * scan * (0.93 + 0.07 * sin(t * 9.0));
  vec3 c = mix(color, vec3(1.0), smoothstep(0.55, 1.0, l) * 0.55);
  gl_FragColor = vec4(c * a * power * smoothstep(170.0, 60.0, vD), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function holoMaterial(map: THREE.Texture, color: string, o: { power?: number; base?: number; side?: THREE.Side } = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: holoVert,
    fragmentShader: holoFrag,
    uniforms: { map: { value: map }, color: { value: new THREE.Color(color) }, uTime, power: { value: o.power ?? 1.5 }, seed: { value: Math.random() }, base: { value: o.base ?? 0.08 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: o.side ?? THREE.FrontSide,
  });
}

/** Soft vertical light curtain used by the fountain, portals and interaction beacons. */
export function beamMaterial(color: string, power = 1, streaks = 12) {
  return new THREE.ShaderMaterial({
    vertexShader: holoVert,
    fragmentShader: `uniform vec3 color; uniform float uTime, power; varying vec2 vUv;
void main(){
  float s = 0.55 + 0.45 * sin(vUv.x * 6.2831 * ${streaks.toFixed(1)} + sin(vUv.y * 5.0 - uTime * 1.6) * 0.8);
  float up = 0.6 + 0.4 * sin(vUv.y * 22.0 - uTime * 5.0);
  float a = pow(clamp(1.0 - vUv.y, 0.0, 1.0), 1.7) * s * mix(1.0, up, 0.35);
  gl_FragColor = vec4(color * a * power, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    uniforms: { color: { value: new THREE.Color(color) }, uTime, power: { value: power } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

let pmrem: THREE.Texture | null = null;
/** Small night environment, so metal and glass have something to reflect. */
export function nightEnvironment(gl: THREE.WebGLRenderer): THREE.Texture {
  if (pmrem) return pmrem;
  const s = new THREE.Scene();
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(20, 24, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec3 p; void main(){ vec3 c = mix(vec3(0.16, 0.157, 0.152), vec3(0.039, 0.038, 0.037), smoothstep(-0.05,0.55,p.y)); c = mix(vec3(0.03, 0.029, 0.028), c, smoothstep(-0.25,0.02,p.y)); gl_FragColor = vec4(c, 1.0); }',
    }),
  );
  s.add(sky);
  const add = (c: string, k: number, x: number, y: number, z: number, w: number, h: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  add('#38cfff', 5, -9, 2, -6, 1.2, 6);
  add('#a05cff', 5, 9, 2, -5, 1.2, 6);
  add('#ffb260', 4, 2, 0.4, 10, 9, 0.7);
  add('#e4e0d9', 6, -5, 10, 6, 3, 3);
  const g = new THREE.PMREMGenerator(gl);
  pmrem = g.fromScene(s, 0.03).texture;
  g.dispose();
  return pmrem;
}
