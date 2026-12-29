import * as THREE from 'three';
import { BUILDINGS } from '../sim/data';
import { meanHeight } from '../sim/core';
import type { GameState } from '../sim/types';
import { getWorld, heightAt, N, smooth } from '../sim/world';
import { HALF, M, TILE, tx, wx } from './units';
import { cobble, terrainDetail } from './textures';
import { GROUND_MEAN, groundPhoto, photo } from './photos';
import { buildNet } from './roads';
import { canAuction, DRY_SHARE } from '../sim/auction';
import { PARTIES } from '../sim/data';

const X0 = -32, Z0 = -26, X1 = 160, Z1 = 144; // Felder, die das feine Netz abdeckt
const STEP = 0.5;
const W = (X1 - X0) / STEP + 1, H = (Z1 - Z0) / STEP + 1;
const OX0 = -260, OX1 = 388, OZ0 = -230, OZ1 = 388, OSTEP = 6;
const OW = (OX1 - OX0) / OSTEP + 1, OH = (OZ1 - OZ0) / OSTEP + 1;
const MASK = 1024;

const COMMON = /* glsl */ `
uniform sampler2D uDetail, uMask, uParcels, uRoads, uCobble, uGrass, uSand, uRock, uEarth;
uniform float uSea, uSnow, uAutumn, uOverlay, uYear, uClock;
varying vec3 vW;
vec4 det(vec2 p){ return texture2D(uDetail, p); }
/** Foto als Faktor um 1; die zweite, gedrehte Lage bricht die Wiederholung. */
vec3 pic(sampler2D t, vec2 p){ return (texture2D(t, p).rgb * 0.62 + texture2D(t, mat2(0.80, 0.60, -0.60, 0.80) * p * 0.29 + 0.4).rgb * 0.38) * ${(1 / GROUND_MEAN).toFixed(3)}; }
float lum(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
vec3 rockPic(vec3 w, vec3 aw){ return pic(uRock, w.zy * 0.13) * aw.x + pic(uRock, w.xz * 0.13) * aw.y + pic(uRock, w.xy * 0.13) * aw.z; }
struct Ground { vec3 c; float rough; float green; float rock; float flatter; float pave; };
/** Abstand zur Wegmitte; y: 1 = gepflastert */
vec2 roadAt(vec2 p){
  vec2 tc = p / ${TILE.toFixed(1)} + ${(N / 2).toFixed(1)}; ivec2 ti = ivec2(floor(tc));
  if (ti.x < 0 || ti.y < 0 || ti.x >= ${N} || ti.y >= ${N}) return vec2(9.0, 0.0);
  vec4 r = texelFetch(uRoads, ti, 0); int k = int(r.r * 255.0 + 0.5); if (k < 16) return vec2(9.0, 0.0);
  vec2 q = (fract(tc) - 0.5) * 2.0; float d = length(q);
  if ((k & 1) > 0) d = min(d, length(vec2(min(q.x, 0.0), q.y)));
  if ((k & 2) > 0) d = min(d, length(vec2(q.x, min(q.y, 0.0))));
  if ((k & 4) > 0) d = min(d, length(vec2(max(q.x, 0.0), q.y)));
  if ((k & 8) > 0) d = min(d, length(vec2(q.x, max(q.y, 0.0))));
  return vec2(d, step(0.5, r.g));
}
Ground ground(vec3 w, vec3 n){
  float m = w.y / ${M.toFixed(3)};
  float above = m - uSea;
  vec4 big = det(w.xz * 0.0065), mid = det(w.xz * 0.045 + 0.3), fine = det(w.xz * 0.21);
  float steep = 1.0 - n.y;
  // Fels: drei Projektionen für steile Wände
  vec3 aw = abs(n); aw /= aw.x + aw.y + aw.z;
  float rk = det(w.zy * 0.06).b * aw.x + det(w.xz * 0.06).b * aw.y + det(w.xy * 0.06).b * aw.z;
  float rk2 = det(w.zy * 0.24 + 0.5).b * aw.x + det(w.xz * 0.24).b * aw.y + det(w.xy * 0.24 + 0.2).b * aw.z;
  float strata = det(vec2(w.y * 0.05 + big.r * 0.15, 0.5)).b;
  vec3 rock = mix(vec3(0.10,0.092,0.084), vec3(0.40,0.36,0.30), smoothstep(0.1, 0.9, rk * 0.8 + rk2 * 0.4)) * (0.62 + strata * 0.7) * vec3(0.66, 0.62, 0.56);
  rock = mix(rock, vec3(0.13,0.15,0.07), smoothstep(0.5, 0.72, mid.r) * n.y * 0.45);
  rock *= rockPic(w, aw) * mix(vec3(1.0), pic(uRock, w.zy * 0.028) * aw.x + pic(uRock, w.xz * 0.028) * aw.y + pic(uRock, w.xy * 0.028) * aw.z, 0.85);
  // Meeresboden: Schlick, Sand, Salzkruste
  vec3 mud = mix(vec3(0.17,0.14,0.105), vec3(0.33,0.275,0.20), mid.g * 0.6 + fine.g * 0.45);
  vec3 sand = mix(vec3(0.37,0.30,0.205), vec3(0.58,0.485,0.345), mid.g * 0.5 + fine.g * 0.35 + fine.a * 0.25);
  vec3 bed = mix(mud, sand, smoothstep(0.35, 0.72, big.r * 0.7 + mid.a * 0.5));
  float salt = smoothstep(0.56, 0.74, big.g * 0.5 + mid.r * 0.6) * smoothstep(1.0, 4.0, above) * (1.0 - smoothstep(9.0, 17.0, above));
  bed = mix(bed, vec3(0.74,0.72,0.67) * (0.8 + fine.b * 0.25), salt * 0.62);
  bed *= mix(vec3(1.0), pic(uSand, w.xz * 0.30), 0.9);
  bed = mix(bed, rock, smoothstep(13.0, 26.0, above + (mid.b - 0.4) * 12.0) * 0.85);
  // Gras: erobert den Boden mit den Jahren
  float gn = big.r * 0.55 + mid.r * 0.55;
  vec3 grassA = mix(vec3(0.085,0.145,0.030), vec3(0.195,0.275,0.070), 0.18 + mid.r * 0.6 + fine.r * 0.25);
  vec3 grassB = mix(vec3(0.27,0.275,0.095), vec3(0.40,0.365,0.15), fine.r);
  grassA *= 0.72 + 0.62 * det(w.xz * 0.43 + 0.2).r;
  float tall = smoothstep(0.50, 0.64, det(w.xz * 0.019 + 0.6).r * 0.7 + fine.a * 0.3); // höhere Wiese in Flecken
  grassA *= mix(vec3(1.0), vec3(0.70, 0.74, 0.62), tall);
  vec3 grass = mix(grassA, grassB, smoothstep(0.42, 0.72, big.a * 0.6 + mid.a * 0.5) * 0.50 + uAutumn * 0.4);
  grass *= pic(uGrass, w.xz * 0.36);
  float green = smoothstep(5.0, 19.0, above + (gn - 0.5) * 20.0);
  green *= 1.0 - smoothstep(0.16, 0.34, steep + (mid.b - 0.4) * 0.16);
  vec3 c = mix(bed, grass, green);
  float rocky = smoothstep(0.13, 0.33, steep + (mid.b - 0.35) * 0.22);
  c = mix(c, rock, rocky);
  float r = mix(0.93, 0.86, rocky);
  vec4 micro = det(w.xz * 1.15);
  c *= 0.80 + micro.r * 0.22 + micro.a * 0.15;
  // Hof- und Wegflächen
  vec2 uv = (w.xz / ${(TILE * N).toFixed(1)}) + 0.5;
  vec4 mk = (uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0) ? texture2D(uMask, uv) : vec4(0.0);
  float edge = (fine.a - 0.5) * 0.5 + (mid.a - 0.5) * 0.4;
  vec3 dirt = mix(vec3(0.26,0.20,0.14), vec3(0.45,0.37,0.27), fine.a * 0.7 + mid.g * 0.3);
  vec3 earth = pic(uEarth, w.xz * 0.42);
  dirt *= earth;
  c = mix(c, dirt, smoothstep(0.3, 0.62, mk.g + edge) * 0.8);
  vec3 road = mix(vec3(0.27,0.235,0.185), vec3(0.45,0.39,0.305), fine.b * 0.6 + fine.a * 0.5) * mix(vec3(1.0), earth, 0.8);
  float rd = smoothstep(0.42, 0.58, mk.r + edge * 0.35);
  c = mix(c, road, rd);
  vec2 rw = roadAt(w.xz);
  vec3 cob = texture2D(uCobble, w.xz * 1.5).rgb, slab = texture2D(uCobble, w.xz * 0.05).rgb;
  float pave = 0.0;
  if (rw.x < 1.45) {
    if (rw.y > 0.5) {
      float px = fwidth(w.x) + fwidth(w.z), aa = clamp(px, 0.012, 0.2);
      vec3 stone = cob * vec3(0.62, 0.59, 0.55) * (0.8 + mid.a * 0.4);
      stone *= 1.0 - 0.22 * smoothstep(0.17, 0.0, abs(abs(rw.x - 0.31) - 0.17)); // Fahrspuren
      vec2 sq = abs(fract(w.xz * 2.0) - 0.5); float joint = smoothstep(0.5, 0.47 - aa, max(sq.x, sq.y));
      vec3 walk = vec3(0.40, 0.375, 0.325) * (0.8 + fine.a * 0.28 + slab.r * 0.12) * mix(0.72, 1.0, joint);
      vec3 curb = vec3(0.48, 0.455, 0.405) * (0.85 + fine.b * 0.25);
      vec3 p3 = mix(stone, curb, smoothstep(0.60 - aa, 0.60, rw.x));
      p3 = mix(p3, walk, smoothstep(0.66, 0.66 + aa, rw.x));
      p3 *= 1.0 - 0.45 * smoothstep(0.10, 0.0, 0.61 - rw.x) * step(rw.x, 0.61); // Rinne
      pave = smoothstep(1.02, 0.96, rw.x);
      c = mix(c, p3, pave); r = mix(r, rw.x < 0.6 ? 0.72 : 0.85, pave);
    } else {
      float k = smoothstep(0.80, 0.52, rw.x + (fine.a - 0.5) * 0.38 + (mid.a - 0.5) * 0.3);
      float rut = smoothstep(0.13, 0.03, abs(rw.x - 0.33));
      vec3 lane = road * mix(1.0, 0.70, rut);
      lane = mix(lane, grass * 1.05, green * smoothstep(0.17, 0.05, rw.x + (fine.r - 0.5) * 0.12) * 0.75);
      c = mix(c, lane, k); rd = max(rd, k);
    }
  }
  rd = max(rd, pave);
  c *= 1.0 - mk.b * 0.55; // Bodenschatten an Hauswänden
  // Nässe am Ufer und unter Wasser
  float wet = 1.0 - smoothstep(0.1, 2.4, above + (mid.a - 0.5) * 1.2);
  c *= mix(1.0, 0.50, wet);
  r = mix(r, 0.36, wet * smoothstep(-1.0, 0.2, above));
  // Schnee
  float sn = smoothstep(0.45, 0.62, uSnow * (0.55 + 0.45 * smoothstep(-34.0, 24.0, m)) + (gn - 0.5) * 0.7 - steep * 1.1 - rd * 0.25 - pave * smoothstep(0.98, 0.55, rw.x) * 0.5);
  sn = max(sn, smoothstep(38.0, 56.0, m + gn * 14.0) * (1.0 - smoothstep(0.28, 0.5, steep)) * 0.92);
  sn *= smoothstep(0.6, 2.2, above);
  c = mix(c, vec3(0.86,0.89,0.94), sn);
  r = mix(r, 0.72, sn);
  // Parzellenansicht
  if (uOverlay > 0.0 && uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0) {
    vec4 pc = texture2D(uParcels, uv);
    c = mix(c, pc.rgb, pc.a * uOverlay);
  }
  Ground g; g.c = c; g.rough = r;
  g.pave = pave * (1.0 - sn * 0.8);
  // Wolkenschatten ziehen über das Land
  float cl = det(w.xz * 0.0028 + uClock * vec2(0.0011, 0.0006)).r * 0.65 + det(w.xz * 0.0061 - uClock * vec2(0.0004, 0.0009)).a * 0.35;
  g.c *= 1.0 - 0.26 * smoothstep(0.50, 0.64, cl);
  g.green = green * (1.0 - sn); g.rock = rocky * (1.0 - pave); g.flatter = (1.0 - rd * 0.55) * (1.0 - sn * 0.75);
  return g;
}
float relief(vec3 w, vec3 n, Ground g){
  vec4 f = det(w.xz * 0.21), m = det(w.xz * 0.045 + 0.3);
  float soft = mix(f.g * 0.22 + m.g * 0.55 + f.a * 0.35, f.r * 0.8 + m.r * 1.3, g.green);
  if (g.pave > 0.02) { vec2 q = roadAt(w.xz); float st = q.x < 0.6 ? texture2D(uCobble, w.xz * 1.5).g * 0.11 : q.x < 0.66 ? 0.5 : 0.44; soft = mix(soft, st, g.pave); return soft * mix(g.flatter, 1.0, g.pave); }
  soft += mix(lum(texture2D(uSand, w.xz * 0.30).rgb) * 0.9, lum(texture2D(uGrass, w.xz * 0.36).rgb) * 1.1, g.green);
  if (g.rock < 0.02) return soft * g.flatter;
  vec3 aw = abs(n); aw /= aw.x + aw.y + aw.z;
  float k = det(w.zy * 0.06).b * aw.x + det(w.xz * 0.06).b * aw.y + det(w.xy * 0.06).b * aw.z;
  float k2 = det(w.zy * 0.24 + 0.5).b * aw.x + det(w.xz * 0.24).b * aw.y + det(w.xy * 0.24 + 0.2).b * aw.z;
  return mix(soft, k * 7.0 + k2 * 1.4 + lum(rockPic(w, aw)) * 1.1, g.rock) * g.flatter;
}`;

export class Terrain {
  group = new THREE.Group();
  mesh: THREE.Mesh;
  heights: Float32Array;
  private base: Float32Array;
  heightTex: THREE.DataTexture;
  outerTex: THREE.DataTexture;
  uniforms: Record<string, THREE.IUniform>;
  private mask: HTMLCanvasElement;
  private maskTex: THREE.CanvasTexture;
  private roadTex = new THREE.DataTexture(new Uint8Array(N * N * 4), N, N, THREE.RGBAFormat);
  private parcelCanvas: HTMLCanvasElement;
  private parcelTex: THREE.CanvasTexture;
  readonly bounds = { inner: new THREE.Vector4(wx(X0), wx(Z0), (X1 - X0) * TILE, (Z1 - Z0) * TILE), outer: new THREE.Vector4(wx(OX0), wx(OZ0), (OX1 - OX0) * TILE, (OZ1 - OZ0) * TILE) };

  constructor(readonly seed: number) {
    this.base = new Float32Array(W * H);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) this.base[j * W + i] = heightAt(X0 + i * STEP, Z0 + j * STEP, seed) * M;
    this.heights = this.base.slice();
    const canvas = (s: number) => { const c = document.createElement('canvas'); c.width = c.height = s; return c; };
    this.mask = canvas(MASK);
    this.maskTex = new THREE.CanvasTexture(this.mask);
    this.maskTex.flipY = false; this.maskTex.anisotropy = 8;
    this.parcelCanvas = canvas(MASK);
    this.parcelTex = new THREE.CanvasTexture(this.parcelCanvas);
    this.parcelTex.flipY = false; this.parcelTex.colorSpace = THREE.SRGBColorSpace; this.parcelTex.anisotropy = 8;
    this.uniforms = {
      uDetail: { value: terrainDetail() }, uMask: { value: this.maskTex }, uParcels: { value: this.parcelTex }, uRoads: { value: this.roadTex }, uCobble: { value: photo('pflaster', cobble).map },
      uGrass: { value: groundPhoto('gras') }, uSand: { value: groundPhoto('sand') }, uRock: { value: groundPhoto('fels') }, uEarth: { value: groundPhoto('erde') }, uClock: { value: 0 },
      uSea: { value: -38 }, uSnow: { value: 0 }, uAutumn: { value: 0 }, uOverlay: { value: 0 }, uYear: { value: 0 },
    };
    const mat = this.material();
    this.mesh = new THREE.Mesh(grid(W, H, X0, Z0, STEP, this.heights), mat);
    this.mesh.receiveShadow = true;
    this.mesh.castShadow = true;
    const outer = new Float32Array(OW * OH);
    for (let j = 0; j < OH; j++) for (let i = 0; i < OW; i++) outer[j * OW + i] = heightAt(OX0 + i * OSTEP, OZ0 + j * OSTEP, seed) * M;
    const skip = (i: number, j: number) => {
      const x = OX0 + i * OSTEP, z = OZ0 + j * OSTEP;
      return x >= X0 && x + OSTEP <= X1 && z >= Z0 && z + OSTEP <= Z1;
    };
    const far = new THREE.Mesh(grid(OW, OH, OX0, OZ0, OSTEP, outer, skip), mat);
    far.position.y = -0.25;
    far.receiveShadow = true;
    this.group.add(this.mesh, far);
    this.heightTex = heightTexture(this.heights, W, H);
    this.outerTex = heightTexture(outer, OW, OH);
  }

  private material(): THREE.MeshStandardMaterial {
    const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, envMapIntensity: 0.55 });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.uniforms);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vN;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.0)).xyz; vN = normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vN;\n${COMMON}`)
        .replace('#include <map_fragment>', 'Ground gr = ground(vW, normalize(vN));\ndiffuseColor.rgb = gr.c;')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gr.rough;')
        .replace('#include <normal_fragment_maps>', /* glsl */ `
          vec3 gn0 = normalize(vN); float e = 0.05 + length(vViewPosition) * 0.0009;
          float h0 = relief(vW, gn0, gr), hx = relief(vW + vec3(e, 0.0, 0.0), gn0, gr), hz = relief(vW + vec3(0.0, 0.0, e), gn0, gr), hy = relief(vW + vec3(0.0, e, 0.0), gn0, gr);
          vec3 grad = vec3(hx - h0, (hy - h0) * gr.rock, hz - h0) / e;
          grad -= gn0 * dot(grad, gn0);
          normal = normalize((viewMatrix * vec4(normalize(gn0 - grad * 0.11), 0.0)).xyz);`);
    };
    return m;
  }

  /** Geländehöhe in Welteinheiten nach dem Einebnen der Bauplätze. */
  y(x: number, z: number): number {
    const fx = (tx(x) - X0) / STEP, fz = (tx(z) - Z0) / STEP;
    const i = Math.max(0, Math.min(W - 2, Math.floor(fx))), j = Math.max(0, Math.min(H - 2, Math.floor(fz)));
    const u = Math.max(0, Math.min(1, fx - i)), v = Math.max(0, Math.min(1, fz - j)), h = this.heights, k = j * W + i;
    return (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + W] * (1 - u) + h[k + W + 1] * u) * v;
  }

  /** Bauplätze einebnen, Wege und Höfe malen. */
  applyBuildings(s: GameState) {
    const h = this.heights;
    h.set(this.base);
    const wsum = new Float32Array(W * H), hsum = new Float32Array(W * H);
    const R = 1.7;
    for (const b of s.buildings) {
      const n = BUILDINGS[b.kind].size, level = meanHeight(s, b.x, b.z, n) * M;
      const i0 = Math.max(0, Math.floor((b.x - R - X0) / STEP)), i1 = Math.min(W - 1, Math.ceil((b.x + n + R - X0) / STEP));
      const j0 = Math.max(0, Math.floor((b.z - R - Z0) / STEP)), j1 = Math.min(H - 1, Math.ceil((b.z + n + R - Z0) / STEP));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = X0 + i * STEP, z = Z0 + j * STEP;
        const d = Math.hypot(Math.max(b.x - x, 0, x - b.x - n), Math.max(b.z - z, 0, z - b.z - n));
        const w = d <= 0.01 ? 1000 : 1 - smooth(0, R, d);
        if (w <= 0) continue;
        wsum[j * W + i] += w; hsum[j * W + i] += w * level;
      }
    }
    for (let k = 0; k < h.length; k++) if (wsum[k] > 0) { const t = Math.min(1, wsum[k]); h[k] += (hsum[k] / wsum[k] - h[k]) * t; }
    const p = this.mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let k = 0; k < h.length; k++) p.setY(k, h[k]);
    p.needsUpdate = true;
    this.mesh.geometry.computeVertexNormals();
    updateHeightTexture(this.heightTex, h);
    this.paint(s);
  }
  private paint(s: GameState) {
    const g = this.mask.getContext('2d')!, k = MASK / N;
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#000'; g.fillRect(0, 0, MASK, MASK);
    g.globalCompositeOperation = 'lighter';
    g.filter = 'blur(3px)';
    g.fillStyle = 'rgb(0,235,0)';
    for (const b of s.buildings) { const n = BUILDINGS[b.kind].size; if (b.kind !== 'park' && b.kind !== 'forst') g.fillRect(b.x * k + 1, b.z * k + 1, n * k - 2, n * k - 2); }
    g.fillStyle = 'rgb(0,0,120)';
    for (const b of s.buildings) { const n = BUILDINGS[b.kind].size; if (n <= 2 || b.kind === 'rathaus' || b.kind === 'akademie') g.fillRect((b.x + 0.35) * k, (b.z + 0.35) * k, (n - 0.7) * k, (n - 0.7) * k); }
    const set = new Set(s.roads);
    g.filter = 'blur(1px)';
    g.strokeStyle = 'rgb(255,0,0)'; g.lineWidth = k * 0.56; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath();
    const net = buildNet(s), px = this.roadTex.image.data as unknown as Uint8Array; px.fill(0);
    for (const t of net.tiles) { px[t * 4] = 16 + net.conn[t]; px[t * 4 + 1] = net.paved[t] * 255; }
    this.roadTex.needsUpdate = true;
    const c = (t: number) => [((t % N) + 0.5) * k, (Math.floor(t / N) + 0.5) * k] as const;
    // Zufahrten
    for (const b of s.buildings) {
      const n = BUILDINGS[b.kind].size, door = doorTile(s, b.x, b.z, n, set);
      if (!door) continue;
      const cx = (b.x + n / 2) * k, cz = (b.z + n / 2) * k, [x, y] = c(door.t);
      g.moveTo(x, y); g.lineTo(x + (cx - x) * 0.45, y + (cz - y) * 0.45);
    }
    g.stroke();
    g.filter = 'none';
    this.maskTex.needsUpdate = true;
  }
  paintParcels(s: GameState, selected: number | null) {
    const w = getWorld(s.seed), g = this.parcelCanvas.getContext('2d')!, k = MASK / N;
    g.clearRect(0, 0, MASK, MASK);
    for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
      const p = w.parcelOf[z * N + x];
      if (p < 0) continue;
      const o = s.parcels[p].owner, open = !o && canAuctionFast(s, p);
      const col = o === 'player' ? '#f2c14e' : o ? PARTIES[o].color : open ? '#ffffff' : '#26343c';
      g.globalAlpha = p === selected ? 0.62 : o ? 0.34 : open ? 0.22 : 0.3;
      g.fillStyle = col;
      g.fillRect(x * k, z * k, k, k);
    }
    g.globalAlpha = 1;
    g.fillStyle = '#fff8e2';
    for (let z = 0; z < N - 1; z++) for (let x = 0; x < N - 1; x++) {
      const p = w.parcelOf[z * N + x];
      if (p !== w.parcelOf[z * N + x + 1]) g.fillRect((x + 1) * k - 1, z * k, 2, k);
      if (p !== w.parcelOf[(z + 1) * N + x]) g.fillRect(x * k, (z + 1) * k - 1, k, 2);
    }
    this.parcelTex.needsUpdate = true;
  }
  dispose() {
    this.group.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
    (this.mesh.material as THREE.Material).dispose();
    for (const t of [this.heightTex, this.outerTex, this.maskTex, this.parcelTex, this.roadTex, this.uniforms.uCobble.value as THREE.Texture]) t.dispose();
  }
}
const canAuctionFast = (s: GameState, p: number) => canAuction(s, p).ok && DRY_SHARE > 0;

/** Wegfeld direkt am Gebäude und die Seite (0 Süd, 1 Ost, 2 Nord, 3 West). */
export function doorTile(s: GameState, x: number, z: number, n: number, roads = new Set(s.roads)): { t: number; side: number } | null {
  const mid = Array.from({ length: n }, (_, i) => i).sort((a, b) => Math.abs(a - (n - 1) / 2) - Math.abs(b - (n - 1) / 2));
  for (const i of mid) if (roads.has((z + n) * N + x + i)) return { t: (z + n) * N + x + i, side: 0 };
  for (const i of mid) if (roads.has((z + i) * N + x + n)) return { t: (z + i) * N + x + n, side: 1 };
  for (const i of mid) if (z > 0 && roads.has((z - 1) * N + x + i)) return { t: (z - 1) * N + x + i, side: 2 };
  for (const i of mid) if (x > 0 && roads.has((z + i) * N + x - 1)) return { t: (z + i) * N + x - 1, side: 3 };
  return null;
}

function grid(w: number, h: number, x0: number, z0: number, step: number, heights: Float32Array, skip?: (i: number, j: number) => boolean): THREE.BufferGeometry {
  const pos = new Float32Array(w * h * 3), idx: number[] = [];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const k = j * w + i;
    pos[k * 3] = (x0 + i * step - HALF) * TILE; pos[k * 3 + 1] = heights[k]; pos[k * 3 + 2] = (z0 + j * step - HALF) * TILE;
    if (i < w - 1 && j < h - 1 && !skip?.(i, j)) idx.push(k, k + w, k + 1, k + 1, k + w, k + w + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
function heightTexture(h: Float32Array, w: number, hh: number): THREE.DataTexture {
  const d = new Uint16Array(w * hh);
  const t = new THREE.DataTexture(d, w, hh, THREE.RedFormat, THREE.HalfFloatType);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  updateHeightTexture(t, h);
  return t;
}
function updateHeightTexture(t: THREE.DataTexture, h: Float32Array) {
  const d = t.image.data as unknown as Uint16Array;
  for (let i = 0; i < h.length; i++) d[i] = THREE.DataUtils.toHalfFloat(h[i]);
  t.needsUpdate = true;
}
