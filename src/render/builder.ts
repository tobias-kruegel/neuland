import * as THREE from 'three';
import * as T from './textures';

export type Mat = 'putz' | 'ziegel' | 'dach' | 'holz' | 'beton' | 'metall' | 'glas' | 'farbe' | 'pflaster' | 'salz' | 'wasser' | 'korn' | 'laub' | 'nadel' | 'stoff' | 'lack' | 'fahne' | 'gras';
const TILE_SIZE: Record<Mat, number> = { putz: 3, ziegel: 1.0, dach: 1.1, holz: 1.5, beton: 7, metall: 2, glas: 1, farbe: 1, pflaster: 1.6, salz: 2, wasser: 2, korn: 1, laub: 1, nadel: 1, stoff: 2, lack: 1, fahne: 1, gras: 1 };
/** Gemeinsame Uhr für alles, was sich im Wind bewegt. */
export const WIND: { time: THREE.IUniform<number>; force: THREE.IUniform<number>; snow: THREE.IUniform<number> } = { time: { value: 0 }, force: { value: 1 }, snow: { value: 0 } };

let mats: Record<Mat, THREE.Material> | null = null;
export function materials(): Record<Mat, THREE.Material> {
  if (mats) return mats;
  const std = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0, envMapIntensity: 0.6, ...p });
  // Schnee bleibt auf allem liegen, was nach oben zeigt
  const snowy = (m: THREE.MeshStandardMaterial) => { m.onBeforeCompile = snow; m.customProgramCacheKey = () => 'schnee'; return m; };
  const leaf = (kind: 'laub' | 'nadel' | 'korn' | 'gras') => {
    const m = std({ map: T.foliage(kind), alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.95, envMapIntensity: 0.35 });
    // Blätter behalten die nach außen gerichtete Normale auch auf der Rückseite
    m.onBeforeCompile = (s) => { wind(s, kind === 'korn' || kind === 'gras' ? SWAY.halm : SWAY.krone); snow(s); s.fragmentShader = s.fragmentShader.replace('float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;', 'float faceDirection = 1.0;').replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); };
    m.customProgramCacheKey = () => 'blatt-' + (kind === 'korn' || kind === 'gras');
    return m;
  };
  mats = {
    putz: std({ ...T.plaster(), roughness: 0.92 }), ziegel: std({ ...T.brick(), roughness: 0.9 }), dach: snowy(std({ ...T.roofTiles(), roughness: 0.78 })),
    holz: snowy(std({ ...T.planks(), roughness: 0.88 })), beton: snowy(std({ ...T.concrete(), roughness: 0.93 })), metall: std({ ...T.metal(), roughness: 0.52, metalness: 0.55, envMapIntensity: 0.9 }),
    glas: std({ color: 0x2a3a44, roughness: 0.06, metalness: 0.35, envMapIntensity: 1.5 }), farbe: std({ roughness: 0.6 }), pflaster: snowy(std({ ...T.cobble(), roughness: 0.88 })),
    salz: std({ color: 0xf2efe8, roughness: 0.65, ...{ normalMap: T.plaster().normalMap } }), wasser: std({ color: 0x5f8c92, roughness: 0.05, metalness: 0.25, envMapIntensity: 1.3 }),
    korn: leaf('korn'), laub: leaf('laub'), nadel: leaf('nadel'), stoff: std({ roughness: 0.7, side: THREE.DoubleSide }),
    lack: std({ roughness: 0.28, metalness: 0.15, envMapIntensity: 1.1 }), fahne: flag(std({ roughness: 0.8, side: THREE.DoubleSide })), gras: leaf('gras'),
  };
  return mats;
}

const SWAY = {
  krone: 'float sw = max(0.0, transformed.y - 0.35); transformed.x += (sin(uWind * 1.3 + wp.x * 0.35 + wp.z * 0.2) * 0.022 + sin(uWind * 3.7 + transformed.x * 5.0 + transformed.y * 4.0 + wp.x) * 0.012) * sw * uForce; transformed.z += cos(uWind * 1.1 + wp.z * 0.4 + transformed.y * 3.0) * 0.014 * sw * uForce;',
  halm: 'float sw = max(0.0, transformed.y); transformed.x += (sin(uWind * 1.6 + (wp.x + transformed.x) * 0.55 + (wp.z + transformed.z) * 0.3) * 0.16 + sin(uWind * 4.3 + transformed.x * 3.0 + wp.x * 2.0) * 0.05) * sw * uForce;',
};
/** Verformt ein Material im Wind; `wp` ist der Standort des einzelnen Stücks. */
function wind(s: THREE.WebGLProgramParametersWithUniforms, code: string) {
  s.uniforms.uWind = WIND.time; s.uniforms.uForce = WIND.force;
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uWind, uForce;').replace('#include <begin_vertex>', `#include <begin_vertex>
    #ifdef USE_INSTANCING
      vec3 wp = instanceMatrix[3].xyz;
    #else
      vec3 wp = modelMatrix[3].xyz;
    #endif
    ${code}`);
}
function snow(s: THREE.WebGLProgramParametersWithUniforms) {
  s.uniforms.uFrost = WIND.snow;
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uFrost;').replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
    float frost = uFrost * smoothstep(0.35, 0.72, inverseTransformDirection(normal, viewMatrix).y) * 0.9;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.84, 0.87, 0.92), frost);`);
}
function flag(m: THREE.MeshStandardMaterial) {
  // uv.x läuft vom Mast (0) zum freien Ende (1)
  m.onBeforeCompile = (s) => { wind(s, 'float fl = uv.x; transformed += normal * sin(uWind * 5.0 - fl * 7.0 + wp.x) * 0.075 * fl; transformed.y -= fl * fl * 0.05;'); };
  m.customProgramCacheKey = () => 'fahne';
  return m;
}

interface Buf { p: number[]; n: number[]; uv: number[]; c: number[]; i: number[] }
const V = THREE.Vector3;
export type Col = [number, number, number];
export const hex = (h: number): Col => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const WHITE: Col = [1, 1, 1];

/** Kleiner Baukasten für Gebäudeformen. y = 0 ist der Boden, +z zeigt zur Straße. */
export class Builder {
  bufs = new Map<Mat, Buf>();
  private m = new THREE.Matrix4();
  /** Abdunklung in Bodennähe und unter Traufen */
  ao = true;
  private buf(m: Mat): Buf { let b = this.bufs.get(m); if (!b) this.bufs.set(m, (b = { p: [], n: [], uv: [], c: [], i: [] })); return b; }
  at(x: number, y: number, z: number, ry = 0, f: () => void = () => {}): this {
    const keep = this.m.clone();
    this.m.multiply(new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z));
    f(); this.m = keep; return this;
  }
  tilt(x: number, y: number, z: number, e: THREE.Euler, f: () => void): this {
    const keep = this.m.clone();
    this.m.multiply(new THREE.Matrix4().makeRotationFromEuler(e).setPosition(x, y, z));
    f(); this.m = keep; return this;
  }
  /** Viereck gegen den Uhrzeigersinn von außen gesehen. */
  quad(mat: Mat, a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, col: Col = WHITE, uv?: number[], normal?: THREE.Vector3) {
    const q = this.buf(mat), s = TILE_SIZE[mat], base = q.p.length / 3;
    const n = normal ?? new V().subVectors(b, a).cross(new V().subVectors(d, a)).normalize();
    const u = new V().subVectors(b, a), ul = u.length(), vl = new V().subVectors(d, a).length();
    const cd = new V().subVectors(c, d), off = new V().subVectors(d, a).dot(u.clone().normalize());
    const uvs = uv ?? [0, 0, ul / s, 0, (off + cd.length()) / s, vl / s, off / s, vl / s];
    const nn = n.clone().transformDirection(this.m);
    [a, b, c, d].forEach((v, k) => {
      const w = v.clone().applyMatrix4(this.m);
      const shade = this.ao ? 0.66 + 0.34 * Math.min(1, Math.max(0, w.y + 0.05) / 0.8) : 1;
      q.p.push(w.x, w.y, w.z); q.n.push(nn.x, nn.y, nn.z); q.uv.push(uvs[k * 2], uvs[k * 2 + 1]); q.c.push(col[0] * shade, col[1] * shade, col[2] * shade);
    });
    q.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  tri(mat: Mat, a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, col: Col = WHITE) { this.quad(mat, a, b, c, c, col); }
  /** Quader, Mitte unten bei (x,y,z). */
  box(mat: Mat, x: number, y: number, z: number, w: number, h: number, d: number, col: Col = WHITE, top = true): this {
    const X = w / 2, Z = d / 2, p = (i: number, j: number, k: number) => new V(x + i * X, y + j * h, z + k * Z);
    this.quad(mat, p(-1, 0, 1), p(1, 0, 1), p(1, 1, 1), p(-1, 1, 1), col);
    this.quad(mat, p(1, 0, -1), p(-1, 0, -1), p(-1, 1, -1), p(1, 1, -1), col);
    this.quad(mat, p(1, 0, 1), p(1, 0, -1), p(1, 1, -1), p(1, 1, 1), col);
    this.quad(mat, p(-1, 0, -1), p(-1, 0, 1), p(-1, 1, 1), p(-1, 1, -1), col);
    if (top) this.quad(mat, p(-1, 1, 1), p(1, 1, 1), p(1, 1, -1), p(-1, 1, -1), col);
    if (y > 0.3) this.quad(mat, p(-1, 0, -1), p(1, 0, -1), p(1, 0, 1), p(-1, 0, 1), col);
    return this;
  }
  /** Satteldach, First entlang x. */
  gable(x: number, y: number, z: number, w: number, d: number, h: number, col: Col, wall: Mat = 'putz', wallCol: Col = WHITE, over = 0.16): this {
    const X = w / 2, Z = d / 2, sl = h / Z, Y0 = y - over * sl, O = Z + over, XO = X + over * 0.8, t = 0.09;
    const v = (a: number, b: number, c: number) => new V(x + a, b, z + c);
    this.quad('dach', v(-XO, Y0 + t, O), v(XO, Y0 + t, O), v(XO, y + h + t, 0), v(-XO, y + h + t, 0), col);
    this.quad('dach', v(XO, Y0 + t, -O), v(-XO, Y0 + t, -O), v(-XO, y + h + t, 0), v(XO, y + h + t, 0), col);
    const edge: Col = [0.42, 0.36, 0.3];
    for (const s of [1, -1]) {
      this.quad('holz', ...(s > 0 ? [v(XO, Y0, O), v(XO, y + h, 0), v(XO, y + h + t, 0), v(XO, Y0 + t, O)] : [v(-XO, y + h, 0), v(-XO, Y0, O), v(-XO, Y0 + t, O), v(-XO, y + h + t, 0)]) as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3], edge);
      this.quad('holz', ...(s > 0 ? [v(XO, y + h, 0), v(XO, Y0, -O), v(XO, Y0 + t, -O), v(XO, y + h + t, 0)] : [v(-XO, Y0, -O), v(-XO, y + h, 0), v(-XO, y + h + t, 0), v(-XO, Y0 + t, -O)]) as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3], edge);
    }
    this.quad('holz', v(-XO, Y0, O), v(XO, Y0, O), v(XO, Y0 + t, O), v(-XO, Y0 + t, O), edge);
    this.quad('holz', v(XO, Y0, -O), v(-XO, Y0, -O), v(-XO, Y0 + t, -O), v(XO, Y0 + t, -O), edge);
    this.quad('dach', v(-XO, Y0, -O), v(XO, Y0, -O), v(XO, Y0, O), v(-XO, Y0, O), [0.2, 0.17, 0.15]);
    this.tri(wall, v(X, y, Z), v(X, y, -Z), v(X, y + h, 0), wallCol);
    this.tri(wall, v(-X, y, -Z), v(-X, y, Z), v(-X, y + h, 0), wallCol);
    this.box('dach', x, y + h + t - 0.02, z, XO * 2, 0.05, 0.1, [col[0] * 0.8, col[1] * 0.8, col[2] * 0.8]);
    return this;
  }
  /** Walmdach. */
  hip(x: number, y: number, z: number, w: number, d: number, h: number, col: Col, over = 0.18): this {
    const X = w / 2 + over, Z = d / 2 + over, r = Math.max(0, X - Z), v = (a: number, b: number, c: number) => new V(x + a, y + b, z + c);
    const rz = Math.max(0, Z - X), A = r > 0 || rz === 0 ? [v(-r, h, 0), v(r, h, 0)] : [v(0, h, rz), v(0, h, -rz)];
    this.box('holz', x, y - 0.06, z, X * 2, 0.08, Z * 2, [0.75, 0.7, 0.62]);
    if (rz === 0) {
      this.quad('dach', v(-X, 0, Z), v(X, 0, Z), A[1], A[0], col); this.quad('dach', v(X, 0, -Z), v(-X, 0, -Z), A[0], A[1], col);
      this.tri('dach', v(X, 0, Z), v(X, 0, -Z), A[1], col); this.tri('dach', v(-X, 0, -Z), v(-X, 0, Z), A[0], col);
    } else {
      this.quad('dach', v(X, 0, Z), v(X, 0, -Z), A[1], A[0], col); this.quad('dach', v(-X, 0, -Z), v(-X, 0, Z), A[0], A[1], col);
      this.tri('dach', v(-X, 0, Z), v(X, 0, Z), A[0], col); this.tri('dach', v(X, 0, -Z), v(-X, 0, -Z), A[1], col);
    }
    return this;
  }
  /** Rotationskörper aus Profilpunkten [Radius, Höhe]. */
  lathe(mat: Mat, x: number, y: number, z: number, prof: [number, number][], seg = 14, col: Col = WHITE): this {
    for (let i = 0; i < prof.length - 1; i++) {
      const [r0, h0] = prof[i], [r1, h1] = prof[i + 1];
      for (let k = 0; k < seg; k++) {
        const a = (k / seg) * Math.PI * 2, b = ((k + 1) / seg) * Math.PI * 2;
        const p = (r: number, h: number, t: number) => new V(x + Math.sin(t) * r, y + h, z + Math.cos(t) * r);
        const s = TILE_SIZE[mat], C = Math.max(r0, r1) * Math.PI * 2, ln = Math.hypot(r1 - r0, h1 - h0);
        this.smooth(mat, [p(r0, h0, a), p(r0, h0, b), p(r1, h1, b), p(r1, h1, a)], [a, b, b, a], (r0 - r1) / (ln || 1), (h1 - h0) / (ln || 1), col,
          [(k / seg) * C / s, h0 / s, ((k + 1) / seg) * C / s, h0 / s, ((k + 1) / seg) * C / s, (h0 + ln) / s, (k / seg) * C / s, (h0 + ln) / s]);
      }
    }
    return this;
  }
  private smooth(mat: Mat, v: THREE.Vector3[], ang: number[], ny: number, nr: number, col: Col, uv: number[]) {
    const q = this.buf(mat), base = q.p.length / 3;
    v.forEach((p, k) => {
      const w = p.clone().applyMatrix4(this.m), n = new V(Math.sin(ang[k]) * nr, ny, Math.cos(ang[k]) * nr).transformDirection(this.m);
      const shade = this.ao ? 0.7 + 0.3 * Math.min(1, Math.max(0, w.y) / 0.8) : 1;
      q.p.push(w.x, w.y, w.z); q.n.push(n.x, n.y, n.z); q.uv.push(uv[k * 2], uv[k * 2 + 1]); q.c.push(col[0] * shade, col[1] * shade, col[2] * shade);
    });
    q.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  cyl(mat: Mat, x: number, y: number, z: number, r: number, h: number, col: Col = WHITE, seg = 12, r2 = r): this {
    return this.lathe(mat, x, y, z, [[r, 0], [r2, h], [0, h]], seg, col);
  }
  /** Stab zwischen zwei Punkten. */
  bar(mat: Mat, a: THREE.Vector3, b: THREE.Vector3, t: number, col: Col = WHITE): this {
    const d = new V().subVectors(b, a), l = d.length(), keep = this.m.clone();
    const q = new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), d.normalize());
    this.m.multiply(new THREE.Matrix4().compose(a, q, new V(1, 1, 1)));
    const ao = this.ao; this.ao = false; this.box(mat, 0, 0, 0, t, l, t, col); this.ao = ao;
    this.m = keep; return this;
  }
  /** Seitenriss (z, y) gegen den Uhrzeigersinn, quer zur Fahrtrichtung ausgezogen. Fahrtrichtung ist +z. */
  profile(mat: Mat, pts: [number, number][], w: number, col: Col = WHITE, x = 0): this {
    const X = w / 2, v = (s: number, p: [number, number]) => new V(x + s * X, p[1], p[0]);
    pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; this.quad(mat, v(1, p), v(1, q), v(-1, q), v(-1, p), col); });
    for (let i = 1; i < pts.length - 1; i++) { this.tri(mat, v(-1, pts[0]), v(-1, pts[i]), v(-1, pts[i + 1]), col); this.tri(mat, v(1, pts[0]), v(1, pts[i + 1]), v(1, pts[i]), col); }
    return this;
  }
  /** Fahne an einem Mast; weht nach +x. */
  flag(x: number, y: number, z: number, h: number, w: number, ht: number, a: Col, c: Col): this {
    this.bar('metall', new V(x, y, z), new V(x, y + h, z), 0.035, [0.8, 0.8, 0.78]);
    const n = 6, ao = this.ao; this.ao = false;
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) {
      const u0 = i / n, u1 = (i + 1) / n, y0 = y + h - ht + (k * ht) / 3, y1 = y0 + ht / 3;
      this.quad('fahne', new V(x + u0 * w, y0, z), new V(x + u1 * w, y0, z), new V(x + u1 * w, y1, z), new V(x + u0 * w, y1, z), k === 1 ? c : a, [u0, 0, u1, 0, u1, 1, u0, 1]);
    }
    this.ao = ao; return this;
  }
  /** Fenster auf einer Wand; dir: 0 +z, 1 +x, 2 −z, 3 −x. */
  win(x: number, y: number, z: number, dir: number, w = 0.26, h = 0.42, frame: Col = [0.93, 0.91, 0.85], sill = true): this {
    return this.at(x, y, z, (dir * Math.PI) / 2, () => {
      const ao = this.ao; this.ao = false;
      this.box('farbe', 0, -0.03, 0.005, w + 0.09, h + 0.07, 0.05, frame);
      this.box('glas', 0, 0, 0.012, w, h, 0.05, [1, 1, 1]);
      this.box('farbe', 0, 0, 0.018, 0.022, h, 0.05, frame);
      this.box('farbe', 0, h * 0.62, 0.018, w, 0.022, 0.05, frame);
      if (sill) this.box('beton', 0, -0.07, 0.03, w + 0.14, 0.045, 0.11, [0.95, 0.93, 0.88]);
      this.ao = ao;
    });
  }
  door(x: number, z: number, dir: number, w = 0.34, h = 0.62, col: Col = hex(0x4a2f1e)): this {
    return this.at(x, 0, z, (dir * Math.PI) / 2, () => {
      this.box('farbe', 0, 0, 0.01, w + 0.12, h + 0.08, 0.05, [0.9, 0.87, 0.8]);
      this.box('holz', 0, 0, 0.025, w, h, 0.05, col);
      this.box('beton', 0, 0, 0.12, w + 0.2, 0.06, 0.24, [0.85, 0.83, 0.78]);
    });
  }
  /** Reihe von Fenstern an allen vier Seiten eines Quaders. */
  windows(x: number, z: number, w: number, d: number, floors: number[], nx: number, nz: number, ww = 0.26, wh = 0.42, skipDoor = true, frame?: Col): this {
    floors.forEach((y, f) => {
      for (let i = 0; i < nx; i++) {
        const px = x + ((i + 0.5) / nx - 0.5) * w * 0.94;
        if (!(skipDoor && f === 0 && nx % 2 === 1 && i === (nx - 1) / 2)) this.win(px, y, z + d / 2, 0, ww, wh, frame);
        this.win(px, y, z - d / 2, 2, ww, wh, frame);
      }
      for (let i = 0; i < nz; i++) {
        const pz = z + ((i + 0.5) / nz - 0.5) * d * 0.94;
        this.win(x + w / 2, y, pz, 1, ww, wh, frame); this.win(x - w / 2, y, pz, 3, ww, wh, frame);
      }
    });
    return this;
  }
  chimney(x: number, y: number, z: number, h: number, t = 0.2): this {
    this.box('ziegel', x, y, z, t, h, t); return this.box('beton', x, y + h, z, t + 0.07, 0.06, t + 0.07, [0.7, 0.68, 0.64]);
  }
  /** Karte mit Blattwerk. */
  card(mat: 'laub' | 'nadel' | 'korn' | 'gras', c: THREE.Vector3, right: THREE.Vector3, up: THREE.Vector3, n: THREE.Vector3, col: Col): this {
    const a = c.clone().sub(right).sub(up), b = c.clone().add(right).sub(up), d = c.clone().add(right).add(up), e = c.clone().sub(right).add(up);
    this.quad(mat, a, b, d, e, col, [0, 0, 1, 0, 1, 1, 0, 1], n); return this;
  }
  parts(): { mat: Mat; geo: THREE.BufferGeometry }[] {
    return [...this.bufs].map(([mat, b]) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3));
      g.setIndex(b.i); return { mat, geo: g };
    });
  }
  /** Einzelnes, nicht vervielfältigtes Objekt. */
  group(): THREE.Group {
    const g = new THREE.Group(), m = materials();
    for (const p of this.parts()) { const q = new THREE.Mesh(p.geo, m[p.mat]); q.castShadow = p.mat !== 'wasser'; q.receiveShadow = true; g.add(q); }
    return g;
  }
}
