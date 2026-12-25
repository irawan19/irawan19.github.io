import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { WORLD_SIZE, groundHeight } from '../world/layout';
import { grassTile, groundMaps, pavingTile } from '../build/textures';
import { useGame } from '../../stores/useGame';

/** Island terrain. One mesh; grass, paving, rock and light pools are blended in the shader. */
export function Ground() {
  const quality = useGame((s) => s.quality);
  const seg = quality === 'low' ? 130 : 210;

  const material = useMemo(() => {
    const maps = groundMaps();
    const m = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0 });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { tGrass: { value: grassTile() }, tPave: { value: pavingTile() }, tSplat: { value: maps.splat }, tLight: { value: maps.light } });
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = position; vWn = normal;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>
uniform sampler2D tGrass, tPave, tSplat, tLight; varying vec3 vWp; varying vec3 vWn; float gPave;
float hh(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(hh(i), hh(i+vec2(1,0)), f.x), mix(hh(i+vec2(0,1)), hh(i+vec2(1,1)), f.x), f.y); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
vec2 wuv = vWp.xz / ${WORLD_SIZE.toFixed(1)} + 0.5;
vec4 sp = texture2D(tSplat, wuv);
float rd = (sp.r * 255.0 - 128.0) / 32.0, pd = (sp.g * 255.0 - 128.0) / 32.0;
float wob = (vn(vWp.xz * 1.7) - 0.5) * 0.35;
float d = min(rd, pd);
float aa = max(fwidth(d), 0.04);
gPave = smoothstep(aa, -aa, d + wob * 0.35);
vec3 g1 = texture2D(tGrass, vWp.xz * 0.16).rgb, g2 = texture2D(tGrass, vWp.zx * 0.047 + 0.3).rgb;
vec3 grass = mix(g1, g2, 0.4) * (0.7 + 0.6 * vn(vWp.xz * 0.12)) * mix(vec3(1.0), vec3(1.25, 1.12, 0.7), smoothstep(0.55, 0.9, vn(vWp.xz * 0.07 + 9.0)) * 0.6);
float plaza = length(vWp.xz);
vec2 puv = vWp.xz * 0.23;
if (plaza < 12.2) { float a = atan(vWp.z, vWp.x) * 3.0 / 6.28318; puv = vec2(a * 2.0, plaza * 0.13); }
vec3 pave = texture2D(tPave, puv).rgb;
pave *= 0.86 + 0.28 * vn(vWp.xz * 0.3);
if (plaza < 12.6) { float r1 = abs(plaza - 11.4), r2 = abs(plaza - 7.2); pave = mix(pave * 1.12, vec3(0.13, 0.128, 0.124), smoothstep(0.32, 0.26, min(r1, r2))); }
float curb = smoothstep(0.16, 0.1, abs(d + 0.02)) * gPave + smoothstep(aa * 1.4, 0.0, abs(d));
vec3 dirt = vec3(0.16, 0.12, 0.09) * (0.7 + 0.6 * vn(vWp.xz * 3.0));
grass = mix(dirt, grass, smoothstep(0.0, 0.55, d + wob));
vec3 col = mix(grass, pave, gPave);
col = mix(col, vec3(0.325, 0.318, 0.309), clamp(curb, 0.0, 1.0) * 0.55);
float slope = 1.0 - normalize(vWn).y;
float rockN = vn(vWp.xz * 1.1 + vWp.y) * 0.5 + vn(vec2(vWp.x + vWp.z, vWp.y * 3.0) * 1.3) * 0.5;
vec3 rock = mix(vec3(0.094, 0.092, 0.089), vec3(0.235, 0.23, 0.224), rockN) * (0.7 + 0.5 * smoothstep(-6.0, 1.0, vWp.y));
float rk = smoothstep(0.24, 0.42, slope + (rockN - 0.5) * 0.14) * (1.0 - gPave);
col = mix(col, rock, rk);
diffuseColor.rgb = col * mix(0.42, 1.0, sp.b);`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.96, 0.6, gPave);')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
vec3 li = texture2D(tLight, wuv).rgb; li = li * li * 3.0;
totalEmissiveRadiance += diffuseColor.rgb * li * 2.3;
if (plaza < 12.6) { float ring = smoothstep(0.09, 0.03, min(abs(plaza - 11.4), abs(plaza - 7.2))); totalEmissiveRadiance += vec3(1.3, 1.17, 0.988) * ring; }
float pc = length(vWp.xz - vec2(0.0, 52.0));
if (pc < 8.3) { float hx = smoothstep(0.08, 0.03, abs(pc - 5.4)) ; totalEmissiveRadiance += vec3(1.1, 0.99, 0.836) * hx; }`);
    };
    return m;
  }, []);

  const geometry = useMemo(() => {
    const g = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, seg, seg);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, groundHeight(p.getX(i), p.getZ(i)));
    g.computeVertexNormals();
    // drop triangles that are fully under water
    const idx = g.index!.array;
    const keep: number[] = [];
    for (let i = 0; i < idx.length; i += 3) if (Math.max(p.getY(idx[i]), p.getY(idx[i + 1]), p.getY(idx[i + 2])) > -7.6) keep.push(idx[i], idx[i + 1], idx[i + 2]);
    g.setIndex(keep);
    return g;
  }, [seg]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  return <mesh geometry={geometry} material={material} receiveShadow />;
}
