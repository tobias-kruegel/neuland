/** Menschen und Tiere: kleine gegliederte Figuren, deren Gang der Vertex-Shader bewegt. */
import * as THREE from 'three';
import { hex, type Col } from './builder';

/** Gelenkart je Punkt: 0 starr, 1 Bein, 2 Arm, 3 Kopf eines Tieres, 4 Rumpf */
type Joint = { y: number; z: number; kind: 0 | 1 | 2 | 3 | 4; side: number };
/** Farbquelle: 0 feste Farbe, 1 und 2 aus der einzelnen Figur */
type Slot = 0 | 1 | 2;
const FIX: Joint = { y: 0, z: 0, kind: 0, side: 0 };

class Body {
  p: number[] = []; n: number[] = []; c: number[] = []; s: number[] = []; j: number[] = [];
  add(g: THREE.BufferGeometry, x: number, y: number, z: number, col: Col, slot: Slot, j: Joint, e?: THREE.Euler): this {
    const q = g.index ? g.toNonIndexed() : g, m = new THREE.Matrix4();
    if (e) m.makeRotationFromEuler(e);
    m.setPosition(x, y, z); q.applyMatrix4(m);
    const a = q.getAttribute('position'), b = q.getAttribute('normal');
    for (let i = 0; i < a.count; i++) { this.p.push(a.getX(i), a.getY(i), a.getZ(i)); this.n.push(b.getX(i), b.getY(i), b.getZ(i)); this.c.push(...col); this.s.push(slot); this.j.push(j.y, j.z, j.kind, j.side); }
    return this;
  }
  box(w: number, h: number, d: number, x: number, y: number, z: number, col: Col, slot: Slot, j: Joint, e?: THREE.Euler) { return this.add(new THREE.BoxGeometry(w, h, d), x, y, z, col, slot, j, e); }
  tube(r0: number, r1: number, h: number, x: number, y: number, z: number, col: Col, slot: Slot, j: Joint, seg = 8, e?: THREE.Euler, flat = 1) { const g = new THREE.CylinderGeometry(r1, r0, h, seg, 1); if (flat !== 1) g.scale(1, 1, flat); return this.add(g, x, y, z, col, slot, j, e); }
  ball(r: number, x: number, y: number, z: number, col: Col, slot: Slot, j: Joint, sx = 1, sy = 1, sz = 1) { return this.add(new THREE.SphereGeometry(r, 8, 6).scale(sx, sy, sz), x, y, z, col, slot, j); }
  geo(cap: number): THREE.InstancedBufferGeometry {
    const g = new THREE.InstancedBufferGeometry(), f = (k: string, a: number[], n: number) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
    f('position', this.p, 3); f('normal', this.n, 3); f('color', this.c, 3); f('aSlot', this.s, 1); f('aJoint', this.j, 4);
    for (const [k, n] of [['aAnim', 4], ['aC1', 3], ['aC2', 3]] as const) { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * n), n); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); }
    return g;
  }
}
const W: Col = [1, 1, 1], SKIN = hex(0xd9a47e), TAN = hex(0xa87450), HAIR = hex(0x4a3222), FAIR = hex(0xb08a50), SHOE = hex(0x2b211b), STRAW = hex(0xd8bd7c), BASKET = hex(0x9c7142);

export type Folk = 'mann' | 'herr' | 'frau' | 'dame' | 'kind' | 'arbeiter';
export type Beast = 'pferd' | 'kuh' | 'schaf' | 'hund';
export type FigureKind = Folk | Beast | 'radler';
export const FOLK: Folk[] = ['mann', 'herr', 'frau', 'dame', 'kind', 'arbeiter'];

function person(k: Folk | 'radler'): Body {
  const b = new Body(), skirt = k === 'frau' || k === 'dame', skin = k === 'arbeiter' ? TAN : SKIN, hair = k === 'dame' || k === 'kind' ? FAIR : HAIR;
  const trunk: Joint = { y: 0.46, z: 0, kind: 4, side: 0 };
  for (const s of [-1, 1]) {
    const leg: Joint = { y: 0.47, z: 0, kind: 1, side: s }, arm: Joint = { y: 0.77, z: 0, kind: 2, side: -s };
    b.tube(0.048, 0.066, 0.44, s * 0.062, 0.26, 0, skirt ? skin : W, skirt ? 0 : 2, leg, 7).box(0.085, 0.055, 0.17, s * 0.062, 0.028, 0.028, SHOE, 0, leg);
    b.tube(0.036, 0.05, 0.31, s * 0.178, 0.63, 0, W, 1, arm, 6).ball(0.04, s * 0.178, 0.455, 0, skin, 0, arm);
  }
  b.tube(0.128, 0.148, 0.36, 0, 0.63, 0, W, 1, trunk, 9, undefined, 0.68).ball(0.148, 0, 0.8, 0, W, 1, trunk, 1, 0.4, 0.68);
  b.tube(0.045, 0.045, 0.08, 0, 0.855, 0, skin, 0, trunk, 6).ball(0.088, 0, 0.945, 0.006, skin, 0, trunk, 0.95, 1.12, 1).ball(0.095, 0, 0.965, -0.018, hair, 0, trunk, 0.98, 1.05, 0.95);
  if (skirt) b.tube(0.215, 0.12, 0.34, 0, 0.35, 0, W, 2, { ...FIX }, 10, undefined, 0.85);
  if (k === 'mann' || k === 'radler') b.tube(0.112, 0.1, 0.05, 0, 1.035, 0, W, 2, trunk, 9).box(0.13, 0.016, 0.08, 0, 1.018, 0.115, W, 2, trunk); // Schirmmütze
  if (k === 'herr') { b.tube(0.165, 0.165, 0.014, 0, 1.015, 0, W, 2, trunk, 12).tube(0.1, 0.09, 0.105, 0, 1.07, 0, W, 2, trunk, 10).tube(0.175, 0.135, 0.26, 0, 0.4, 0, W, 1, { ...FIX }, 9, undefined, 0.75); b.box(0.055, 0.15, 0.17, 0.2, 0.36, 0, hex(0x5a3822), 0, { y: 0.77, z: 0, kind: 2, side: -1 }); }
  if (k === 'dame') b.tube(0.15, 0.118, 0.035, 0, 1.0, 0, W, 1, trunk, 11).ball(0.108, 0, 1.01, 0, W, 1, trunk, 1, 0.8, 1).box(0.05, 0.1, 0.13, 0.205, 0.4, 0, hex(0x6b2f28), 0, { y: 0.77, z: 0, kind: 2, side: -1 });
  if (k === 'frau') b.ball(0.05, 0, 0.99, -0.105, hair, 0, trunk).tube(0.07, 0.095, 0.1, -0.215, 0.39, 0.02, BASKET, 0, { y: 0.77, z: 0, kind: 2, side: 1 }, 8).box(0.16, 0.24, 0.012, 0, 0.37, 0.17, [0.95, 0.93, 0.86], 0, { ...FIX });
  if (k === 'arbeiter') { // Strohhut und Hacke
    b.tube(0.2, 0.2, 0.014, 0, 1.01, 0, STRAW, 0, trunk, 12).tube(0.1, 0.075, 0.08, 0, 1.055, 0, STRAW, 0, trunk, 9);
    const arm: Joint = { y: 0.77, z: 0, kind: 2, side: -1 }; b.box(0.024, 0.024, 0.95, 0.178, 0.45, 0.3, hex(0x8a6a48), 0, arm).box(0.13, 0.12, 0.02, 0.178, 0.41, 0.76, hex(0x5c6062), 0, arm);
  }
  return b;
}
function beast(k: Beast): Body {
  const b = new Body(), D = hex(0x2e2620);
  const quad = (L: number, H: number, B: number, leg: number, col: Slot, hoof: Col, r: number) => {
    for (const s of [-1, 1]) for (const e of [-1, 1]) { const j: Joint = { y: leg, z: e * L * 0.36, kind: 1, side: s * e }; b.tube(r * 0.62, r, leg, s * B * 0.32, leg / 2, e * L * 0.36, W, col, j, 6).box(r * 1.5, r * 0.9, r * 1.7, s * B * 0.32, r * 0.45, e * L * 0.36, hoof, 0, j); }
    b.add(new THREE.CapsuleGeometry(B / 2, L - B * 0.75, 3, 9).rotateX(Math.PI / 2).scale(1, H / B, 1), 0, leg + H * 0.38, 0, W, 1, FIX);
  };
  if (k === 'pferd') {
    quad(1.25, 0.5, 0.4, 0.66, 1, D, 0.066); const neck: Joint = { y: 0.98, z: 0.5, kind: 3, side: 0 };
    b.tube(0.17, 0.1, 0.62, 0, 1.2, 0.72, W, 1, neck, 8, new THREE.Euler(0.62, 0, 0), 1).box(0.055, 0.6, 0.13, 0, 1.27, 0.6, W, 2, neck, new THREE.Euler(0.62, 0, 0));
    b.tube(0.105, 0.065, 0.44, 0, 1.38, 1.05, W, 1, neck, 8, new THREE.Euler(2.05, 0, 0)); for (const s of [-1, 1]) b.tube(0.03, 0.004, 0.12, s * 0.06, 1.56, 0.87, W, 1, neck, 5);
    b.tube(0.03, 0.07, 0.55, 0, 0.72, -0.72, W, 2, FIX, 6, new THREE.Euler(0.22, 0, 0)).tube(0.215, 0.215, 0.09, 0, 1.0, 0.47, hex(0x4a2f1c), 0, FIX, 10, new THREE.Euler(1.1, 0, 0));
  } else if (k === 'kuh') {
    quad(1.35, 0.62, 0.5, 0.5, 1, D, 0.07); const neck: Joint = { y: 0.9, z: 0.6, kind: 3, side: 0 };
    for (const [x, y, z, r] of [[0.18, 0.86, 0.2, 0.19], [-0.19, 0.76, -0.25, 0.21], [0.12, 0.95, -0.42, 0.17]]) b.ball(r, x, y, z, W, 2, FIX, 0.5, 0.9, 1.1);
    b.tube(0.17, 0.12, 0.36, 0, 0.98, 0.76, W, 1, neck, 8, new THREE.Euler(1.0, 0, 0)).tube(0.13, 0.085, 0.36, 0, 0.99, 1.0, W, 2, neck, 8, new THREE.Euler(1.95, 0, 0)).ball(0.085, 0, 0.92, 1.16, hex(0xc99a86), 0, neck);
    for (const s of [-1, 1]) b.tube(0.026, 0.006, 0.16, s * 0.12, 1.15, 0.88, hex(0xd8cdb0), 0, neck, 5, new THREE.Euler(0, 0, -s * 0.7)).ball(0.055, s * 0.17, 1.03, 0.86, W, 1, neck, 1.3, 0.6, 0.5);
    b.ball(0.13, 0, 0.5, -0.32, hex(0xd9a896), 0, FIX, 1, 0.7, 1).tube(0.02, 0.02, 0.5, 0, 0.7, -0.72, W, 1, FIX, 5);
  } else if (k === 'schaf') {
    quad(0.72, 0.42, 0.4, 0.26, 2, D, 0.045); const neck: Joint = { y: 0.5, z: 0.3, kind: 3, side: 0 };
    for (const [x, y, z, r] of [[0, 0.55, 0.2, 0.2], [0.05, 0.57, -0.02, 0.21], [-0.03, 0.54, -0.25, 0.2], [0, 0.6, 0.3, 0.14]]) b.ball(r, x, y, z, W, 1, FIX);
    b.tube(0.09, 0.055, 0.25, 0, 0.56, 0.47, W, 2, neck, 7, new THREE.Euler(2.0, 0, 0)).ball(0.095, 0, 0.63, 0.38, W, 1, neck);
  } else {
    quad(0.42, 0.17, 0.14, 0.17, 1, D, 0.024); const neck: Joint = { y: 0.28, z: 0.18, kind: 3, side: 0 };
    b.ball(0.075, 0, 0.36, 0.25, W, 1, neck).tube(0.045, 0.03, 0.12, 0, 0.34, 0.33, W, 1, neck, 6, new THREE.Euler(1.6, 0, 0)).tube(0.016, 0.006, 0.2, 0, 0.33, -0.26, W, 1, FIX, 5, new THREE.Euler(-0.7, 0, 0));
    for (const s of [-1, 1]) b.ball(0.035, s * 0.062, 0.37, 0.23, W, 2, neck, 0.5, 1.3, 0.8);
  }
  return b;
}

const MOVE = /* glsl */ `
  float jk = aJoint.z, an = 0.0;
  if (jk > 0.5 && jk < 1.5) an = aAnim.y > 5.0 ? 1.45 : sin(aAnim.x) * aAnim.y * aJoint.w;
  else if (jk > 1.5 && jk < 2.5) an = aAnim.w > 0.01 ? (aAnim.y > 5.0 || aAnim.w < 0.2 ? 0.85 : 0.75 + sin(aAnim.x) * 0.5) : sin(aAnim.x) * aAnim.z * aJoint.w;
  else if (jk > 2.5 && jk < 3.5) an = -aAnim.w;
  float cs = cos(an), sn = sin(an);`;
/** Material der Figuren; alle Arten teilen es. */
let mat: THREE.MeshStandardMaterial | null = null, depth: THREE.MeshDepthMaterial | null = null;
function skeleton(s: THREE.WebGLProgramParametersWithUniforms, normals: boolean) {
  s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
    attribute vec4 aJoint, aAnim;
    vec3 bend(vec3 p, float c, float n, vec2 o) { p.yz -= o; p.yz = vec2(p.y * c + p.z * n, p.z * c - p.y * n); p.yz += o; return p; }${normals ? '\nattribute vec3 aC1, aC2; attribute float aSlot;' : ''}`);
  if (normals) s.vertexShader = s.vertexShader
    .replace('#include <color_vertex>', '#include <color_vertex>\n vColor.rgb = aSlot > 1.5 ? color.rgb * aC2 : aSlot > 0.5 ? color.rgb * aC1 : color.rgb;')
    .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${MOVE}\n objectNormal = bend(objectNormal, cs, sn, vec2(0.0));`);
  s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    ${normals ? '' : MOVE}
    transformed = bend(transformed, cs, sn, aJoint.xy);
    if ((jk > 1.5 && jk < 2.5 || jk > 3.5) && aAnim.w > 0.01 && aAnim.y < 5.0) { float b = aAnim.w * (0.8 + 0.2 * sin(aAnim.x)); transformed = bend(transformed, cos(b), -sin(b), vec2(0.46, 0.0)); }
    if (aAnim.y > 5.0) transformed.y -= 0.17; else transformed.y += abs(cos(aAnim.x)) * aAnim.y * 0.035;`);
}
function shared() {
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, envMapIntensity: 0.6 }); mat.onBeforeCompile = (s) => skeleton(s, true); mat.customProgramCacheKey = () => 'figur';
    depth = new THREE.MeshDepthMaterial(); depth.onBeforeCompile = (s) => skeleton(s, false); depth.customProgramCacheKey = () => 'figur-tiefe';
  }
  return { mat, depth: depth! };
}

/** Viele Figuren einer Art. Jedes Bild: begin(), add() je Figur, end(). */
export class Crowd {
  mesh: THREE.InstancedMesh;
  private a: THREE.InstancedBufferAttribute; private c1: THREE.InstancedBufferAttribute; private c2: THREE.InstancedBufferAttribute;
  n = 0;
  constructor(kind: FigureKind, readonly cap: number) {
    const body = kind === 'pferd' || kind === 'kuh' || kind === 'schaf' || kind === 'hund' ? beast(kind) : person(kind), g = body.geo(cap), m = shared();
    this.mesh = new THREE.InstancedMesh(g, m.mat, cap); this.mesh.customDepthMaterial = m.depth;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.castShadow = true; this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.mesh.count = 0;
    this.a = g.getAttribute('aAnim') as THREE.InstancedBufferAttribute; this.c1 = g.getAttribute('aC1') as THREE.InstancedBufferAttribute; this.c2 = g.getAttribute('aC2') as THREE.InstancedBufferAttribute;
  }
  begin() { this.n = 0; }
  /** Blick in Richtung (dx, dz); size ist die Körpergröße. */
  add(x: number, y: number, z: number, dx: number, dz: number, size: number, phase: number, legs: number, arms: number, bend: number, c1: THREE.Color, c2: THREE.Color) {
    if (this.n >= this.cap) return;
    const i = this.n++, m = this.mesh.instanceMatrix.array as Float32Array, o = i * 16, l = Math.hypot(dx, dz) || 1, s = (dx / l) * size, c = (dz / l) * size;
    m[o] = c; m[o + 1] = 0; m[o + 2] = -s; m[o + 3] = 0; m[o + 4] = 0; m[o + 5] = size; m[o + 6] = 0; m[o + 7] = 0; m[o + 8] = s; m[o + 9] = 0; m[o + 10] = c; m[o + 11] = 0; m[o + 12] = x; m[o + 13] = y; m[o + 14] = z; m[o + 15] = 1;
    this.a.setXYZW(i, phase % 6283.185, legs, arms, bend); this.c1.setXYZ(i, c1.r, c1.g, c1.b); this.c2.setXYZ(i, c2.r, c2.g, c2.b);
  }
  end() {
    this.mesh.count = this.n; this.mesh.visible = this.n > 0;
    if (!this.n) return;
    for (const [a, k] of [[this.mesh.instanceMatrix, 16], [this.a, 4], [this.c1, 3], [this.c2, 3]] as const) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * k); a.needsUpdate = true; }
  }
}
