import * as THREE from 'three';
import { waterNormals } from './textures';
import type { Terrain } from './terrain';

const vert = /* glsl */ `
varying vec3 vW;
#include <common>
#include <logdepthbuf_pars_vertex>
void main(){
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
  #include <logdepthbuf_vertex>
}`;
const frag = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
uniform sampler2D uN, uH, uHO;
uniform samplerCube uSky;
uniform vec4 uB, uBO;
uniform vec3 uArc;
uniform vec3 uSun, uSunColor, uFog;
uniform float uTime, uFogD, uLight, uDamZ, uSide;
varying vec3 vW;
float bed(vec2 p){
  vec2 a = (p - uB.xy) / uB.zw;
  if (a.x > 0.002 && a.y > 0.002 && a.x < 0.998 && a.y < 0.998) return texture2D(uH, a).r;
  return texture2D(uHO, clamp((p - uBO.xy) / uBO.zw, 0.0, 1.0)).r;
}
void main(){
  #include <logdepthbuf_fragment>
  float ax = clamp((vW.x - uArc.x) / uArc.y, 0.0, 1.0) * 2.0 - 1.0, wallZ = uDamZ - uArc.z * (1.0 - ax * ax);
  if (uSide > 0.0 ? vW.z < wallZ : vW.z > wallZ) discard;
  float depth = vW.y - bed(vW.xz);
  if (depth < -0.05) discard;
  vec3 toCam = cameraPosition - vW; float dist = length(toCam); vec3 V = toCam / dist;
  vec2 p = vW.xz;
  float far = clamp(dist / 420.0, 0.0, 1.0);
  vec2 n = (texture2D(uN, p * 0.021 + uTime * vec2(0.0060, 0.0042)).rg - 0.5) * 1.0
         + (texture2D(uN, p * 0.057 - uTime * vec2(0.0085, -0.0062)).rg - 0.5) * 0.85
         + (texture2D(uN, p * 0.19 + uTime * vec2(0.016, 0.021)).rg - 0.5) * 0.6 * (1.0 - far)
         + (texture2D(uN, p * 0.0045 + uTime * 0.0012).rg - 0.5) * 0.9;
  float calm = mix(0.35, 1.0, smoothstep(0.0, 2.5, depth));
  vec3 N = normalize(vec3(-n.x * 0.26 * calm, 1.0, -n.y * 0.26 * calm));
  float cosv = max(dot(N, V), 0.02);
  float F = 0.02 + 0.98 * pow(1.0 - cosv, 5.0);
  vec3 R = reflect(-V, N); R.y = abs(R.y) + 0.02;
  vec3 sky = textureLod(uSky, vec3(-R.x, R.y, R.z), 2.5).rgb; sky = min(sky, vec3(1.6)); sky = mix(sky, vec3(dot(sky, vec3(0.3, 0.55, 0.15))), 0.38) * 0.95;
  // Lichtweg durchs Wasser: Rot verschwindet zuerst
  float path = depth * (1.0 + 0.6 / max(V.y, 0.25));
  vec3 trans = exp(-path * vec3(0.95, 0.34, 0.27));
  vec3 deep = vec3(0.006, 0.040, 0.060), shallow = vec3(0.045, 0.21, 0.20);
  float slope = clamp(dot(N, uSun), 0.0, 1.0);
  vec3 body = mix(deep, shallow, exp(-depth * 0.32)) * uLight * (0.55 + slope * 0.75);
  float sss = pow(max(0.0, dot(V, -uSun) * 0.5 + 0.5), 3.0) * max(0.0, n.x + n.y + 0.2);
  body += vec3(0.02, 0.10, 0.08) * sss * uLight * 0.6;
  vec3 Hh = normalize(uSun + V);
  float sp = pow(max(dot(N, Hh), 0.0), mix(520.0, 160.0, far));
  vec3 spec = uSunColor * sp * 7.0 * F * 6.0;
  // Schaum: Brandung in Bändern und Gischt auf offener See
  float foamTex = texture2D(uN, p * 0.10 + n * 0.05 + uTime * 0.004).b;
  float foamTex2 = texture2D(uN, p * 0.27 - uTime * 0.006).b;
  float wob = texture2D(uN, p * 0.03).r * 3.0;
  float band = smoothstep(0.62, 1.0, sin(depth * 7.0 - uTime * 0.9 + wob * 3.0) * 0.5 + 0.5) * smoothstep(0.95, 0.1, depth);
  float rim = smoothstep(0.20, 0.0, depth);
  float foam = clamp((rim * 1.1 + band * 0.75) * (0.25 + foamTex * 0.9 + foamTex2 * 0.5), 0.0, 1.0);
  float caps = smoothstep(0.55, 0.85, texture2D(uN, p * 0.012 + uTime * 0.003).r) * foamTex * foamTex2 * 1.4 * smoothstep(3.0, 9.0, depth) * (1.0 - far);
  foam = clamp(foam + caps, 0.0, 1.0);
  float a = 1.0 - (trans.r * 0.2 + trans.g * 0.5 + trans.b * 0.3);
  a = max(a, F);
  vec3 col = mix(body, sky, F) + spec;
  col = mix(col, vec3(0.86, 0.90, 0.91) * uLight, foam * 0.85);
  a = max(a, foam * 0.9) * smoothstep(-0.02, 0.06, depth);
  float fog = 1.0 - exp(-pow(dist * uFogD, 2.0));
  col = mix(col, uFog, fog);
  gl_FragColor = vec4(col, max(a, fog));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class Water {
  group = new THREE.Group();
  inner: THREE.Mesh;
  outer: THREE.Mesh;
  u: Record<string, THREE.IUniform>;
  constructor(t: Terrain, damZ: number, arc: THREE.Vector3) {
    this.u = {
      uN: { value: waterNormals() }, uH: { value: t.heightTex }, uHO: { value: t.outerTex }, uSky: { value: null },
      uB: { value: t.bounds.inner }, uBO: { value: t.bounds.outer }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunColor: { value: new THREE.Color(1, 1, 1) },
      uFog: { value: new THREE.Color() }, uFogD: { value: 0.0014 }, uTime: { value: 0 }, uLight: { value: 1 }, uDamZ: { value: damZ }, uArc: { value: arc },
    };
    const mk = (side: number) => {
      const m = new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, transparent: true, depthWrite: false, uniforms: { ...this.u, uSide: { value: side } } });
      const q = new THREE.Mesh(new THREE.PlaneGeometry(2600, 2600, 1, 1).rotateX(-Math.PI / 2), m);
      q.renderOrder = 2;
      return q;
    };
    this.inner = mk(1);
    this.outer = mk(-1);
    this.group.add(this.inner, this.outer);
  }
  setTerrain(t: Terrain) { this.u.uH.value = t.heightTex; this.u.uHO.value = t.outerTex; }
}
