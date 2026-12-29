/** Per Code erzeugte Muster: Bewuchs, Wasser, Geländeflecken und der Ersatz, falls eine Fototextur fehlt (photos.ts). */
import * as THREE from 'three';
import { hash2 } from '../sim/rng';

/** Kachelbares Rauschen. */
export function tnoise(x: number, y: number, period: number, seed: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const w = (n: number) => ((n % period) + period) % period;
  const a = hash2(w(xi), w(yi), seed), b = hash2(w(xi + 1), w(yi), seed), c = hash2(w(xi), w(yi + 1), seed), d = hash2(w(xi + 1), w(yi + 1), seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function tfbm(x: number, y: number, period: number, seed: number, oct = 5): number {
  let s = 0, a = 0.5, f = 1;
  for (let i = 0; i < oct; i++) { s += a * tnoise(x * f, y * f, period * f, seed + i * 31); a *= 0.5; f *= 2; }
  return s;
}
/** Vier Detailkanäle fürs Gelände: Gras, Sandrippel, Fels, feine Körnung. */
let detail: THREE.DataTexture | null = null;
export function terrainDetail(size = 512): THREE.DataTexture {
  if (detail) return detail;
  const d = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const u = x / size, v = y / size, i = (y * size + x) * 4;
      const grass = tfbm(u * 32, v * 32, 32, 3, 4) * 0.6 + tnoise(u * 128, v * 128, 128, 9) * 0.45;
      const warp = tfbm(u * 6, v * 6, 6, 21, 4);
      const ripple = 0.5 + 0.5 * Math.sin((v * 22 + warp * 3.2) * Math.PI * 2);
      const sand = ripple * 0.55 + tfbm(u * 24, v * 24, 24, 40, 4) * 0.5;
      const ridge = 1 - Math.abs(tfbm(u * 8, v * 8, 8, 61, 5) * 2 - 1);
      const rock = ridge * 0.7 + tfbm(u * 28, v * 28, 28, 77, 4) * 0.4;
      const grain = tfbm(u * 64, v * 64, 64, 90, 3) + hash2(x, y, 5) * 0.2;
      d[i] = Math.min(255, grass * 255); d[i + 1] = Math.min(255, sand * 255); d[i + 2] = Math.min(255, Math.pow(rock, 1.6) * 255); d[i + 3] = Math.min(255, grain * 255);
    }
  const t = new THREE.DataTexture(d, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return (detail = t);
}
/** Wellen: Normalen in RG, Schaummuster in B. */
export function waterNormals(size = 512): THREE.DataTexture {
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size;
    const a = 1 - Math.abs(tfbm(u * 6, v * 9, 3, 11, 1) * 2 - 1);
    h[y * size + x] = tfbm(u * 8, v * 8, 8, 13, 5) * 1.2 + (1 - Math.abs(tfbm(u * 14, v * 14, 14, 17, 4) * 2 - 1)) * 0.5 + a * 0;
  }
  const d = new Uint8Array(size * size * 4), at = (x: number, y: number) => h[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = (y * size + x) * 4, dx = (at(x + 1, y) - at(x - 1, y)) * 9, dy = (at(x, y + 1) - at(x, y - 1)) * 9;
    d[i] = Math.max(0, Math.min(255, 127.5 + dx * 127.5)); d[i + 1] = Math.max(0, Math.min(255, 127.5 + dy * 127.5));
    const c = tfbm((x / size) * 20, (y / size) * 20, 20, 71, 4);
    d[i + 2] = Math.min(255, Math.pow(1 - Math.abs(c * 2 - 0.95), 6) * 255); d[i + 3] = 255;
  }
  const t = new THREE.DataTexture(d, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}

type Px = (u: number, v: number, x: number, y: number) => [number, number, number, number]; // r,g,b 0..1, höhe
function surface(size: number, f: Px, bump: number): { map: THREE.Texture; normalMap: THREE.Texture } {
  const c = new Uint8Array(size * size * 4), h = new Float32Array(size * size), n = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const p = f(x / size, y / size, x, y), i = y * size + x;
    for (let k = 0; k < 3; k++) c[i * 4 + k] = Math.max(0, Math.min(255, p[k] * 255));
    c[i * 4 + 3] = 255; h[i] = p[3];
  }
  const at = (x: number, y: number) => h[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = (at(x - 1, y) - at(x + 1, y)) * bump, dy = (at(x, y - 1) - at(x, y + 1)) * bump, l = Math.hypot(dx, dy, 1), i = (y * size + x) * 4;
    n[i] = (dx / l * 0.5 + 0.5) * 255; n[i + 1] = (dy / l * 0.5 + 0.5) * 255; n[i + 2] = (1 / l * 0.5 + 0.5) * 255; n[i + 3] = 255;
  }
  const mk = (d: Uint8Array<ArrayBuffer>, srgb: boolean) => {
    const t = new THREE.DataTexture(d, size, size, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
    return t;
  };
  return { map: mk(c, true), normalMap: mk(n, false) };
}
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export const plaster = () => surface(256, (u, v) => {
  const n = tfbm(u * 8, v * 8, 8, 1, 5), s = tfbm(u * 16, v * 3, 16, 4, 3), g = 0.8 + n * 0.22 - Math.max(0, s - 0.6) * 0.35;
  return [g, g * 0.985, g * 0.95, n * 0.6];
}, 2);
export const brick = () => surface(256, (u, v) => {
  const rows = 16, cols = 8, r = Math.floor(v * rows), off = r % 2 ? 0.5 : 0, cu = u * cols + off, c = Math.floor(cu) % cols;
  const fx = cu - Math.floor(cu), fy = v * rows - r, mortar = fx < 0.05 || fy < 0.12;
  const t = hash2(c, r, 3), n = tfbm(u * 32, v * 32, 32, 8, 3);
  if (mortar) return [0.62 + n * 0.1, 0.58 + n * 0.1, 0.52 + n * 0.1, 0];
  return [mix(0.5, 0.68, t) + n * 0.1 - 0.04, mix(0.24, 0.35, t) + n * 0.08 - 0.03, mix(0.17, 0.25, t) + n * 0.06 - 0.02, 0.6 + n * 0.3];
}, 2.4);
/** Dachpfannen; Grundton hell, Färbung über das Material. */
export const roofTiles = () => surface(256, (u, v) => {
  const rows = 12, cols = 14, r = Math.floor(v * rows), fy = v * rows - r, cu = u * cols + (r % 2) * 0.5, c = Math.floor(cu) % cols, fx = cu - Math.floor(cu);
  const curve = Math.sin(fx * Math.PI), t = hash2(c, r, 12), n = tfbm(u * 20, v * 20, 20, 31, 4);
  const shade = (0.66 + 0.24 * curve) * (0.72 + 0.28 * Math.min(1, fy * 5)) * mix(0.82, 1.12, t) * (0.85 + n * 0.3);
  return [shade, shade * 0.97, shade * 0.93, curve * 0.8 + (1 - fy) * 0.9];
}, 2.2);
export const planks = () => surface(256, (u, v) => {
  const cols = 10, c = Math.floor(u * cols), fx = u * cols - c, t = hash2(c, 0, 6), g = tfbm(u * 48, v * 4 + c * 7, 48, 14, 4), gap = fx < 0.06;
  const s = gap ? 0.3 : mix(0.68, 0.95, t) * (0.72 + g * 0.45);
  return [s, s * 0.94, s * 0.86, gap ? 0 : 0.7 + g * 0.3];
}, 2);
export const concrete = () => surface(512, (u, v) => {
  const n = tfbm(u * 6, v * 6, 6, 2, 6), st = Math.max(0, tfbm(u * 22, v * 2, 22, 5, 4) - 0.45), jx = Math.abs(((u * 4) % 1) - 0.5) > 0.492, jy = Math.abs(((v * 4) % 1) - 0.5) > 0.492;
  const s = 0.6 + n * 0.3 - st * 0.4 - (jx || jy ? 0.07 : 0);
  return [s, s * 0.985, s * 0.94, n * 0.5 + (jx || jy ? -0.4 : 0)];
}, 2);
export const metal = () => surface(256, (u, v) => {
  const r = Math.max(0, tfbm(u * 6, v * 6, 6, 8, 5) - 0.5) * 2, n = tfbm(u * 24, v * 24, 24, 3, 3), rib = 0.5 + 0.5 * Math.sin(u * Math.PI * 2 * 16), s = 0.66 + n * 0.22;
  return [mix(s, 0.5, r), mix(s, 0.32, r), mix(s, 0.2, r), rib * 0.35];
}, 2);
export const cobble = () => surface(256, (u, v) => {
  const G = 14; let a = 9, b = 9, id = 0;
  const x = u * G, y = v * G, xi = Math.floor(x), yi = Math.floor(y);
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = xi + i, cy = yi + j, w = (q: number) => ((q % G) + G) % G;
    const d = Math.hypot(cx + 0.2 + hash2(w(cx), w(cy), 1) * 0.6 - x, cy + 0.2 + hash2(w(cx), w(cy), 2) * 0.6 - y);
    if (d < a) { b = a; a = d; id = hash2(w(cx), w(cy), 7); } else if (d < b) b = d;
  }
  const e = Math.min(1, (b - a) * 5), s = mix(0.3, 0.55 + id * 0.25, e);
  return [s, s * 0.97, s * 0.9, e];
}, 2);

/** Laub- oder Nadelbüschel mit Transparenz. */
export function foliage(kind: 'laub' | 'nadel' | 'korn' | 'gras'): THREE.Texture {
  const S = kind === 'laub' || kind === 'nadel' ? 512 : 256, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  let k = 1;
  const r = () => hash2(k++, 17, kind.length * 13);
  if (kind === 'laub') {
    // Zweige, daran kleine Blätter in unregelmäßigen Büscheln; von hinten dunkel nach vorn hell
    const twigs = Array.from({ length: 26 }, () => { const a = r() * 6.283, d = 90 + r() * 140; return [Math.cos(a) * d, Math.sin(a) * d]; });
    g.strokeStyle = 'hsl(30 18% 16%)'; g.lineWidth = 3;
    for (const [x, y] of twigs) { g.beginPath(); g.moveTo(256, 256); g.quadraticCurveTo(256 + x * 0.5 + y * 0.12, 256 + y * 0.5 - x * 0.12, 256 + x * 0.92, 256 + y * 0.92); g.stroke(); }
    for (let i = 0; i < 1500; i++) {
      const [tx, ty] = twigs[Math.floor(r() * 26)], f = 0.12 + Math.sqrt(r()) * 0.88, x = 256 + tx * f + (r() - 0.5) * 52, y = 256 + ty * f + (r() - 0.5) * 52, l = 13 + (i / 1500) * 17 + r() * 13 - (y - 256) * 0.025;
      g.fillStyle = `hsl(${70 + r() * 28} ${24 + r() * 18}% ${l}%)`;
      g.save(); g.translate(x, y); g.rotate(r() * 6.28); g.beginPath(); g.ellipse(0, 0, 9 + r() * 5, 4 + r() * 2.5, 0, 0, 7); g.fill(); g.restore();
    }
  } else if (kind === 'nadel') {
    // Hauptast mit hängenden Seitenzweigen voller Nadeln
    g.strokeStyle = 'hsl(28 22% 17%)'; g.lineWidth = 5; g.beginPath(); g.moveTo(256, 20); g.lineTo(256, 505); g.stroke();
    for (let b = 0; b < 30; b++) {
      const side = b % 2 ? 1 : -1, y = 26 + b * 15, w = 236 * (0.22 + 0.78 * Math.min(1, b / 22)) * (0.75 + r() * 0.25);
      g.strokeStyle = 'hsl(28 20% 15%)'; g.lineWidth = 2; g.beginPath(); g.moveTo(256, y); g.lineTo(256 + side * w, y + w * 0.34); g.stroke();
      for (let i = 0; i < 105; i++) {
        const f = i / 105, x = 256 + side * w * f, yy = y + w * 0.34 * f, k = i % 2 ? 1 : -1, n = 11 + r() * 9;
        g.strokeStyle = `hsl(${104 + r() * 32} ${20 + r() * 16}% ${11 + r() * 15 + f * 6}%)`; g.lineWidth = 1.8;
        g.beginPath(); g.moveTo(x, yy); g.lineTo(x + side * n * 0.7, yy + k * n * 0.75 + 3); g.stroke();
      }
    }
  } else if (kind === 'gras') {
    for (let i = 0; i < 46; i++) {
      const x = 18 + r() * (S - 36), h = 90 + r() * 140, lean = (r() - 0.5) * 90, w = 5 + r() * 5;
      g.fillStyle = `hsl(${68 + r() * 26} ${30 + r() * 18}% ${50 + r() * 26}%)`;
      g.beginPath(); g.moveTo(x - w, S); g.quadraticCurveTo(x - w * 0.6 + lean * 0.2, S - h * 0.6, x + lean, S - h); g.quadraticCurveTo(x + w * 0.6 + lean * 0.2, S - h * 0.6, x + w, S); g.fill();
    }
  } else {
    for (let i = 0; i < 90; i++) {
      const x = r() * S, h = 150 + r() * 80;
      g.strokeStyle = `hsl(${42 + r() * 10} ${48 + r() * 18}% ${42 + r() * 20}%)`; g.lineWidth = 2;
      g.beginPath(); g.moveTo(x, S); g.quadraticCurveTo(x + 4, S - h * 0.6, x + (r() - 0.5) * 26, S - h); g.stroke();
      g.lineWidth = 6; g.beginPath(); g.moveTo(x + (r() - 0.5) * 20, S - h + 30); g.lineTo(x + (r() - 0.5) * 26, S - h); g.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
export function softSprite(): THREE.Texture {
  const S = 128, d = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const r = Math.hypot(x - 63.5, y - 63.5) / 64, n = tfbm(x / 18, y / 18, 64, 5, 4), a = Math.max(0, 1 - r) * (0.35 + n * 1.2);
    const i = (y * S + x) * 4; d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = Math.min(255, Math.pow(a, 1.4) * 255);
  }
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat);
  t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}
