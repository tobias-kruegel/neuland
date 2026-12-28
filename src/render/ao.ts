/** Umgebungsverdeckung: dunkelt Ecken, Traufen, Gassen und den Raum unter Bäumen ab, berechnet aus der Bildtiefe. */
import * as THREE from 'three';
import { FullScreenQuad, Pass } from 'three/addons/postprocessing/Pass.js';

const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const DEPTH = /* glsl */ `
uniform sampler2D tDepth; uniform mat4 uInv; uniform vec2 uPx; varying vec2 vUv;
vec3 viewPos(vec2 uv){ vec4 p = uInv * vec4(vec3(uv, texture2D(tDepth, uv).r) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }`;
const AO = /* glsl */ `${DEPTH}
uniform mat4 uProj; uniform float uRadius;
void main(){
  if (texture2D(tDepth, vUv).r > 0.99999) { gl_FragColor = vec4(1.0); return; }
  vec3 p = viewPos(vUv);
  // Flächenrichtung aus den näheren Nachbarn, damit Kanten sauber bleiben
  vec3 r = viewPos(vUv + vec2(uPx.x, 0.0)) - p, l = p - viewPos(vUv - vec2(uPx.x, 0.0)), u = viewPos(vUv + vec2(0.0, uPx.y)) - p, d = p - viewPos(vUv - vec2(0.0, uPx.y));
  vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(d.z) ? u : d));
  float turn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2832;
  float near = 0.0, wide = 0.0;
  for (int i = 0; i < SAMPLES; i++) {
    float f = (float(i) + 0.5) / float(SAMPLES), a = turn + float(i) * 2.39996;
    bool big = (i & 1) == 1;
    float R = big ? uRadius * 3.6 : uRadius;
    vec2 o = vec2(cos(a), sin(a)) * sqrt(f) * R;
    vec2 q = vUv + o * vec2(uProj[0][0], uProj[1][1]) * 0.5 / -p.z;
    vec3 v = viewPos(q) - p; float len = length(v) + 1e-4;
    float occ = max(0.0, dot(v / len, n) - 0.12) * smoothstep(R * 2.2, R * 0.6, len);
    if (big) wide += occ; else near += occ;
  }
  float ao = 1.0 - clamp((near * 1.5 + wide * 1.5) / float(SAMPLES) * 2.0, 0.0, 0.85);
  gl_FragColor = vec4(mix(ao, 1.0, smoothstep(140.0, 420.0, -p.z)), 0.0, 0.0, 1.0);
}`;
const MIX = /* glsl */ `${DEPTH}
uniform sampler2D tDiffuse, tAO; uniform float uShow;
float lin(vec2 uv){ return viewPos(uv).z; }
void main(){
  vec4 c = texture2D(tDiffuse, vUv); float z = lin(vUv), s = 0.0, w = 0.0;
  for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) {
    vec2 q = vUv + vec2(float(x), float(y)) * uPx; float k = exp(-abs(lin(q) - z) * 24.0 / (1.0 + abs(z) * 0.05)) + 1e-4;
    s += texture2D(tAO, q).r * k; w += k;
  }
  float ao = s / w;
  // Verdeckung schluckt vor allem Himmelslicht; sonnenhelle Flächen dunkeln weniger ab
  float lum = dot(c.rgb, vec3(0.25, 0.6, 0.15));
  ao = mix(ao, 1.0, smoothstep(0.5, 2.4, lum) * 0.55);
  c.rgb *= mix(vec3(ao), vec3(1.0), (1.0 - ao) * vec3(0.16, 0.08, 0.05));
  gl_FragColor = uShow > 0.5 ? vec4(vec3(ao), 1.0) : c;
}`;

export class AoPass extends Pass {
  private rt = new THREE.WebGLRenderTarget(2, 2, { format: THREE.RedFormat, depthBuffer: false });
  private ao: THREE.ShaderMaterial; private mix: THREE.ShaderMaterial; private quad = new FullScreenQuad();
  constructor(private camera: THREE.PerspectiveCamera, samples: number, private scale = 1) {
    super();
    const u = () => ({ tDepth: { value: null }, uInv: { value: camera.projectionMatrixInverse }, uPx: { value: new THREE.Vector2() } });
    this.ao = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: AO, defines: { SAMPLES: samples }, uniforms: { ...u(), uProj: { value: camera.projectionMatrix }, uRadius: { value: 0.55 } }, depthTest: false, depthWrite: false });
    this.mix = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: MIX, uniforms: { ...u(), tDiffuse: { value: null }, tAO: { value: this.rt.texture }, uShow: { value: 0 } }, depthTest: false, depthWrite: false });
  }
  setSize(w: number, h: number) {
    const a = Math.max(1, Math.round(w * this.scale)), b = Math.max(1, Math.round(h * this.scale));
    this.rt.setSize(a, b); this.ao.uniforms.uPx.value.set(1 / a, 1 / b); this.mix.uniforms.uPx.value.set(1 / a, 1 / b);
  }
  render(r: THREE.WebGLRenderer, write: THREE.WebGLRenderTarget, read: THREE.WebGLRenderTarget) {
    this.ao.uniforms.tDepth.value = this.mix.uniforms.tDepth.value = read.depthTexture;
    this.ao.uniforms.uInv.value = this.mix.uniforms.uInv.value = this.camera.projectionMatrixInverse;
    this.mix.uniforms.tDiffuse.value = read.texture;
    this.quad.material = this.ao; r.setRenderTarget(this.rt); this.quad.render(r);
    this.quad.material = this.mix; r.setRenderTarget(this.renderToScreen ? null : write); this.quad.render(r);
  }
  dispose() { this.rt.dispose(); this.ao.dispose(); this.mix.dispose(); this.quad.dispose(); }
}
