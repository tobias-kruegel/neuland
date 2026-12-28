/** Fahrzeuge, Boote und Straßeneinrichtung. Freie Entwürfe im Stil der Dreißigerjahre, ohne Vorbild einer Marke. Fahrtrichtung ist +z. */
import * as THREE from 'three';
import { Builder, hex, type Col } from './builder';
import { boat, conifer, leafTree } from './models';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const W: Col = [1, 1, 1], BLACK = hex(0x1d1e1f), RUBBER = hex(0x232322), CHROME = hex(0xb9bec0), WOOD = hex(0x8a6846), DARK = hex(0x3d3f40), LEATHER = hex(0x6a4128), CREAM: Col = [0.95, 0.92, 0.84];

function wheel(b: Builder, x: number, z: number, r: number, w: number, hub: Col = CHROME) {
  b.tilt(x, r, z, new THREE.Euler(0, 0, Math.PI / 2), () => b.lathe('farbe', 0, 0, 0, [[0, -w / 2], [r * 0.93, -w / 2], [r, -w * 0.25], [r, w * 0.25], [r * 0.93, w / 2], [0, w / 2]], 14, RUBBER).lathe('farbe', 0, 0, 0, [[0, -w / 2 - 0.006], [r * 0.6, -w / 2 - 0.004], [r * 0.6, w / 2 + 0.004], [0, w / 2 + 0.006]], 12, hub));
}
/** Speichenrad */
function spokes(b: Builder, x: number, z: number, r: number, col: Col = WOOD, thick = 0.035) {
  b.tilt(x, r, z, new THREE.Euler(0, 0, Math.PI / 2), () => {
    b.lathe('farbe', 0, 0, 0, [[r * 0.88, -thick / 2], [r, -thick / 2], [r, thick / 2], [r * 0.88, thick / 2], [r * 0.88, -thick / 2]], 16, col).cyl('farbe', 0, -thick, 0, r * 0.16, thick * 2, col, 8);
    for (let k = 0; k < 4; k++) b.at(0, 0, 0, (k * Math.PI) / 4, () => b.box('farbe', 0, -thick * 0.25, 0, r * 1.85, thick * 0.5, thick * 0.6, col));
  });
}
/** Geschwungener Kotflügel über einem Rad */
function fender(b: Builder, x: number, z: number, r: number, w: number, tail: number) {
  const n = 7, p = (i: number) => { const a = Math.PI * (0.04 + (0.96 * i) / n); return [z + Math.cos(a) * r - (i / n) ** 3 * tail, r * 0.72 + Math.sin(a) * r * 0.86 - (i / n) ** 4 * r * 0.35] as const; };
  for (let i = 0; i < n; i++) { const [z0, y0] = p(i), [z1, y1] = p(i + 1); b.quad('lack', V(x + w / 2, y0, z0), V(x + w / 2, y1, z1), V(x - w / 2, y1, z1), V(x - w / 2, y0, z0), W); b.quad('farbe', V(x - w / 2, y0 - 0.012, z0), V(x - w / 2, y1 - 0.012, z1), V(x + w / 2, y1 - 0.012, z1), V(x + w / 2, y0 - 0.012, z0), BLACK); for (const s of [-1, 1]) { const q = [V(x + (s * w) / 2, y0, z0), V(x + (s * w) / 2, y0 - 0.03, z0), V(x + (s * w) / 2, y1 - 0.03, z1), V(x + (s * w) / 2, y1, z1)]; if (s < 0) q.reverse(); b.quad('lack', q[0], q[1], q[2], q[3], W); } }
}
function lamps(b: Builder, y: number, z: number, x: number, r = 0.042) { for (const s of [-1, 1]) b.tilt(s * x, y, z, new THREE.Euler(Math.PI / 2, 0, 0), () => b.lathe('metall', 0, 0, 0, [[0, -0.05], [r * 0.7, -0.03], [r, 0.03]], 10, CHROME).lathe('farbe', 0, 0.03, 0, [[r, 0], [0, 0.012]], 10, [1, 0.96, 0.78])); }
function hood(b: Builder, z0: number, z1: number, y: number, h: number, w: number) {
  b.profile('lack', [[z0, y], [z1, y], [z1, y + h * 0.94], [z0, y + h]], w * 0.82).box('lack', 0, y + h * 0.95, (z0 + z1) / 2, w * 0.4, 0.02, z1 - z0);
  b.box('metall', 0, y - 0.02, z1 + 0.01, w * 0.56, h * 1.02, 0.035, CHROME); for (let i = -2; i <= 2; i++) b.box('farbe', i * w * 0.095, y + 0.01, z1 + 0.018, 0.013, h * 0.88, 0.035, BLACK);
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) b.box('farbe', s * w * 0.412, y + h * 0.3, z0 + 0.06 + ((z1 - z0 - 0.1) * i) / 5, 0.006, h * 0.4, 0.016, BLACK);
}

export type VehicleKind = 'limousine' | 'cabrio' | 'laster' | 'bus' | 'wagen' | 'rad' | 'karren';
export interface VehicleDef { make: () => Builder; length: number; speed: number; colors: number[] }
const CAR = [0x7c2222, 0x1f3d52, 0x24452f, 0x2b2a2c, 0xc9b98f, 0x5a6d73, 0x8a5a2a, 0x3d2f4d], WORK = [0x2f5d62, 0x8d3b24, 0x4a5a34, 0xb28a3c, 0x40505f];
function chassis(b: Builder, L: number, w: number, r: number, zf: number, zr: number, hub: Col, tail = 0.12) {
  for (const s of [-1, 1]) { wheel(b, s * (w / 2 - 0.045), zf, r, 0.07, hub); wheel(b, s * (w / 2 - 0.045), zr, r, 0.07, hub); fender(b, s * (w / 2 - 0.03), zf, r * 1.32, 0.115, tail); fender(b, s * (w / 2 - 0.03), zr, r * 1.32, 0.115, 0.02); b.box('farbe', s * (w / 2 - 0.02), r * 0.72, (zf + zr) / 2, 0.1, 0.018, zf - zr - r * 2.1, BLACK); }
  b.box('farbe', 0, r * 0.75, 0, w * 0.62, 0.05, L * 0.94, BLACK); for (const e of [1, -1]) b.box('metall', 0, r * 0.95, (e * L) / 2, w * 0.92, 0.035, 0.022, CHROME);
}
export const VEHICLES: Record<VehicleKind, VehicleDef> = {
  limousine: { length: 1.28, speed: 2.3, colors: CAR, make: () => {
    const b = new Builder(); b.ao = false; chassis(b, 1.26, 0.52, 0.125, 0.4, -0.38, CREAM); hood(b, 0.1, 0.5, 0.14, 0.2, 0.4);
    b.profile('lack', [[-0.56, 0.16], [0.13, 0.14], [0.13, 0.34], [-0.55, 0.34], [-0.6, 0.26]], 0.42);
    b.profile('glas', [[-0.53, 0.34], [0.11, 0.34], [0.04, 0.485], [-0.47, 0.49]], 0.385).profile('lack', [[-0.53, 0.49], [0.06, 0.48], [0.03, 0.515], [-0.42, 0.53]], 0.41);
    for (const s of [-1, 1]) { for (const z of [-0.5, -0.2, 0.06]) b.bar('lack', V(s * 0.196, 0.33, z), V(s * 0.192, 0.5, z - (z > 0 ? 0.05 : z < -0.4 ? -0.04 : 0)), 0.026); b.box('metall', s * 0.213, 0.29, -0.11, 0.012, 0.012, 0.05, CHROME).box('metall', s * 0.213, 0.29, -0.4, 0.012, 0.012, 0.05, CHROME); }
    b.tilt(0, 0.27, -0.63, new THREE.Euler(Math.PI / 2 - 0.12, 0, 0), () => b.cyl('farbe', 0, -0.03, 0, 0.12, 0.06, RUBBER, 14)); lamps(b, 0.3, 0.5, 0.17); return b;
  } },
  cabrio: { length: 1.2, speed: 2.6, colors: CAR, make: () => {
    const b = new Builder(); b.ao = false; chassis(b, 1.18, 0.5, 0.125, 0.38, -0.36, hex(0xb8432f)); hood(b, 0.06, 0.5, 0.14, 0.18, 0.38);
    b.profile('lack', [[-0.55, 0.2], [-0.4, 0.14], [0.08, 0.14], [0.08, 0.32], [-0.36, 0.31], [-0.56, 0.26]], 0.4).box('farbe', 0, 0.315, -0.13, 0.33, 0.008, 0.36, LEATHER).box('farbe', 0, 0.3, -0.31, 0.33, 0.13, 0.05, LEATHER);
    b.tilt(0, 0.31, 0.07, new THREE.Euler(-0.3, 0, 0), () => b.box('glas', 0, 0, 0, 0.33, 0.13, 0.012).box('metall', 0, 0.125, 0, 0.35, 0.014, 0.018, CHROME)).box('stoff', 0, 0.3, -0.42, 0.36, 0.06, 0.12, hex(0x3a3227));
    driver(b, -0.08, 0.27, -0.16, hex(0x6a5a40)); driver(b, 0.09, 0.27, -0.16, hex(0xa9552f)); lamps(b, 0.29, 0.5, 0.16); return b;
  } },
  laster: { length: 1.7, speed: 1.75, colors: WORK, make: () => {
    const b = new Builder(); b.ao = false; chassis(b, 1.66, 0.58, 0.145, 0.56, -0.48, hex(0x8d3424), 0.1); hood(b, 0.36, 0.7, 0.18, 0.22, 0.42);
    b.profile('lack', [[0.02, 0.18], [0.38, 0.18], [0.38, 0.42], [0.02, 0.42]], 0.48).profile('glas', [[0.03, 0.42], [0.37, 0.42], [0.33, 0.58], [0.03, 0.58]], 0.45).profile('lack', [[-0.01, 0.58], [0.38, 0.58], [0.32, 0.62], [0.01, 0.62]], 0.5); for (const s of [-1, 1]) for (const z of [0.04, 0.35]) b.bar('lack', V(s * 0.23, 0.41, z), V(s * 0.23, 0.59, z - (z > 0.2 ? 0.03 : 0)), 0.03);
    b.box('holz', 0, 0.24, -0.42, 0.58, 0.05, 0.86, WOOD); for (const s of [-1, 1]) b.box('holz', s * 0.28, 0.29, -0.42, 0.025, 0.15, 0.86, WOOD); for (const z of [-0.84, 0]) b.box('holz', 0, 0.29, z, 0.56, 0.15, 0.025, WOOD);
    for (const [x, z, h, w] of [[-0.13, -0.18, 0.22, 0.22], [0.13, -0.2, 0.18, 0.2], [-0.12, -0.46, 0.17, 0.24]]) b.box('holz', x, 0.29, z, w, h, 0.22, [0.92, 0.76, 0.54]);
    for (const [x, z] of [[0.14, -0.46], [0.13, -0.68], [-0.1, -0.7]]) b.lathe('holz', x, 0.29, z, [[0.08, 0], [0.1, 0.11], [0.08, 0.22], [0, 0.22]], 10, hex(0x7d5a41)); lamps(b, 0.33, 0.69, 0.2, 0.046); return b;
  } },
  bus: { length: 2.05, speed: 1.8, colors: [0xb23a2a, 0x2f5d62, 0xc08a2c], make: () => {
    const b = new Builder(); b.ao = false; chassis(b, 2.0, 0.62, 0.15, 0.68, -0.6, CREAM, 0.06); hood(b, 0.58, 0.86, 0.2, 0.22, 0.44);
    b.box('lack', 0, 0.18, -0.2, 0.58, 0.27, 1.6).box('glas', 0, 0.45, -0.2, 0.555, 0.2, 1.57).box('farbe', 0, 0.42, -0.2, 0.592, 0.035, 1.61, CREAM).profile('farbe', [[-1.02, 0.65], [0.62, 0.65], [0.56, 0.7], [-0.96, 0.71]], 0.61, CREAM);
    for (const s of [-1, 1]) for (let i = 0; i <= 7; i++) b.box('farbe', s * 0.276, 0.45, -0.98 + i * 0.223, 0.022, 0.21, 0.035, CREAM); for (const x of [-0.27, 0, 0.27]) for (const z of [-0.985, 0.585]) b.box('farbe', x, 0.45, z, 0.035, 0.21, 0.02, CREAM);
    b.box('farbe', 0, 0.71, 0.4, 0.34, 0.07, 0.03, BLACK).box('farbe', 0, 0.72, 0.417, 0.3, 0.045, 0.004, [0.95, 0.85, 0.5]).box('farbe', 0.292, 0.2, 0.42, 0.008, 0.42, 0.2, DARK); lamps(b, 0.35, 0.86, 0.21, 0.046); return b;
  } },
  // Pferd und Kutscher sind eigene Figuren
  wagen: { length: 2.0, speed: 0.95, colors: [0x6a7a4a, 0x8a5a36, 0x4a6a78], make: () => {
    const b = new Builder(); b.ao = false; for (const s of [-1, 1]) { spokes(b, s * 0.28, -0.72, 0.2, hex(0x9a4a2c)); spokes(b, s * 0.26, -0.12, 0.155, hex(0x9a4a2c)); b.bar('holz', V(s * 0.13, 0.24, 0), V(s * 0.17, 0.4, 0.98), 0.026, WOOD); b.quad('holz', ...(s > 0 ? [V(0.22, 0.28, 0.02), V(0.22, 0.28, -0.92), V(0.29, 0.5, -0.95), V(0.29, 0.5, 0.04)] : [V(-0.22, 0.28, -0.92), V(-0.22, 0.28, 0.02), V(-0.29, 0.5, 0.04), V(-0.29, 0.5, -0.95)]) as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3], WOOD); }
    b.box('holz', 0, 0.25, -0.45, 0.46, 0.04, 0.96, WOOD).box('lack', 0, 0.29, -0.93, 0.48, 0.2, 0.025).box('lack', 0, 0.29, 0.02, 0.48, 0.16, 0.025).box('holz', 0, 0.44, -0.08, 0.5, 0.03, 0.17, WOOD);
    for (const [x, z, r] of [[-0.12, -0.32, 0.12], [0.12, -0.36, 0.13], [0, -0.55, 0.14], [-0.13, -0.74, 0.12], [0.13, -0.74, 0.12], [0.02, -0.42, 0.1]]) b.lathe('stoff', x, 0.3, z, [[r * 0.85, 0], [r, r * 0.9], [r * 0.5, r * 1.7], [r * 0.3, r * 1.75], [r * 0.45, r * 2.1], [0, r * 2]], 9, hex(0xb29a6c)); return b;
  } },
  rad: { length: 0.62, speed: 1.35, colors: [0x1d1e1f, 0x23402f, 0x5a2020], make: () => {
    const b = new Builder(); b.ao = false; for (const z of [0.2, -0.2]) spokes(b, 0, z, 0.125, RUBBER, 0.014);
    for (const [p, q] of [[V(0, 0.125, -0.2), V(0, 0.13, 0)], [V(0, 0.13, 0), V(0, 0.29, -0.07)], [V(0, 0.27, -0.06), V(0, 0.29, 0.13)], [V(0, 0.13, 0), V(0, 0.26, 0.14)], [V(0, 0.125, -0.2), V(0, 0.27, -0.06)], [V(0, 0.125, 0.2), V(0, 0.34, 0.12)]]) b.bar('lack', p, q, 0.018);
    b.box('farbe', 0, 0.29, -0.08, 0.05, 0.02, 0.1, LEATHER).box('metall', 0, 0.34, 0.11, 0.2, 0.014, 0.014, CHROME); return b;
  } },
  karren: { length: 0.8, speed: 0.55, colors: [0x7a5a3a, 0x5a6a4a], make: () => {
    const b = new Builder(); b.ao = false; for (const s of [-1, 1]) { spokes(b, s * 0.19, 0.12, 0.13); b.bar('holz', V(s * 0.13, 0.24, 0.05), V(s * 0.13, 0.27, -0.36), 0.022, WOOD); }
    b.box('lack', 0, 0.18, 0.14, 0.33, 0.13, 0.46); for (const [x, z, c] of [[-0.08, 0.02, 0xc8552c], [0.08, 0.05, 0x8aa23c], [-0.07, 0.24, 0xd9b13c], [0.08, 0.26, 0xb23a2a]]) b.lathe('farbe', x, 0.3, z, [[0.075, 0], [0.06, 0.05], [0, 0.07]], 8, hex(c)); return b;
  } },
};
/** Sitzende Halbfigur in offenen Wagen und Booten */
function driver(b: Builder, x: number, y: number, z: number, coat: Col, hat: Col = DARK) {
  b.lathe('stoff', x, y, z, [[0.06, 0], [0.075, 0.12], [0.03, 0.17], [0, 0.17]], 8, coat).lathe('farbe', x, y + 0.16, z, [[0.02, 0], [0.043, 0.035], [0.04, 0.07], [0, 0.09]], 8, hex(0xd9a47e)).lathe('farbe', x, y + 0.225, z, [[0.062, 0], [0.05, 0.012], [0.042, 0.045], [0, 0.05]], 9, hat);
}

export type BoatKind = 'kutter' | 'segler' | 'ruderboot';
export const BOATS: Record<BoatKind, () => Builder> = {
  // boat() zeigt nach +x; gedreht nach +z
  kutter: () => { const b = new Builder(); b.ao = false; b.at(0, -0.12, 0, -Math.PI / 2, () => { boat(b, 1.7, hex(0x2f5d62)); b.box('holz', 0, 0.36, 0, 1.9, 0.02, 0.5, WOOD).box('putz', -0.45, 0.38, 0, 0.5, 0.4, 0.36, CREAM).box('holz', -0.43, 0.78, 0, 0.62, 0.04, 0.46, hex(0x8d3424)); for (const s of [0, 2]) b.win(-0.45, 0.52, s ? -0.18 : 0.18, s, 0.2, 0.15, undefined, false); b.win(-0.2, 0.52, 0, 1, 0.2, 0.15, undefined, false).bar('holz', V(0.25, 0.36, 0), V(0.25, 1.5, 0), 0.045, WOOD).bar('holz', V(0.25, 0.7, 0), V(-0.35, 1.25, 0), 0.03, WOOD).bar('metall', V(0.25, 1.48, 0), V(1.25, 0.46, 0), 0.01, DARK).bar('metall', V(0.25, 1.48, 0), V(-0.75, 0.8, 0), 0.01, DARK); b.quad('stoff', V(0.28, 0.6, 0.01), V(0.95, 0.52, 0.01), V(0.6, 0.98, 0.01), V(0.28, 1.35, 0.01), hex(0x7a5a48)); for (const [x, z] of [[0.62, 0.1], [0.75, -0.08]]) b.lathe('holz', x, 0.38, z, [[0.07, 0], [0.085, 0.08], [0.07, 0.16], [0, 0.16]], 8, WOOD); driver(b, 0.05, 0.4, 0.12, hex(0xc9a23c), hex(0xc9a23c)); }); return b; },
  segler: () => { const b = new Builder(); b.ao = false; b.at(0, -0.1, 0, -Math.PI / 2, () => { boat(b, 1.35, CREAM); b.box('holz', 0, 0.3, 0, 1.4, 0.02, 0.36, WOOD).bar('holz', V(0.15, 0.3, 0), V(0.15, 2.3, 0), 0.035, WOOD).bar('holz', V(0.15, 0.5, 0), V(-0.85, 0.52, 0.1), 0.025, WOOD); const n = 6; for (let i = 0; i < n; i++) { const a = i / n, c = (i + 1) / n, w = (t: number) => 1 - t, y = (t: number) => 0.56 + t * 1.68, g = (t: number) => Math.sin(t * Math.PI) * 0.12 + 0.05; b.quad('stoff', V(0.12, y(a), 0), V(0.12 - w(a) * 0.95, y(a), g(a)), V(0.12 - w(c) * 0.95, y(c), g(c)), V(0.12, y(c), 0), [0.97, 0.94, 0.86]); } b.quad('stoff', V(0.2, 0.55, 0), V(0.95, 0.4, 0.03), V(0.2, 1.9, 0), V(0.2, 1.9, 0), hex(0xb8432f)); driver(b, -0.4, 0.32, -0.08, hex(0xf0ece0), hex(0x2f4a5a)); }); return b; },
  ruderboot: () => { const b = new Builder(); b.ao = false; b.at(0, -0.08, 0, -Math.PI / 2, () => { boat(b, 0.95, hex(0x9a6a3a)); for (const x of [-0.25, 0.12]) b.box('holz', x, 0.18, 0, 0.1, 0.02, 0.36, WOOD); driver(b, -0.2, 0.2, 0, hex(0x5a6a72)); for (const s of [-1, 1]) b.bar('holz', V(-0.05, 0.27, s * 0.12), V(-0.25, 0.1, s * 0.75), 0.02, WOOD); }); return b; },
};

export type PropKind = 'laterne' | 'mast' | 'baum' | 'tanne' | 'busch' | 'beet' | 'bank' | 'saeule' | 'kiosk' | 'brunnen' | 'waesche' | 'heu' | 'stapel' | 'garten';
export const PROPS: Record<PropKind, () => Builder> = {
  laterne: () => { const b = new Builder(); b.lathe('metall', 0, 0, 0, [[0.065, 0], [0.05, 0.12], [0.022, 0.16], [0.018, 0.95], [0.03, 0.97]], 8, hex(0x2f3a38)).bar('metall', V(-0.12, 0.9, 0), V(0.12, 0.9, 0), 0.016, hex(0x2f3a38)).lathe('farbe', 0, 0.98, 0, [[0.03, 0], [0.065, 0.13], [0.06, 0.14]], 6, [1, 0.95, 0.76]).lathe('metall', 0, 1.12, 0, [[0.085, 0], [0.03, 0.07], [0, 0.12]], 6, hex(0x2f3a38)); return b; },
  mast: () => { const b = new Builder(); b.cyl('holz', 0, 0, 0, 0.045, 2.1, hex(0x6b543f), 7, 0.032).box('holz', 0, 1.85, 0, 0.62, 0.045, 0.05, hex(0x6b543f)); for (const x of [-0.26, 0.26]) b.cyl('farbe', x, 1.9, 0, 0.022, 0.06, [0.92, 0.93, 0.9], 6); return b; },
  baum: () => { const b = new Builder(); leafTree(b, 0, 0, 0.8, 33); return b; },
  tanne: () => { const b = new Builder(); conifer(b, 0, 0, 0.75, 41); return b; },
  busch: () => { const b = new Builder(); for (const [x, z, s] of [[-0.35, 0.1, 0.34], [0.05, -0.12, 0.42], [0.42, 0.14, 0.31]]) leafBush(b, x, z, s); return b; },
  beet: () => { const b = new Builder(); b.box('beton', 0, 0, 0, 1.2, 0.07, 0.7, [0.86, 0.83, 0.76]).box('farbe', 0, 0, 0, 1.1, 0.085, 0.6, hex(0x4a3626)); const c = [0xc9402f, 0xe8b93c, 0xf2ead8, 0xb45a8a, 0x7a5aa8]; for (let i = 0; i < 8; i++) for (let k = 0; k < 4; k++) { const x = -0.47 + i * 0.134, z = -0.22 + k * 0.147, h = 0.07 + ((i * 7 + k * 3) % 4) * 0.015; b.box('farbe', x, 0.08, z, 0.075, h, 0.075, hex(0x46602a)).lathe('farbe', x, 0.08 + h, z, [[0.045, 0], [0.05, 0.02], [0, 0.045]], 6, hex(c[(i + (k > 1 ? 2 : 0)) % 5])); } return b; },
  bank: () => { const b = new Builder(); for (const y of [0, 1, 2]) b.box('holz', 0, 0.17, -0.02 + y * 0.055, 0.72, 0.018, 0.045, WOOD); for (const y of [0.24, 0.31]) b.box('holz', 0, y, -0.06, 0.72, 0.045, 0.016, WOOD); for (const x of [-0.3, 0.3]) b.box('metall', x, 0, 0.03, 0.025, 0.17, 0.17, DARK).box('metall', x, 0.17, -0.07, 0.025, 0.2, 0.02, DARK); return b; },
  saeule: () => { const b = new Builder(); b.lathe('beton', 0, 0, 0, [[0.27, 0], [0.27, 0.12], [0.22, 0.14]], 16, [0.9, 0.87, 0.8]); const c = [0xc8a35a, 0x2f5d62, 0xb8432f, 0xf0e6cf, 0x46602a, 0xd98a3c]; b.lathe('farbe', 0, 0.14, 0, [[0.215, 0], [0.215, 0.85]], 16, [0.9, 0.86, 0.76]); for (let i = 0; i < 6; i++) b.at(0, 0, 0, (i * Math.PI) / 3, () => b.box('farbe', 0, 0.24 + (i % 2) * 0.12, 0.196, 0.17, 0.5, 0.03, hex(c[i])).box('farbe', 0, 0.5 + (i % 2) * 0.12, 0.2, 0.1, 0.12, 0.03, hex(c[(i + 3) % 6]))); b.lathe('metall', 0, 0.99, 0, [[0.27, 0], [0.27, 0.04], [0.2, 0.12], [0.05, 0.2], [0, 0.3]], 16, hex(0x4f7a63)); return b; },
  kiosk: () => { const b = new Builder(); b.lathe('lack', 0, 0, 0, [[0.5, 0], [0.5, 0.36]], 6, hex(0x2f5d62)).lathe('holz', 0, 0.36, 0, [[0.58, 0], [0.58, 0.04], [0.46, 0.04]], 6, [0.95, 0.8, 0.6]).lathe('glas', 0, 0.4, 0, [[0.42, 0], [0.42, 0.42]], 6).lathe('farbe', 0, 0.8, 0, [[0.5, 0], [0.5, 0.09]], 6, CREAM).lathe('stoff', 0, 0.89, 0, [[0.74, -0.08], [0.4, 0.14], [0.08, 0.34], [0, 0.5]], 6, hex(0xb8432f)); for (let i = 0; i < 6; i++) b.at(0, 0, 0, (i * Math.PI) / 3, () => b.box('farbe', 0, 0.36, 0.46, 0.04, 0.5, 0.04, CREAM)); for (const [x, c] of [[-0.12, 0xc8552c], [0.02, 0xe8d9b0], [0.14, 0x7a9a4a]]) b.box('farbe', x, 0.4, 0.47, 0.1, 0.06, 0.1, hex(c)); return b; },
  brunnen: () => { const b = new Builder(); b.lathe('pflaster', 0, 0, 0, [[0.36, 0], [0.36, 0.26], [0.27, 0.26], [0.27, 0.1]], 14, [0.95, 0.9, 0.82]).lathe('wasser', 0, 0.14, 0, [[0.28, 0], [0, 0.001]], 12); for (const x of [-0.33, 0.33]) b.box('holz', x, 0.2, 0, 0.05, 0.6, 0.05, WOOD); b.bar('holz', V(-0.36, 0.62, 0), V(0.36, 0.62, 0), 0.05, WOOD).gable(0, 0.78, 0, 0.8, 0.5, 0.24, hex(0x96573f), 'holz', WOOD, 0.05).bar('stoff', V(0, 0.3, 0), V(0, 0.62, 0), 0.012, hex(0xb29a6c)).lathe('holz', 0, 0.26, 0, [[0.05, 0], [0.065, 0.1]], 8, WOOD); return b; },
  waesche: () => { const b = new Builder(); for (const x of [-0.65, 0.65]) b.box('holz', x, 0, 0, 0.04, 0.62, 0.04, WOOD); b.bar('stoff', V(-0.65, 0.59, 0), V(0.65, 0.59, 0), 0.01, CREAM); const c: [number, number, number, number][] = [[-0.45, 0.26, 0.34, 0xf4f0e6], [-0.14, 0.2, 0.28, 0x7a9ab0], [0.12, 0.24, 0.36, 0xf4f0e6], [0.43, 0.22, 0.24, 0xb8553c]]; for (const [x, w, h, q] of c) for (let k = 0; k < 3; k++) { const u = (t: number) => 0.585 - h * t; b.quad('fahne', V(x - w / 2, u((k + 1) / 3), 0), V(x + w / 2, u((k + 1) / 3), 0), V(x + w / 2, u(k / 3), 0), V(x - w / 2, u(k / 3), 0), hex(q), [((k + 1) / 3) * 0.6, 0, ((k + 1) / 3) * 0.6, 0, (k / 3) * 0.6, 1, (k / 3) * 0.6, 1]); } return b; },
  heu: () => { const b = new Builder(); for (const [x, z, r] of [[0, 0, 0.42], [0.72, 0.3, 0.32]]) b.lathe('stoff', x, 0, z, [[r, 0], [r * 1.08, r * 0.5], [r * 0.7, r * 1.35], [0, r * 1.9]], 11, hex(0xc7a552)); return b; },
  stapel: () => { const b = new Builder(); b.box('holz', -0.2, 0, 0, 0.34, 0.3, 0.32, [0.88, 0.72, 0.5]).box('holz', 0.18, 0, 0.06, 0.28, 0.25, 0.28, [0.8, 0.64, 0.45]).box('holz', -0.14, 0.3, 0, 0.25, 0.22, 0.25, [0.92, 0.76, 0.54]); for (const [x, z] of [[0.45, -0.2], [0.24, -0.28]]) b.lathe('holz', x, 0, z, [[0.09, 0], [0.115, 0.13], [0.09, 0.27], [0, 0.27]], 10, hex(0x7d5a41)); return b; },
  // Gemüsegarten mit Reihen und Zaun
  garten: () => { const b = new Builder(); b.box('farbe', 0, 0, 0, 1.5, 0.05, 1.3, hex(0x5a4230)); for (let r = 0; r < 5; r++) for (let i = 0; i < 8; i++) b.lathe('farbe', -0.62 + i * 0.177, 0.05, -0.5 + r * 0.25, [[0.055, 0], [0.065, 0.035], [0, r % 2 ? 0.09 : 0.06]], 6, hex([0x5f7d34, 0x7f9a4a, 0x4a6a34, 0x8a9a3c, 0x3f5f3a][r])); const c: Col = [0.8, 0.74, 0.64]; for (const [a, z, d, e] of [[-0.8, -0.7, 0.8, -0.7], [-0.8, 0.7, 0.8, 0.7], [-0.8, -0.7, -0.8, 0.7], [0.8, -0.7, 0.8, 0.7]]) { b.bar('holz', V(a, 0.17, z), V(d, 0.17, e), 0.025, c); for (let i = 0; i <= 7; i++) b.box('holz', a + ((d - a) * i) / 7, 0, z + ((e - z) * i) / 7, 0.032, 0.23, 0.032, c); } return b; },
};
function leafBush(b: Builder, x: number, z: number, s: number) {
  for (let i = 0; i < 13; i++) { const a = i * 2.4, e = Math.asin(Math.min(1, i / 12)), n = V(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)), r = n.clone().cross(V(0.3, 1, 0.2)).normalize(), u = r.clone().cross(n).normalize(), k = 0.5 + n.y * 0.4; b.card('laub', V(x, s * 0.45, z).addScaledVector(n, s * 0.45), r.multiplyScalar(s * 0.5), u.multiplyScalar(s * 0.5), n.add(V(0, 0.4, 0)).normalize(), [k, k, k * 0.95]); }
}
