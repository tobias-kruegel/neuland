/** Gestalt aller Gebäude, Bäume und Fahrzeuge. Eigene Entwürfe, vollständig aus Code. */
import * as THREE from 'three';
import { BUILDINGS, type BuildingKind } from '../sim/data';
import { hash2 } from '../sim/rng';
import { Builder, hex, type Col } from './builder';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const RED = hex(0xb0664c), RUST = hex(0x96573f), SLATE = hex(0x59646c), BROWN = hex(0x7d5a41), GREEN = hex(0x4f7a63), COPPER = hex(0x6fa18c);
const CREAM: Col = [1, 0.97, 0.89], STEEL = hex(0x8c9498), DARK = hex(0x3d3f40), TAR = hex(0x4a4038);

/** Drehendes Teil: Modell um den Ursprung, Lage am Gebäude, Achse, Winkel je Sekunde */
export interface Spin { b: Builder; at: [number, number, number]; axis: 'x' | 'z'; speed: number }
export interface Model { b: Builder; smoke: [number, number, number, number][]; height: number; spin?: Spin[] }
type Make = (b: Builder, smoke: [number, number, number, number][], v: number) => number;

function barrels(b: Builder, x: number, z: number, n = 3) {
  for (let i = 0; i < n; i++) b.cyl('holz', x + (i % 2) * 0.24, 0, z + Math.floor(i / 2) * 0.24, 0.1, 0.26, BROWN, 9);
}
function crates(b: Builder, x: number, z: number) {
  b.box('holz', x, 0, z, 0.32, 0.28, 0.3, [0.85, 0.7, 0.5]).box('holz', x + 0.34, 0, z + 0.05, 0.26, 0.24, 0.28, [0.8, 0.64, 0.45]).box('holz', x + 0.1, 0.28, z, 0.24, 0.22, 0.24, [0.9, 0.74, 0.52]);
}
function logs(b: Builder, x: number, z: number, l = 1.1) {
  for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) b.tilt(x - l / 2, 0.1 + r * 0.15, z + (i - (3 - r) / 2) * 0.18, new THREE.Euler(0, 0, -Math.PI / 2), () => b.cyl('holz', 0, 0, 0, 0.085, l, hex(0x8a6a48), 7));
}
function fence(b: Builder, r: number, gap = 0.6) {
  const c: Col = [0.78, 0.72, 0.62];
  for (const [ax, az, bx, bz] of [[-r, r, -gap, r], [gap, r, r, r], [r, r, r, -r], [r, -r, -r, -r], [-r, -r, -r, r]]) {
    b.bar('holz', V(ax, 0.2, az), V(bx, 0.2, bz), 0.035, c);
    const n = Math.max(2, Math.round(Math.hypot(bx - ax, bz - az) / 0.42));
    for (let i = 0; i <= n; i++) b.box('holz', ax + ((bx - ax) * i) / n, 0, az + ((bz - az) * i) / n, 0.045, 0.27, 0.045, c);
  }
}
function flowerBox(b: Builder, x: number, y: number, z: number, w: number) {
  b.box('holz', x, y, z, w, 0.06, 0.08, hex(0x5f4534)); const n = Math.max(2, Math.round(w / 0.12)), c = [0xb23a2c, 0xc98a92, 0xb23a2c, 0xe6dcc4];
  for (let i = 0; i < n; i++) { const q = x + ((i + 0.5) / n - 0.5) * w; leafTuft(b, q, y + 0.09, z, 0.075); for (let k = 0; k < 3; k++) b.box('farbe', q + (k - 1) * 0.035, y + 0.09 + (k % 2) * 0.03, z + 0.03, 0.022, 0.022, 0.022, hex(c[(i + k) % 4])); }
}
function shutters(b: Builder, x: number, y: number, z: number, w: number, h: number, c: Col) { for (const s of [-1, 1]) b.box('holz', x + s * (w / 2 + 0.11), y - 0.02, z, 0.12, h + 0.05, 0.035, c); }
function pipes(b: Builder, w: number, d: number, z: number, y: number) { for (const x of [-1, 1]) for (const k of [-1, 1]) b.box('metall', x * (w / 2 - 0.08), 0.1, z + k * (d / 2 + 0.03), 0.045, y - 0.12, 0.045, hex(0x7d8a86)); }
function leafTuft(b: Builder, x: number, y: number, z: number, r: number) { for (let k = 0; k < 5; k++) { const a = k * 1.26, n = V(Math.cos(a) * 0.7, 0.6, Math.sin(a) * 0.7).normalize(), q = n.clone().cross(V(0, 1, 0.1)).normalize(), u = q.clone().cross(n).normalize(); b.card('laub', V(x, y, z).addScaledVector(n, r * 0.3), q.multiplyScalar(r * 0.75), u.multiplyScalar(r * 0.75), n, [0.8, 0.8, 0.75]); } }
function hedge(b: Builder, x: number, z: number, l: number) { for (let i = 0; i <= Math.round(l / 0.17); i++) leafTuft(b, x - l / 2 + i * 0.17, 0.14, z, 0.2); }
/** Hoher gemauerter Schlot. */
function stack(b: Builder, s: [number, number, number, number][], x: number, z: number, h: number, r = 0.24) {
  b.box('ziegel', x, 0, z, r * 3, 0.5, r * 3).lathe('ziegel', x, 0.5, z, [[r, 0], [r * 0.68, h - 0.5], [r * 0.86, h - 0.42], [r * 0.86, h - 0.3], [r * 0.5, h - 0.3]], 14, [0.95, 0.9, 0.86]);
  s.push([x, h + 0.2, z, 1]);
}

const house: Record<number, Make> = {
  // Siedler: Holzhaus mit Schuppen
  0: (b, s, v) => {
    const w = 2.1, d = 1.6, y = 1.0, x = v === 1 ? 0.3 : -0.3;
    b.box('beton', x, 0, -0.1, w + 0.1, 0.12, d + 0.1, [0.75, 0.72, 0.68]).box('holz', x, 0.1, -0.1, w, y - 0.1, d, [0.95, 0.83, 0.66]);
    b.gable(x, y, -0.1, w, d, 0.85, v === 2 ? BROWN : RUST, 'holz', [0.9, 0.78, 0.6]);
    b.windows(x, -0.1, w, d, [0.4], 3, 1, 0.24, 0.34).door(x, 0.7, 0).chimney(x + 0.55, 1.2, -0.3, 0.75);
    s.push([x + 0.55, 2.05, -0.3, 0.45]);
    const sx = -x * 4.2;
    b.box('holz', sx, 0, -0.7, 0.85, 0.65, 0.9, [0.7, 0.58, 0.45]).gable(sx, 0.65, -0.7, 0.85, 0.9, 0.3, TAR, 'holz', [0.7, 0.58, 0.45], 0.08);
    logs(b, sx, 0.55, 0.7); fence(b, 1.8); return 2.2;
  },
  // Handwerker: verputztes Haus mit Gaube
  1: (b, s, v) => {
    const w = 2.5, d = 1.9, y = 1.55;
    b.box('ziegel', 0, 0, -0.2, w + 0.08, 0.28, d + 0.08).box('putz', 0, 0.28, -0.2, w, y - 0.28, d, CREAM);
    b.gable(0, y, -0.2, w, d, 1.15, v === 1 ? SLATE : RED, 'putz', CREAM, 0.2);
    b.windows(0, -0.2, w, d, [0.42, 1.0], 3, 2, 0.25, 0.36).door(0, 0.75, 0, 0.36, 0.7, hex(v === 2 ? 0x2f5a4a : 0x6a3524));
    b.win(w / 2, 1.75, -0.2, 1).win(-w / 2, 1.75, -0.2, 3);
    b.at(0, y + 0.18, 0.42, 0, () => { b.box('putz', 0, 0, 0, 0.62, 0.5, 0.6, CREAM).win(0, 0.1, 0.3, 0, 0.26, 0.3); });
    b.at(0, y + 0.68, 0.32, Math.PI / 2, () => b.gable(0, 0, 0, 0.9, 0.62, 0.26, v === 1 ? SLATE : RED, 'putz', CREAM, 0.07));
    b.chimney(0.8, 2.2, -0.45, 0.85, 0.24); s.push([0.8, 3.2, -0.45, 0.5]);
    b.box('pflaster', 0, 0, 1.3, 0.5, 0.03, 1.1); fence(b, 1.86); for (const x of [-0.79, 0.79]) { shutters(b, x, 0.42, 0.76, 0.25, 0.36, hex(v === 2 ? 0x2f5a4a : 0x6a3524)); flowerBox(b, x, 0.36, 0.79, 0.3); } hedge(b, -1.1, 1.62, 1.1); b.box('farbe', 1.1, 0, 1.45, 0.9, 0.05, 0.4, hex(0x4a3626)); for (let i = 0; i < 6; i++) b.lathe('farbe', 0.72 + i * 0.15, 0.05, 1.45 + (i % 2) * 0.12 - 0.06, [[0.05, 0], [0.055, 0.05], [0, 0.11]], 6, hex([0xc9402f, 0xe8b93c, 0xf2ead8][i % 3])); return 2.9;
  },
  // Bürger: zweieinhalb Geschosse mit Erker und Walmdach
  2: (b, s, v) => {
    const w = 2.8, d = 2.3, y = 2.3;
    b.box('beton', 0, 0, -0.15, w + 0.1, 0.35, d + 0.1, [0.92, 0.9, 0.84]).box(v === 1 ? 'ziegel' : 'putz', 0, 0.35, -0.15, w, y - 0.35, d, v === 1 ? [1, 1, 1] : CREAM);
    b.box('beton', 0, 1.27, -0.15, w + 0.08, 0.07, d + 0.08, [0.95, 0.93, 0.87]).box('beton', 0, y - 0.08, -0.15, w + 0.16, 0.1, d + 0.16, [0.95, 0.93, 0.87]);
    b.windows(0, -0.15, w, d, [0.58, 1.5], 5, 3, 0.26, 0.5).door(0, 1.0, 0, 0.4, 0.85, hex(0x3c2a1e));
    b.hip(0, y, -0.15, w, d, 1.15, v === 2 ? SLATE : RED);
    for (const x of [-0.75, 0.75]) b.box('putz', x, y + 0.1, 0.78, 0.44, 0.45, 0.5, CREAM).win(x, y + 0.17, 1.03, 0, 0.22, 0.28).hip(x, y + 0.55, 0.78, 0.44, 0.5, 0.2, SLATE, 0.05);
    b.box('putz', -0.85, 0, 1.12, 0.75, 1.95, 0.36, CREAM).win(-0.85, 0.58, 1.3, 0, 0.42, 0.5).win(-0.85, 1.4, 1.3, 0, 0.42, 0.42).hip(-0.85, 1.95, 1.12, 0.75, 0.36, 0.28, SLATE, 0.07);
    b.box('beton', 0, 0.98, 1.12, 0.8, 0.06, 0.4);
    for (const x of [-0.33, 0.33]) b.cyl('beton', x, 0, 1.26, 0.04, 0.98, [1, 0.98, 0.93], 8);
    b.chimney(0.95, 2.7, -0.3, 1.0, 0.26).chimney(-0.95, 2.7, -0.3, 1.0, 0.26); s.push([0.95, 3.85, -0.3, 0.55]); for (const x of [-1.05, 1.05]) if (x > 0) flowerBox(b, x, 1.42, 1.02, 0.34); pipes(b, w, d, -0.15, y); b.box('pflaster', 0, 0, 1.45, 0.7, 0.03, 1.0); hedge(b, 1.15, 1.72, 1.1); return 3.6;
  },
  // Städter: drei Stadthäuser der frühen Dreißiger mit Läden im Erdgeschoss
  3: (b, s, v) => {
    const w = 3.3, d = 2.9, y = 3.6, z = -0.05, m = v === 1 ? 'ziegel' as const : 'putz' as const, wall: Col = v === 1 ? [1, 1, 1] : CREAM, trim: Col = [0.95, 0.92, 0.85], f = d / 2 + z;
    const awn: [Col, Col] = [[hex(0xb8452f), hex(0xf0e6cf)], [hex(0x2f5d62), hex(0xf0e6cf)], [hex(0x4f7a45), hex(0xf0e6cf)]][v] as [Col, Col];
    b.box('beton', 0, 0, z, w + 0.1, 0.22, d + 0.1, [0.62, 0.6, 0.57]).box(v === 1 ? 'putz' : 'beton', 0, 0.22, z, w + 0.03, 0.96, d + 0.03, v === 1 ? [0.9, 0.86, 0.76] : [0.84, 0.8, 0.72]).box(m, 0, 1.18, z, w, y - 1.18, d, wall);
    b.windows(0, z, w, d, [1.5, 2.28, 3.02], 5, 4, 0.33, 0.46, false, v === 1 ? [0.95, 0.93, 0.88] : v === 2 ? [0.96, 0.94, 0.88] : [0.33, 0.4, 0.38]);
    for (const h of [1.18, 2.1, 2.88]) b.box('beton', 0, h, z, w + 0.1, h < 1.5 ? 0.09 : 0.05, d + 0.1, trim);
    // Läden: Schaufenster, Schild, Markise
    b.door(0, f + 0.02, 0, 0.5, 0.86, hex(0x3a2a1e)).box('metall', 0, 0.98, f + 0.2, 0.85, 0.05, 0.45, COPPER);
    for (const x of [-1.0, 1.0]) {
      b.box('holz', x, 0.14, f + 0.02, 1.08, 0.94, 0.07, awn[0]).box('glas', x, 0.32, f + 0.03, 0.94, 0.52, 0.07).box('farbe', x, 0.32, f + 0.036, 0.025, 0.52, 0.07, trim).box('farbe', x, 0.9, f + 0.04, 0.96, 0.13, 0.05, trim);
      for (let i = 0; i < 5; i++) b.box('farbe', x - 0.34 + i * 0.17, 0.935, f + 0.05, 0.1, 0.05, 0.05, awn[0]);
      for (let i = 0; i < 6; i++) { const a = x - 0.54 + i * 0.18; b.quad('stoff', V(a, 0.72, f + 0.42), V(a + 0.18, 0.72, f + 0.42), V(a + 0.18, 0.9, f + 0.05), V(a, 0.9, f + 0.05), awn[i % 2]); b.quad('stoff', V(a, 0.66, f + 0.42), V(a + 0.18, 0.66, f + 0.42), V(a + 0.18, 0.72, f + 0.42), V(a, 0.72, f + 0.42), awn[i % 2]); }
      for (let i = 0; i < 3; i++) b.box('farbe', x - 0.3 + i * 0.3, 0.14, f + 0.18, 0.2, 0.13, 0.15, hex(0x8a6846)).box('farbe', x - 0.3 + i * 0.3, 0.26, f + 0.18, 0.17, 0.05, 0.12, hex([0xc8552c, 0x8aa23c, 0xd9b13c][(i + v) % 3]));
    }
    for (const q of [1, 2, 3]) { const L = q === 2 ? w : d, k = q === 2 ? 4 : 3; for (let i = 0; i < k; i++) { const o = ((i + 0.5) / k - 0.5) * L * 0.92; if (q === 2) b.win(o, 0.45, z - d / 2 - 0.015, 2, 0.34, 0.5, trim); else b.win((q === 1 ? 1 : -1) * (w / 2 + 0.015), 0.45, z + o, q, 0.34, 0.5, trim); } }
    // Balkone mit Blumen
    for (const h of [1.42, 2.2]) for (const x of v === 2 ? [-0.66, 0.66] : [-1.0]) { b.box('beton', x, h, f + 0.17, 0.85, 0.05, 0.36, trim); for (let i = 0; i < 9; i++) b.box('metall', x - 0.4 + i * 0.1, h + 0.05, f + 0.34, 0.014, 0.23, 0.014, DARK); for (const s of [-0.41, 0.41]) b.box('metall', x + s, h + 0.27, f + 0.18, 0.02, 0.02, 0.34, DARK); b.box('metall', x, h + 0.27, f + 0.34, 0.85, 0.025, 0.025, DARK); flowerBox(b, x, h + 0.2, f + 0.37, 0.7); }
    pipes(b, w, d, z, y);
    if (v === 2) { // Mansarddach mit Gauben
      b.box('beton', 0, y, z, w + 0.26, 0.12, d + 0.26, trim);
      const X = w / 2 + 0.08, Z = d / 2 + 0.08, k = 0.42, H = 0.95, p = (i: number, j: number, up: boolean) => V(i * (X - (up ? k : 0)), y + 0.12 + (up ? H : 0), z + j * (Z - (up ? k : 0)));
      for (const [a, c] of [[[-1, 1], [1, 1]], [[1, 1], [1, -1]], [[1, -1], [-1, -1]], [[-1, -1], [-1, 1]]]) b.quad('dach', p(a[0], a[1], false), p(c[0], c[1], false), p(c[0], c[1], true), p(a[0], a[1], true), RED);
      b.hip(0, y + 0.12 + H, z, (X - k) * 2, (Z - k) * 2, 0.42, SLATE, 0.05);
      for (const q of [0, 2]) for (const x of [-0.95, 0, 0.95]) b.at(0, 0, z, (q * Math.PI) / 2, () => { b.box('putz', x, y + 0.2, Z - 0.3, 0.46, 0.55, 0.42, CREAM).win(x, y + 0.3, Z - 0.09, 0, 0.26, 0.34, trim).hip(x, y + 0.75, Z - 0.3, 0.46, 0.42, 0.17, SLATE, 0.05); });
      b.chimney(1.0, y + 1.2, -0.5, 0.75, 0.28).chimney(-1.0, y + 1.2, -0.5, 0.75, 0.28); s.push([1.0, y + 2.1, -0.5, 0.6]); return 5.3;
    }
    // Flachdach: Teerpappe, Brüstung, Staffelgeschoss, Dachgarten
    b.box('beton', 0, y, z, w + 0.2, 0.1, d + 0.2, trim).box('dach', 0, y + 0.08, z, w - 0.06, 0.05, d - 0.06, [0.34, 0.33, 0.33]);
    for (const [x, q, a, c] of [[0, z + d / 2 + 0.02, w + 0.14, 0.1], [0, z - d / 2 - 0.02, w + 0.14, 0.1], [w / 2 + 0.02, z, 0.1, d], [-w / 2 - 0.02, z, 0.1, d]]) b.box(m, x, y + 0.1, q, a, 0.2, c, wall).box('beton', x, y + 0.3, q, a + 0.05, 0.05, c + 0.05, trim);
    b.box(m, 0, y + 0.1, -0.4, w * 0.66, 0.72, d * 0.5, wall).hip(0, y + 0.82, -0.4, w * 0.66, d * 0.5, 0.36, v === 1 ? SLATE : COPPER, 0.13).windows(0, -0.4, w * 0.66, d * 0.5, [y + 0.27], 4, 2, 0.28, 0.36, false, trim);
    if (v === 0) { for (const x of [-1.15, -0.6, 0.55]) b.box('holz', x, y + 0.13, 0.85, 0.42, 0.14, 0.24, BROWN); for (const x of [-1.25, -1.0, -0.65, 0.5, 0.68]) leafTuft(b, x, y + 0.36, 0.85, 0.17); b.box('stoff', 0, y + 0.13, 0.9, 0.3, 0.12, 0.12, hex(0xc9a23c)); }
    else { b.lathe('holz', -1.2, y + 0.13, 0.75, [[0.24, 0], [0.24, 0.5], [0, 0.68]], 12, [0.75, 0.65, 0.52]); for (const x of [-0.2, 0.95]) b.box('holz', x, y + 0.13, 0.8, 0.03, 0.5, 0.03, BROWN); b.bar('stoff', V(-0.2, y + 0.6, 0.8), V(0.95, y + 0.6, 0.8), 0.01, CREAM); for (const [x, c] of [[0, 0xf4f0e6], [0.32, 0x7a9ab0], [0.65, 0xb8553c]]) b.quad('fahne', V(x - 0.12, y + 0.32, 0.8), V(x + 0.12, y + 0.32, 0.8), V(x + 0.12, y + 0.6, 0.8), V(x - 0.12, y + 0.6, 0.8), hex(c), [0.5, 0, 0.5, 0, 0, 1, 0, 1]); }
    // gerundeter Eckerker
    b.lathe(m, w / 2 - 0.1, 1.3, d / 2 - 0.15, [[0.2, -0.16], [0.46, 0], [0.46, 2.3]], 16, wall).lathe('beton', w / 2 - 0.1, 3.6, d / 2 - 0.15, [[0.46, -0.02], [0.55, 0.02], [0.55, 0.12]], 16, trim).lathe('metall', w / 2 - 0.1, 3.72, d / 2 - 0.15, [[0.55, 0], [0.42, 0.26], [0.16, 0.48], [0.03, 0.85], [0, 0.95]], 14, COPPER);
    for (const h of [1.55, 2.33, 3.05]) for (const a of [-0.35, 0.35, 1.05, 1.75]) b.at(w / 2 - 0.1, h, d / 2 - 0.15, a, () => b.win(0, 0, 0.45, 0, 0.2, 0.42, trim, false));
    b.chimney(-0.8, y + 0.75, -0.7, 0.7, 0.28); s.push([-0.8, y + 1.6, -0.7, 0.6]);
    b.bar('metall', V(0.6, y + 1.0, -0.5), V(0.6, y + 1.9, -0.5), 0.02, DARK).bar('metall', V(0.35, y + 1.7, -0.5), V(0.85, y + 1.7, -0.5), 0.015, DARK); return 5;
  },
};

const make: Record<Exclude<BuildingKind, 'haus'>, Make> = {
  rathaus: (b, s) => {
    b.box('pflaster', 0, 0, 0, 5.8, 0.06, 5.8);
    b.box('beton', 0, 0.05, -0.5, 4.7, 0.5, 3.1, [0.85, 0.83, 0.78]).box('ziegel', 0, 0.55, -0.5, 4.6, 2.0, 3).box('beton', 0, 1.5, -0.5, 4.68, 0.09, 3.08).box('beton', 0, 2.5, -0.5, 4.8, 0.14, 3.2);
    b.windows(0, -0.5, 4.6, 3, [0.72, 1.7], 7, 4, 0.32, 0.6).hip(0, 2.64, -0.5, 4.6, 3, 1.35, COPPER, 0.2);
    b.box('ziegel', 0, 0, 1.15, 1.35, 4.4, 1.35).box('beton', 0, 3.1, 1.15, 1.45, 0.1, 1.45).box('beton', 0, 4.4, 1.15, 1.5, 0.14, 1.5).door(0, 1.83, 0, 0.6, 1.1).win(0, 1.6, 1.83, 0, 0.36, 0.9).win(0, 2.5, 1.83, 0, 0.36, 0.45);
    for (let d = 0; d < 4; d++) b.at(0, 3.75, 1.15, (d * Math.PI) / 2, () => b.tilt(0, 0, 0.67, new THREE.Euler(Math.PI / 2, 0, 0), () => { b.ao = false; b.cyl('farbe', 0, 0, 0, 0.42, 0.04, hex(0x2b2b2b), 24).cyl('farbe', 0, 0.02, 0, 0.37, 0.04, [0.95, 0.92, 0.82], 24).box('farbe', 0, 0.05, -0.12, 0.04, 0.03, 0.26, DARK).box('farbe', 0.09, 0.05, 0.02, 0.2, 0.03, 0.035, DARK); b.ao = true; }));
    b.lathe('metall', 0, 4.54, 1.15, [[0.85, 0], [0.72, 0.35], [0.42, 0.62], [0.36, 1.0], [0.42, 1.04], [0.22, 1.4], [0.05, 2.1], [0, 2.5]], 8, COPPER);
    b.box('beton', 0, 0, 2.2, 1.6, 0.18, 0.7).box('beton', 0, 0, 2.5, 2, 0.09, 0.9);
    for (const x of [-2.2, 2.2]) b.bar('metall', V(x, 0, 2.3), V(x, 1.1, 2.3), 0.05, DARK).lathe('farbe', x, 1.1, 2.3, [[0.05, 0], [0.12, 0.08], [0.12, 0.22], [0, 0.3]], 8, [1, 0.95, 0.75]);
    b.chimney(1.5, 3.4, -0.8, 0.9, 0.3); s.push([1.5, 4.5, -0.8, 0.5]); b.flag(-2.55, 0, 2.55, 2.5, 0.95, 0.55, hex(0x1f6a68), hex(0xf4ecd8)).flag(2.55, 0, 2.55, 2.5, 0.95, 0.55, hex(0x1f6a68), hex(0xf4ecd8)); return 7;
  },
  park: (b) => {
    b.box('pflaster', 0, 0, 0, 3.7, 0.04, 0.6).box('pflaster', 0, 0, 0, 0.6, 0.042, 3.7);
    b.lathe('pflaster', 0, 0, 0, [[1.1, 0], [1.1, 0.045], [0, 0.045]], 24);
    b.lathe('beton', 0, 0, 0, [[0.72, 0], [0.75, 0.24], [0.64, 0.26], [0.62, 0.16]], 24, [0.95, 0.93, 0.88]).lathe('wasser', 0, 0.17, 0, [[0.63, 0], [0, 0.002]], 24);
    b.lathe('beton', 0, 0.1, 0, [[0.14, 0], [0.09, 0.5], [0.34, 0.62], [0.36, 0.67], [0.08, 0.66], [0.06, 0.95], [0.16, 1.02], [0, 1.08]], 16, [0.95, 0.93, 0.88]);
    for (const [x, z] of [[-1.25, -1.25], [1.25, -1.25], [-1.25, 1.25], [1.25, 1.25]]) {
      leafTree(b, x, z, 0.72, Math.round(x * 3 + z * 7 + 20));
    }
    for (let k = 0; k < 4; k++) b.at(0, 0, 0, (k * Math.PI) / 2 + Math.PI / 4, () => { b.box('holz', 0, 0.14, 1.0, 0.5, 0.03, 0.15, BROWN).box('holz', 0, 0.2, 1.08, 0.5, 0.14, 0.02, BROWN).box('metall', -0.2, 0, 1, 0.03, 0.14, 0.14, DARK).box('metall', 0.2, 0, 1, 0.03, 0.14, 0.14, DARK); });
    return 2;
  },
  akademie: (b) => {
    b.box('beton', 0, 0, -0.3, 5.3, 0.4, 3.6, [0.9, 0.88, 0.83]).box('putz', 0, 0.4, -0.3, 5, 2.3, 3.3, CREAM).box('beton', 0, 2.7, -0.3, 5.3, 0.2, 3.6);
    b.windows(0, -0.3, 5, 3.3, [0.7, 1.75], 8, 4, 0.34, 0.66, false).hip(0, 2.9, -0.3, 5, 3.3, 0.8, SLATE, 0.05);
    for (let i = 0; i < 6; i++) b.lathe('beton', -1.25 + i * 0.5, 0.4, 1.75, [[0.16, 0], [0.13, 0.08], [0.11, 1.95], [0.17, 2.05]], 12, [1, 0.98, 0.93]);
    b.box('beton', 0, 0, 1.75, 3.1, 0.4, 0.8).box('beton', 0, 0, 2.25, 3.1, 0.2, 0.5).box('beton', 0, 2.45, 1.65, 3.1, 0.3, 0.8);
    b.at(0, 2.75, 1.55, Math.PI / 2, () => b.gable(0, 0, 0, 0.9, 3.1, 0.62, SLATE, 'beton', [1, 0.98, 0.92], 0.06)); b.door(0, 1.36, 0, 0.6, 1.3);
    b.lathe('putz', 0, 3.2, -0.5, [[0.95, 0], [0.95, 0.65], [1.02, 0.68], [1.02, 0.76]], 24, CREAM).lathe('metall', 0, 3.96, -0.5, [[1, 0], [0.92, 0.38], [0.68, 0.72], [0.35, 0.93], [0, 1]], 24, COPPER);
    b.tilt(0, 4.4, -0.2, new THREE.Euler(0.8, 0, 0), () => b.cyl('farbe', 0, 0, 0, 0.09, 1.0, hex(0xb08d4a), 12)); b.flag(-2.6, 0, 2.6, 2.2, 0.85, 0.5, hex(0x1f6a68), hex(0xf4ecd8)); return 5;
  },
  feuerwache: (b) => {
    b.box('ziegel', -0.3, 0, -0.1, 2.7, 1.6, 2.3).box('beton', -0.3, 1.6, -0.1, 2.8, 0.1, 2.4).hip(-0.3, 1.7, -0.1, 2.7, 2.3, 0.75, SLATE, 0.1);
    for (const x of [-0.95, 0.35]) b.box('farbe', x, 0, 1.06, 0.95, 1.1, 0.06, [0.93, 0.9, 0.84]).box('holz', x, 0, 1.08, 0.82, 1.0, 0.06, hex(0xa3281e));
    b.windows(-0.3, -0.1, 2.7, 2.3, [0.95], 0, 3, 0.28, 0.4, false);
    b.box('ziegel', 1.35, 0, -0.6, 0.85, 3.6, 0.85).box('beton', 1.35, 3.6, -0.6, 1, 0.1, 1);
    for (const x of [1, 1.7]) for (const z of [-0.95, -0.25]) b.box('holz', x, 3.7, z, 0.08, 0.5, 0.08, BROWN);
    b.hip(1.35, 4.2, -0.6, 0.85, 0.85, 0.6, COPPER, 0.12).lathe('metall', 1.35, 3.8, -0.6, [[0.17, 0], [0.13, 0.15], [0.05, 0.24], [0, 0.26]], 12, hex(0xc8a35a)); return 4.8;
  },
  fischerei: (b) => {
    b.box('holz', 0, 0.12, 0, 3.6, 0.07, 3.4, [0.72, 0.62, 0.5]);
    for (let i = -2; i <= 2; i++) for (const z of [-1.6, 0, 1.6]) b.cyl('holz', i * 0.85, -1.2, z, 0.07, 1.35, TAR, 7);
    b.box('holz', -0.6, 0.18, -0.6, 1.9, 1.0, 1.5, hex(0x8fa7ab)).gable(-0.6, 1.18, -0.6, 1.9, 1.5, 0.75, BROWN, 'holz', hex(0x8fa7ab)).windows(-0.6, -0.6, 1.9, 1.5, [0.5], 2, 1, 0.24, 0.32, false).door(-0.6, 0.16, 0, 0.36, 0.7);
    for (const x of [0.85, 1.55]) b.bar('holz', V(x, 0.18, -1.3), V(x, 1.15, -1.3), 0.05, BROWN).bar('holz', V(x, 0.18, 0.8), V(x, 1.15, 0.8), 0.05, BROWN).bar('holz', V(x, 1.1, -1.3), V(x, 1.1, 0.8), 0.04, BROWN);
    for (let i = 0; i < 6; i++) b.quad('stoff', V(0.86, 0.45, -1.1 + i * 0.32), V(1.54, 0.45, -1.1 + i * 0.32), V(1.54, 1.08, -1.1 + i * 0.32), V(0.86, 1.08, -1.1 + i * 0.32), hex(0x70685a));
    barrels(b, -1.4, 0.7, 5); crates(b, 0.1, 1.1);
    b.at(1.2, 0.2, 1.35, 1.2, () => boat(b, 0.7)); return 2.1;
  },
  hof: (b, s) => {
    b.box('ziegel', -1.7, 0, -1.7, 2.1, 1.25, 1.5).gable(-1.7, 1.25, -1.7, 2.1, 1.5, 0.9, RED, 'ziegel', [1, 1, 1]).windows(-1.7, -1.7, 2.1, 1.5, [0.45], 3, 1).door(-1.7, -0.95, 0).chimney(-1, 1.7, -1.9, 0.75); s.push([-1, 2.6, -1.9, 0.4]);
    b.box('holz', 1.2, 0, -1.8, 2.6, 1.35, 1.6, hex(0x8d4a36)).gable(1.2, 1.35, -1.8, 2.6, 1.6, 1.1, SLATE, 'holz', hex(0x8d4a36)).box('holz', 1.2, 0, -0.98, 0.9, 1.1, 0.05, hex(0xe0d6c0));
    b.lathe('holz', 2.55, 0, -0.6, [[0.32, 0], [0.32, 1.8], [0, 2.2]], 12, [0.8, 0.75, 0.68]);
    for (let r = 0; r < 9; r++) for (let i = 0; i < 9; i++) {
      const x = -2.5 + i * 0.62, z = 0.05 + r * 0.31, j = hash2(i, r, 4) * 0.16;
      b.card('korn', V(x + j, 0.26, z), V(0.4, 0, 0.03), V(0, 0.27, 0), V(0, 0.9, 0.42), [0.95, 0.88, 0.7]);
    }
    fence(b, 2.85, 0.4); return 2.6;
  },
  baeckerei: (b, s) => {
    b.box('ziegel', 0, 0, -0.2, 2.7, 1.5, 2.2).gable(0, 1.5, -0.2, 2.7, 2.2, 1.0, RED, 'ziegel', [1, 1, 1]).windows(0, -0.2, 2.7, 2.2, [0.95], 0, 3);
    b.box('farbe', 0, 0, 0.92, 2.4, 1.0, 0.05, hex(0x2f4f46)).win(-0.72, 0.3, 0.96, 0, 0.7, 0.58, [0.93, 0.86, 0.66]).win(0.72, 0.3, 0.96, 0, 0.7, 0.58, [0.93, 0.86, 0.66]).door(0, 0.96, 0, 0.36, 0.8);
    for (let i = 0; i < 8; i++) b.quad('stoff', V(-1.2 + i * 0.3, 0.98, 1.42), V(-0.9 + i * 0.3, 0.98, 1.42), V(-0.9 + i * 0.3, 1.24, 0.94), V(-1.2 + i * 0.3, 1.24, 0.94), i % 2 ? hex(0xf0e6cf) : hex(0xb8452f));
    b.chimney(0.9, 1.6, -0.6, 1.5, 0.36); s.push([0.9, 3.3, -0.6, 0.9]); barrels(b, -1.55, 0.2, 3); return 2.8;
  },
  raeucherei: (b, s) => {
    b.box('holz', 0, 0, 0, 2.5, 1.2, 2.1, hex(0x4d4138)).gable(0, 1.2, 0, 2.5, 2.1, 1.05, TAR, 'holz', hex(0x4d4138)).door(0, 1.05, 0, 0.6, 0.85).windows(0, 0, 2.5, 2.1, [0.55], 0, 2, 0.22, 0.3);
    for (const x of [-0.7, 0, 0.7]) { b.box('holz', x, 2.1, 0, 0.42, 0.4, 0.42, TAR).hip(x, 2.5, 0, 0.42, 0.42, 0.2, SLATE, 0.05); s.push([x, 2.75, 0, 0.75]); }
    barrels(b, 1.45, 0.2, 5); barrels(b, -1.65, -0.4, 4); return 2.8;
  },
  forst: (b, s) => {
    b.box('holz', -0.7, 0, -0.7, 1.7, 0.95, 1.3, hex(0x7a5b3e)).gable(-0.7, 0.95, -0.7, 1.7, 1.3, 0.7, GREEN, 'holz', hex(0x7a5b3e)).windows(-0.7, -0.7, 1.7, 1.3, [0.38], 3, 1, 0.22, 0.3).door(-0.7, -0.05, 0).chimney(-0.2, 1.2, -0.9, 0.6); s.push([-0.2, 1.95, -0.9, 0.4]);
    logs(b, 0.9, 1.0); logs(b, 0.9, 0.2, 0.9); conifer(b, 1.4, -1.2, 0.85, 3); conifer(b, -1.5, 1.2, 0.7, 9); conifer(b, 0.7, -1.5, 0.75, 5); return 2;
  },
  ziegelei: (b, s) => {
    b.box('ziegel', -0.5, 0, -0.4, 2.4, 1.0, 1.7).gable(-0.5, 1.0, -0.4, 2.4, 1.7, 0.7, RUST, 'ziegel', [1, 1, 1]).windows(-0.5, -0.4, 2.4, 1.7, [0.4], 3, 1);
    b.lathe('ziegel', 1.2, 0, 0.6, [[0.62, 0], [0.62, 0.55], [0.42, 1.0], [0.18, 1.2]], 16); stack(b, s, 1.25, -1.1, 4);
    for (let i = 0; i < 5; i++) b.box('ziegel', -1.4 + i * 0.45, 0, 1.15, 0.34, 0.3 + (i % 3) * 0.1, 0.5, [1.1, 0.95, 0.9]); return 4;
  },
  saline: (b) => {
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
      if (i === 2 && j === 0) continue;
      const x = -1.85 + i * 1.85, z = -1.85 + j * 1.85;
      b.box('holz', x, 0, z, 1.7, 0.1, 1.7, [0.62, 0.52, 0.4], false).box((i + j) % 3 === 1 ? 'salz' : 'wasser', x, 0, z, 1.56, 0.075, 1.56);
      if ((i + j) % 3 !== 0) for (let k = 0; k < 3; k++) b.lathe('salz', x - 0.45 + k * 0.42, 0.06, z + 0.3 - (k % 2) * 0.5, [[0.24, 0], [0.13, 0.16], [0, 0.26]], 9);
    }
    b.box('holz', 1.85, 0, -1.85, 1.6, 0.9, 1.3, [0.8, 0.72, 0.6]).gable(1.85, 0.9, -1.85, 1.6, 1.3, 0.6, BROWN, 'holz', [0.8, 0.72, 0.6]).door(1.85, -1.2, 0);
    b.box('holz', -0.9, 0, 0, 0.12, 0.12, 5.4, BROWN);
    b.cyl('holz', 0.95, 0, 0.92, 0.12, 1.9, [0.75, 0.68, 0.58], 8, 0.08); return 2.5;
  },
  mine: (b, s) => {
    const a = V(-0.6, 0, -0.6);
    for (const [x, z] of [[-1.1, -1.1], [-0.1, -1.1], [-1.1, -0.1], [-0.1, -0.1]]) b.bar('metall', V(x, 0, z), V(a.x + (x - a.x) * 0.35, 3.2, a.z + (z - a.z) * 0.35), 0.09, STEEL);
    for (const y of [0.8, 1.6, 2.4]) { const r = 0.5 * (1 - (y / 3.2) * 0.65); for (let k = 0; k < 4; k++) { const p = [[-r, -r], [r, -r], [r, r], [-r, r]], q = p[k], w = p[(k + 1) % 4]; b.bar('metall', V(a.x + q[0], y, a.z + q[1]), V(a.x + w[0], y, a.z + w[1]), 0.05, STEEL).bar('metall', V(a.x + q[0], y, a.z + q[1]), V(a.x + w[0] * 0.8, y + 0.75, a.z + w[1] * 0.8), 0.035, STEEL); } }
    b.bar('metall', V(-0.6, 3.7, -0.6), V(0.7, 0.9, 0.5), 0.03, DARK);
    b.box('ziegel', 0.9, 0, 0.6, 1.5, 1.1, 1.5).gable(0.9, 1.1, 0.6, 1.5, 1.5, 0.6, SLATE, 'ziegel', [1, 1, 1]).windows(0.9, 0.6, 1.5, 1.5, [0.45], 3, 2, 0.24, 0.4).chimney(1.3, 1.3, 0.4, 1.1, 0.26); s.push([1.3, 2.6, 0.4, 0.8]);
    b.lathe('pflaster', -1.1, 0, 1.15, [[0.8, 0], [0.35, 0.45], [0, 0.6]], 11, [0.62, 0.5, 0.38]); return 3.8;
  },
  bohrturm: (b) => {
    b.box('holz', 0, 0.02, 0, 2.6, 0.12, 2.6, [0.6, 0.5, 0.38]);
    const H = 5.2, r0 = 1.05, r1 = 0.24, p = (k: number, y: number) => { const r = r0 + (r1 - r0) * (y / H), q = [[-1, -1], [1, -1], [1, 1], [-1, 1]][k % 4]; return V(q[0] * r, y + 0.12, q[1] * r); };
    for (let k = 0; k < 4; k++) { b.bar('holz', p(k, 0), p(k, H), 0.1, [0.62, 0.5, 0.38]); for (let i = 0; i < 6; i++) { const y = (i * H) / 6, z = ((i + 1) * H) / 6; b.bar('holz', p(k, z), p(k + 1, z), 0.06, [0.7, 0.58, 0.44]).bar('holz', p(k, y), p(k + 1, z), 0.045, [0.66, 0.54, 0.4]).bar('holz', p(k + 1, y), p(k, z), 0.045, [0.66, 0.54, 0.4]); } }
    b.box('holz', 0, H + 0.1, 0, 0.8, 0.07, 0.8, BROWN).box('metall', 0, H + 0.17, 0, 0.22, 0.24, 0.3, DARK).bar('metall', V(0, 0.1, 0), V(0, H, 0), 0.05, DARK);
    b.box('holz', 1.35, 0, -0.7, 0.8, 0.85, 1.2, [0.72, 0.6, 0.46]).gable(1.35, 0.85, -0.7, 0.8, 1.2, 0.35, TAR, 'holz', [0.72, 0.6, 0.46], 0.07);
    b.cyl('metall', -1.4, 0, 1.15, 0.38, 0.8, STEEL, 16).cyl('metall', -1.4, 0, 0.25, 0.32, 0.65, STEEL, 16); return 5.6;
  },
  raffinerie: (b, s) => {
    b.box('ziegel', -1.5, 0, 1.4, 2.4, 1.3, 1.7).hip(-1.5, 1.3, 1.4, 2.4, 1.7, 0.45, SLATE).windows(-1.5, 1.4, 2.4, 1.7, [0.5], 5, 3, 0.26, 0.5);
    for (const [x, z, r, h] of [[-1.9, -1.6, 0.85, 1.35], [0.1, -1.7, 0.72, 1.7]]) { b.lathe('metall', x, 0, z, [[r, 0], [r, h], [r * 0.6, h + 0.16], [0, h + 0.24]], 26, [0.95, 0.94, 0.9]); for (let k = 0; k < 3; k++) b.lathe('metall', x, (h * (k + 1)) / 4, z, [[r + 0.02, 0], [r + 0.02, 0.04]], 26, STEEL); b.bar('metall', V(x + r, 0, z), V(x + r + 0.02, h, z), 0.05, DARK); }
    for (const [x, z, h] of [[1.7, -1.3, 4.2], [1.7, -0.2, 3.3], [1.0, 0.5, 2.6]]) { b.lathe('metall', x, 0, z, [[0.36, 0], [0.36, 0.3], [0.25, 0.4], [0.25, h - 0.3], [0.12, h], [0, h]], 16, STEEL); for (let y = 0.9; y < h - 0.4; y += 0.7) b.lathe('metall', x, y, z, [[0.4, 0], [0.4, 0.05], [0.25, 0.05]], 16, hex(0xb5513a)); }
    b.bar('metall', V(1.7, 2.7, -1.3), V(1.7, 2.7, -0.2), 0.08, STEEL).bar('metall', V(1.7, 1.2, -0.2), V(1.0, 1.2, 0.5), 0.08, STEEL).bar('metall', V(-1.9, 0.25, -0.6), V(1.7, 0.25, -0.6), 0.09, STEEL).bar('metall', V(-1.9, 0.38, -0.45), V(1.7, 0.38, -0.45), 0.07, hex(0xb5513a));
    stack(b, s, 1.9, 1.8, 5.2, 0.28); barrels(b, 0.6, 1.9, 6); return 5.2;
  },
  glashuette: (b, s) => {
    b.box('ziegel', 0, 0, 0, 3.0, 1.2, 2.6).windows(0, 0, 3, 2.6, [0.42], 5, 4, 0.3, 0.55).door(0, 1.3, 0, 0.5, 0.95);
    b.hip(0, 1.2, 0, 3, 2.6, 0.7, SLATE, 0.12).lathe('ziegel', 0, 1.2, 0, [[1.05, 0], [0.85, 0.9], [0.5, 2.0], [0.34, 2.9], [0.4, 2.95], [0.4, 3.08], [0.25, 3.08]], 20); s.push([0, 4.5, 0, 1.1]); crates(b, 1.5, 1.6); return 4.3;
  },
  radiowerk: (b) => {
    for (let i = 0; i < 3; i++) { const z = -1.7 + i * 1.35; b.box('ziegel', -0.5, 0, z, 4.4, 1.5, 1.35); // Sägezahndach
      const p = (x: number, y: number, q: number) => V(-0.5 + x, y, z + q);
      b.quad('dach', p(2.2, 1.5, -0.675), p(-2.2, 1.5, -0.675), p(-2.2, 2.25, 0.6), p(2.2, 2.25, 0.6), SLATE); b.quad('glas', p(-2.2, 1.5, 0.675), p(2.2, 1.5, 0.675), p(2.2, 2.25, 0.6), p(-2.2, 2.25, 0.6));
      b.tri('ziegel', p(2.2, 1.5, 0.675), p(2.2, 1.5, -0.675), p(2.2, 2.25, 0.6)); b.tri('ziegel', p(-2.2, 1.5, -0.675), p(-2.2, 1.5, 0.675), p(-2.2, 2.25, 0.6)); }
    b.windows(-0.5, -0.35, 4.4, 4.05, [0.45], 7, 6, 0.42, 0.75, false, DARK);
    b.box('putz', 1.9, 0, 1.9, 1.6, 2.9, 1.5, CREAM).box('beton', 1.9, 2.9, 1.9, 1.75, 0.12, 1.65).windows(1.9, 1.9, 1.6, 1.5, [0.5, 1.3, 2.1], 3, 3, 0.34, 0.45).door(1.9, 2.65, 0, 0.5, 0.9);
    const q = (k: number, y: number) => { const r = 0.3 * (1 - y / 4.4), c = [[-1, -1], [1, -1], [1, 1], [-1, 1]][k % 4]; return V(1.9 + c[0] * r, 3 + y, 1.9 + c[1] * r); };
    for (let k = 0; k < 4; k++) { b.bar('metall', q(k, 0), q(k, 4), 0.045, hex(0xb5513a)); for (let i = 0; i < 6; i++) b.bar('metall', q(k, i * 0.66), q(k + 1, (i + 1) * 0.66), 0.03, i % 2 ? [0.9, 0.88, 0.84] : hex(0xb5513a)); }
    crates(b, -1.8, 2.3); return 7;
  },
  lager: (b) => {
    b.box('ziegel', 0, 0, -0.1, 3.2, 1.7, 2.4).gable(0, 1.7, -0.1, 3.2, 2.4, 1.0, RUST, 'ziegel', [1, 1, 1]);
    for (const x of [-0.9, 0.5]) b.box('holz', x, 0, 1.1, 0.85, 1.15, 0.06, GREEN); b.windows(0, -0.1, 3.2, 2.4, [1.2], 5, 3, 0.24, 0.24, false);
    b.box('beton', 0, 0, 1.4, 3.2, 0.16, 0.5); crates(b, 1.2, 1.5); barrels(b, -1.6, 1.45, 2); b.bar('holz', V(0, 2.3, 1.1), V(0, 2.3, 1.7), 0.09, BROWN).bar('metall', V(0, 2.28, 1.62), V(0, 1.3, 1.62), 0.02, DARK); return 2.8;
  },
  hafen: (b, s) => {
    b.box('beton', 0, -1.4, 0, 5.8, 1.62, 3.4, [0.88, 0.86, 0.8]); b.box('pflaster', 0, 0.2, 0, 5.6, 0.05, 3.2);
    b.box('holz', 0, 0.12, 2.3, 1.4, 0.1, 1.4, [0.7, 0.6, 0.48]).box('holz', -2, 0.12, 2.3, 1.1, 0.1, 1.4, [0.7, 0.6, 0.48]).box('holz', 2, 0.12, 2.3, 1.1, 0.1, 1.4, [0.7, 0.6, 0.48]);
    for (const x of [-2.4, -1.6, -0.6, 0.6, 1.6, 2.4]) for (const z of [1.8, 2.9]) b.cyl('holz', x, -1.6, z, 0.08, 2, TAR, 7);
    b.box('ziegel', -1.6, 0.25, -0.7, 2.2, 1.3, 1.5).gable(-1.6, 1.55, -0.7, 2.2, 1.5, 0.75, RED, 'ziegel', [1, 1, 1]).windows(-1.6, -0.7, 2.2, 1.5, [0.7], 4, 2, 0.26, 0.44, false); b.chimney(-1, 1.9, -0.9, 0.7); s.push([-1, 2.75, -0.9, 0.4]);
    for (const [x, z] of [[0.9, 0.5], [2.1, 0.5], [0.9, -0.7], [2.1, -0.7]]) b.bar('metall', V(x, 0.2, z), V(1.5 + (x - 1.5) * 0.5, 1.7, -0.1 + (z + 0.1) * 0.5), 0.09, hex(0x4c6a70));
    b.box('metall', 1.5, 1.7, -0.1, 0.85, 0.65, 0.8, hex(0x4c6a70)).win(1.5, 1.85, 0.3, 0, 0.5, 0.32); b.bar('metall', V(1.5, 1.9, 0.2), V(1.2, 4, 2.6), 0.1, hex(0x4c6a70)).bar('metall', V(1.5, 2.9, -0.3), V(1.2, 4, 2.6), 0.03, DARK).bar('metall', V(1.5, 2.3, -0.3), V(1.5, 2.9, -0.3), 0.07, hex(0x4c6a70)).bar('metall', V(1.2, 4, 2.6), V(1.2, 1.2, 2.6), 0.02, DARK).box('holz', 1.2, 0.95, 2.6, 0.36, 0.28, 0.36, [0.85, 0.7, 0.5]);
    crates(b, 0.1, 0.9); barrels(b, -2.4, 0.9, 5); b.flag(-2.7, 0.25, -1.5, 2.6, 0.9, 0.5, hex(0x1f6a68), hex(0xf4ecd8)); for (const x of [-2.6, 0.2, 2.7]) b.cyl('metall', x, 0.25, 1.55, 0.07, 0.17, DARK, 9); return 4;
  },
  luftschiffhafen: (b) => {
    const R = 1.85, L = 6.4, seg = 14;
    b.at(0, 0, -1.2, 0, () => {
      for (let k = 0; k < seg; k++) { const a = (k / seg) * Math.PI, c = ((k + 1) / seg) * Math.PI, y = (t: number) => Math.sin(t) * R * 1.35, z = (t: number) => Math.cos(t) * R; b.quad('metall', V(-L / 2, y(a), z(a)), V(L / 2, y(a), z(a)), V(L / 2, y(c), z(c)), V(-L / 2, y(c), z(c)), hex(0xb9c0be)); }
      for (let i = 0; i <= 6; i++) for (let k = 0; k < seg; k++) { const x = -L / 2 + (i * L) / 6, a = (k / seg) * Math.PI, c = ((k + 1) / seg) * Math.PI; b.bar('metall', V(x, Math.sin(a) * R * 1.37, Math.cos(a) * (R + 0.03)), V(x, Math.sin(c) * R * 1.37, Math.cos(c) * (R + 0.03)), 0.09, hex(0x6d7f80)); }
      for (const e of [-1, 1]) for (let k = 0; k < seg; k++) { const a = (k / seg) * Math.PI, c = ((k + 1) / seg) * Math.PI, x = (e * L) / 2 - e * 0.08, p = (t: number) => V(x, Math.sin(t) * R * 1.33, Math.cos(t) * R * 0.98); if (e > 0) b.tri('holz', V(x, 0, 0), p(c), p(a), hex(0x3a4a4c)); else b.tri('holz', V(x, 0, 0), p(a), p(c), hex(0x3a4a4c)); }
    });
    const q = (k: number, y: number) => { const r = 0.55 * (1 - y / 6.2), c = [[-1, -1], [1, -1], [1, 1], [-1, 1]][k % 4]; return V(2.4 + c[0] * r, y, 2.6 + c[1] * r); };
    for (let k = 0; k < 4; k++) { b.bar('metall', q(k, 0), q(k, 5), 0.07, hex(0xb5513a)); for (let i = 0; i < 6; i++) b.bar('metall', q(k, (i * 5) / 6), q(k + 1, ((i + 1) * 5) / 6), 0.04, i % 2 ? [0.92, 0.9, 0.85] : hex(0xb5513a)); }
    b.cyl('metall', 2.4, 5, 2.6, 0.2, 0.25, DARK); b.box('putz', -2.6, 0, 2.5, 1.6, 0.95, 1.1, CREAM).hip(-2.6, 0.95, 2.5, 1.6, 1.1, 0.35, SLATE).windows(-2.6, 2.5, 1.6, 1.1, [0.35], 3, 1); b.flag(-3.5, 0, 3.4, 2.4, 0.9, 0.5, hex(0x1f6a68), hex(0xf4ecd8)).flag(3.5, 0, 3.6, 2.4, 0.9, 0.5, hex(0x1f6a68), hex(0xf4ecd8)); return 5.2;
  },
};

export function boat(b: Builder, l: number, col: Col = hex(0x9a4a34)) {
  const n = 8, sec = (t: number) => Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.08)) ** 0.6 * 0.22 * l;
  for (let i = 0; i < n; i++) { const a = i / n, c = (i + 1) / n, x = (t: number) => (t - 0.5) * l * 1.6; for (const s of [1, -1]) { const q = [V(x(a), 0.05, s * sec(a) * 0.5), V(x(c), 0.05, s * sec(c) * 0.5), V(x(c), 0.26 * l + 0.04, s * sec(c)), V(x(a), 0.26 * l + 0.04, s * sec(a))]; if (s < 0) q.reverse(); b.quad('stoff', q[0], q[1], q[2], q[3], col); } }
}
export function leafTree(b: Builder, x: number, z: number, s: number, seed: number) {
  const h = 1.3 * s, r = (k: number) => hash2(k, seed, 91), bark = hex(0x54473a);
  b.lathe('holz', x, 0, z, [[0.13 * s, 0], [0.075 * s, 0.12 * s], [0.055 * s, h * 0.6], [0.02 * s, h * 1.3]], 8, bark);
  // Unregelmäßige Krone aus vielen kleinen Büscheln an kräftigen Ästen
  const lobes = 8;
  for (let q = 0; q < lobes; q++) {
    const a = q * 2.4 + r(q) * 0.9, up = q / (lobes - 1), out = (0.5 - up * 0.36) * (0.75 + r(q + 20) * 0.5) * s, lr = (0.46 - up * 0.1) * (0.8 + r(q + 30) * 0.35) * s;
    const c = V(x + Math.cos(a) * out, h * (0.72 + up * 0.78), z + Math.sin(a) * out);
    b.bar('holz', V(x, h * (0.42 + up * 0.5), z), c, 0.035 * s, bark);
    for (let i = 0; i < 15; i++) {
      const k = q * 40 + i, t = r(k + 60) * 6.283, el = Math.asin(r(k + 50) * 1.75 - 0.75), n = V(Math.cos(t) * Math.cos(el), Math.sin(el) * 0.8, Math.sin(t) * Math.cos(el));
      const p = c.clone().addScaledVector(n, lr * (0.5 + r(k + 5) * 0.4)), w = lr * (0.5 + r(k + 13) * 0.3), e = V(r(k + 7) - 0.5, r(k + 8) - 0.5, r(k + 9) - 0.5).normalize();
      const f = n.clone().add(e.clone().multiplyScalar(0.9)).normalize(), right = f.clone().cross(e).normalize(), top = right.clone().cross(f).normalize();
      // Innen und unten dunkel, außen und oben hell
      const deep = Math.min(1, Math.hypot(p.x - x, (p.y - h) * 0.9, p.z - z) / (0.85 * s)), shade = (0.38 + deep * 0.42 + Math.max(0, n.y) * 0.22) * (0.85 + r(k + 3) * 0.3);
      b.card('laub', p, right.multiplyScalar(w), top.multiplyScalar(w), n.clone().multiplyScalar(0.7).add(V((p.x - x) / s * 0.7, 0.3 + (p.y - h) / s * 0.5, (p.z - z) / s * 0.7)).normalize(), [shade, shade, shade * 0.94]);
    }
  }
}
export function conifer(b: Builder, x: number, z: number, s: number, seed: number) {
  const h = 2.8 * s, r = (k: number) => hash2(k, seed, 57);
  b.lathe('holz', x, 0, z, [[0.09 * s, 0], [0.05 * s, 0.1 * s], [0.012 * s, h * 0.95]], 7, hex(0x55453a));
  const rows = 11;
  for (let l = 0; l < rows; l++) {
    const t = l / rows, y = h * (0.13 + t * 0.8), w = 0.74 * s * Math.pow(1 - t * 0.93, 0.85), n = l > 8 ? 4 : 6;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * 6.283 + r(l * 7 + k) * 0.6 + l * 1.7, len = w * (0.8 + r(l * 11 + k + 70) * 0.35), droop = 0.16 + (1 - t) * 0.22 + r(l + k * 5) * 0.12;
      const out = V(Math.cos(a), -droop, Math.sin(a)).normalize(), side = V(-Math.sin(a), 0, Math.cos(a));
      const sh = (0.52 + t * 0.5) * (0.85 + r(l * 3 + k + 40) * 0.3);
      // uv: oben im Muster ist die Astspitze
      b.card('nadel', V(x, y + len * 0.05, z).addScaledVector(out, len * 0.52), side.multiplyScalar(-len * 0.46), out.clone().multiplyScalar(len * 0.52), V(Math.cos(a) * 0.75, 0.75, Math.sin(a) * 0.75).normalize(), [sh, sh, sh]);
    }
  }
  for (const a of [0, 1.57]) b.card('nadel', V(x, h * 0.94, z), V(Math.cos(a), 0, Math.sin(a)).multiplyScalar(0.1 * s), V(0, h * 0.09, 0), V(Math.sin(a), 0.6, Math.cos(a)).normalize(), [1, 1, 1]);
}

/** Drehende Teile je Gebäudeart */
const SPINS: Partial<Record<BuildingKind, () => Spin[]>> = {
  saline: () => { const b = new Builder(); b.ao = false; b.tilt(0, 0, 0, new THREE.Euler(Math.PI / 2, 0, 0), () => b.cyl('holz', 0, -0.14, 0, 0.05, 0.2, BROWN, 8)); for (let k = 0; k < 4; k++) b.tilt(0, 0, 0, new THREE.Euler(0, 0, (k * Math.PI) / 2), () => { b.bar('holz', V(0, 0, 0), V(0, 1.02, 0), 0.035, BROWN); b.quad('stoff', V(0.05, 0.15, 0), V(0.3, 0.15, 0.05), V(0.3, 1, 0.05), V(0.05, 1, 0), [0.95, 0.92, 0.84]); }); return [{ b, at: [0.95, 1.85, 1.08], axis: 'z', speed: -1.1 }]; },
  mine: () => { const b = new Builder(); b.ao = false; for (const z of [-0.12, 0.12]) b.tilt(0, 0, z, new THREE.Euler(Math.PI / 2, 0, 0), () => { b.lathe('metall', 0, 0, 0, [[0.35, -0.02], [0.42, -0.02], [0.42, 0.03], [0.35, 0.03], [0.35, -0.02]], 20, DARK); for (let k = 0; k < 3; k++) b.at(0, 0, 0, (k * Math.PI) / 3, () => b.box('metall', 0, -0.01, 0, 0.76, 0.025, 0.035, DARK)); }); return [{ b, at: [-0.6, 3.35, -0.6], axis: 'z', speed: 1.8 }]; },
  bohrturm: () => { const b = new Builder(); b.ao = false; b.tilt(0, 0, 0, new THREE.Euler(0, 0, Math.PI / 2), () => { b.lathe('holz', 0, 0, 0, [[0.42, -0.05], [0.5, -0.05], [0.5, 0.05], [0.42, 0.05], [0.42, -0.05]], 18, BROWN); for (let k = 0; k < 3; k++) b.at(0, 0, 0, (k * Math.PI) / 3, () => b.box('holz', 0, -0.02, 0, 0.92, 0.04, 0.06, BROWN)); }); return [{ b, at: [0.86, 0.68, 0.5], axis: 'x', speed: 2.2 }]; },
};

const cache = new Map<string, Model>();
export const VARIANTS = 3;
export function buildingModel(kind: BuildingKind, tier = 0, variant = 0): Model {
  const v = kind === 'haus' ? variant % VARIANTS : 0, key = `${kind}:${tier}:${v}`;
  let m = cache.get(key);
  if (!m) {
    const b = new Builder(), smoke: Model['smoke'] = [];
    const height = (kind === 'haus' ? house[tier] : make[kind])(b, smoke, v), e = BUILDINGS[kind].size * 2 - 0.12;
    // Stützmauer, die nur am Hang zum Vorschein kommt
    if (!BUILDINGS[kind].needsWater) { b.ao = false; b.box('pflaster', 0, -2.2, 0, e, 2.16, e, [0.62, 0.58, 0.52]); }
    cache.set(key, (m = { b, smoke, height, spin: SPINS[kind]?.() }));
  }
  return m;
}

/** Schiffsrumpf aus Spanten; Bug zeigt nach +x. */
function hull(b: Builder, L: number, B: number, D: number, col: Col, low: Col) {
  const n = 22, prof = (t: number) => (t < 0.18 ? 0.55 + (t / 0.18) * 0.45 : t > 0.72 ? Math.sqrt(Math.max(0, 1 - ((t - 0.72) / 0.28) ** 2)) : 1) * (B / 2);
  const x = (t: number) => (t - 0.5) * L, sheer = (t: number) => 0.18 * D * (2 * t - 1) ** 2 * (t > 0.5 ? 1.6 : 0.8);
  for (let i = 0; i < n; i++) {
    const a = i / n, c = (i + 1) / n;
    for (const s of [1, -1]) {
      const strip = (y0: number, k0: number, y1: number, k1: number, m: 'metall' | 'farbe', q: Col) => {
        const p = [V(x(a), y0 + (y0 > 0 ? sheer(a) : 0), s * prof(a) * k0), V(x(c), y0 + (y0 > 0 ? sheer(c) : 0), s * prof(c) * k0), V(x(c), y1 + (y1 > 0 ? sheer(c) : 0), s * prof(c) * k1), V(x(a), y1 + (y1 > 0 ? sheer(a) : 0), s * prof(a) * k1)];
        if (s < 0) p.reverse(); b.quad(m, p[0], p[1], p[2], p[3], q);
      };
      strip(-D * 0.6, 0.45, -D * 0.15, 0.95, 'farbe', low); strip(-D * 0.15, 0.95, D * 0.08, 1, 'farbe', low); strip(D * 0.08, 1, D * 0.62, 1.02, 'metall', col); strip(D * 0.62, 1.02, D * 0.7, 1.03, 'farbe', [0.92, 0.9, 0.84]);
    }
    b.quad('holz', V(x(a), D * 0.6 + sheer(a), prof(a)), V(x(c), D * 0.6 + sheer(c), prof(c)), V(x(c), D * 0.6 + sheer(c), -prof(c)), V(x(a), D * 0.6 + sheer(a), -prof(a)), [0.72, 0.6, 0.45]);
  }
  b.quad('metall', V(-L / 2, -D * 0.4, -B * 0.27), V(-L / 2, -D * 0.4, B * 0.27), V(-L / 2, D * 0.75, B * 0.27), V(-L / 2, D * 0.75, -B * 0.27), col);
}
export function freighter(wreck = false): Builder {
  const b = new Builder(), h = wreck ? hex(0x8a5136) : hex(0x35454d), w: Col = wreck ? [0.62, 0.5, 0.4] : [0.95, 0.93, 0.87];
  b.ao = false; hull(b, 6.4, 1.5, 1.0, h, wreck ? hex(0x70402a) : hex(0x8d3424));
  b.box('putz', -1.2, 0.6, 0, 1.5, 0.55, 1.05, w).box('putz', -1.05, 1.15, 0, 1.0, 0.45, 0.95, w).box('holz', -0.95, 1.6, 0, 1.1, 0.06, 1.35, BROWN);
  for (const s of [0, 2]) for (let i = 0; i < 4; i++) b.win(-1.75 + i * 0.36, 0.78, s ? -0.52 : 0.52, s, 0.16, 0.2, undefined, false);
  for (let i = 0; i < 3; i++) b.win(-0.55, 1.25, -0.3 + i * 0.3, 1, 0.2, 0.24, undefined, false);
  if (!wreck) b.tilt(-1.45, 1.55, 0, new THREE.Euler(0, 0, 0.09), () => b.lathe('farbe', 0, 0, 0, [[0.24, 0], [0.24, 0.62]], 16, hex(0xb8432f)).lathe('farbe', 0, 0.62, 0, [[0.245, 0], [0.245, 0.26], [0.18, 0.26], [0.18, 0]], 16, DARK));
  for (const x of [0.35, 1.5]) b.box('metall', x, 0.6, 0, 0.8, 0.16, 0.8, hex(0x6c5a48)); b.box('metall', 2.6, 0.72, 0, 0.3, 0.2, 0.3, DARK);
  b.bar('holz', V(0.95, 0.6, 0), V(0.95, 2.6, 0), 0.08, BROWN).bar('holz', V(0.95, 0.95, 0), V(1.9, 1.8, 0.2), 0.05, BROWN).bar('holz', V(0.95, 0.95, 0), V(0.05, 1.75, -0.2), 0.05, BROWN).bar('metall', V(0.95, 2.6, 0), V(2.9, 0.8, 0), 0.015, DARK).bar('metall', V(0.95, 2.6, 0), V(-1, 1.6, 0), 0.015, DARK);
  return b;
}
export function zeppelin(): Builder {
  const b = new Builder(), L = 8; b.ao = false;
  const prof: [number, number][] = []; for (let i = 0; i <= 18; i++) { const t = i / 18; prof.push([0.98 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.82)), 0.72) + 0.001, (t - 0.5) * L]); }
  b.tilt(0, 0, 0, new THREE.Euler(0, 0, -Math.PI / 2), () => { b.lathe('stoff', 0, 0, 0, prof.map(([r, y]) => [r, -y] as [number, number]).reverse(), 24, [0.80, 0.80, 0.77]); });
  for (const r of [-2.4, -1.4, -0.4, 0.6, 1.6, 2.5]) { const t = 0.5 + r / L, R = 0.98 * Math.pow(Math.sin(Math.PI * Math.pow(1 - t, 0.82)), 0.72) + 0.012; b.tilt(r, 0, 0, new THREE.Euler(0, 0, -Math.PI / 2), () => b.lathe('stoff', 0, 0, 0, [[R, -0.02], [R, 0.02]], 24, [0.55, 0.56, 0.55])); }
  for (let k = 0; k < 4; k++) b.tilt(-3.2, 0, 0, new THREE.Euler((k * Math.PI) / 2, 0, 0), () => b.quad('stoff', V(-0.55, 0.3, 0), V(0.75, 0.55, 0), V(0.2, 1.25, 0), V(-0.6, 1.25, 0), hex(0xb8432f)));
  b.box('putz', 1.3, -1.28, 0, 1.5, 0.36, 0.44, [0.9, 0.87, 0.78]); for (const s of [0, 2]) for (let i = 0; i < 5; i++) b.win(0.75 + i * 0.27, -1.18, s ? -0.22 : 0.22, s, 0.16, 0.18, undefined, false);
  for (const s of [-1, 1]) { b.box('metall', -0.6, -0.85, s * 0.95, 0.5, 0.26, 0.24, STEEL).bar('metall', V(-0.6, -0.6, s * 0.95), V(-0.6, -0.4, s * 0.75), 0.05, DARK).box('holz', -0.88, -1.02, s * 0.95, 0.03, 0.62, 0.06, BROWN); }
  return b;
}
