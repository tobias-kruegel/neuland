import { hash2, nextRandom } from './rng';

/** Felder je Kartenseite. */
export const N = 128;
export const DAM = { x0: 47, x1: 81, z: 7 };
export const START_SEA = -38;
export const MIN_SEA = -92;
export const OLD_HARBOR = { x: 78, z: 88 };

export interface WorldParcel {
  id: number;
  cx: number;
  cz: number;
  tiles: number[];
  meanH: number;
}
export interface World {
  seed: number;
  /** Höhe in Metern je Gitterecke, (N+1)². */
  verts: Float32Array;
  /** mittlere Höhe je Feld. */
  tile: Float32Array;
  parcelOf: Int16Array;
  parcels: WorldParcel[];
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Weiches Wertrauschen, −1 bis 1. */
export function noise(x: number, y: number, seed: number): number {
  const xi = Math.floor(x), yi = Math.floor(y);
  const fx = x - xi, fy = y - yi;
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
  const v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const a = lerp(hash2(xi, yi, seed), hash2(xi + 1, yi, seed), u);
  const b = lerp(hash2(xi, yi + 1, seed), hash2(xi + 1, yi + 1, seed), u);
  return lerp(a, b, v) * 2 - 1;
}
export function fbm(x: number, y: number, seed: number, oct = 4): number {
  let s = 0, a = 0.5, f = 1;
  for (let i = 0; i < oct; i++) {
    s += a * noise(x * f, y * f, seed + i * 101);
    a *= 0.5;
    f *= 2.03;
  }
  return s;
}

const PROFILE: [number, number][] = [
  [0, 15], [7, 8], [13, -4], [22, -32], [30, -40], [44, -60], [62, -86], [74, -112], [95, -150], [200, -170],
];
function profile(r: number): number {
  for (let i = 1; i < PROFILE.length; i++) {
    const [r1, h1] = PROFILE[i], [r0, h0] = PROFILE[i - 1];
    if (r <= r1) return lerp(h0, h1, (r - r0) / (r1 - r0));
  }
  return -170;
}

/** Geländehöhe in Metern an beliebiger Stelle (Einheit: Felder), auch außerhalb der Karte. */
export function heightAt(x: number, z: number, seed: number): number {
  const dx = x - 62, dz = z - 72;
  const warp = 1 + 0.26 * noise(x / 26, z / 26, seed + 7) + 0.1 * noise(x / 9, z / 9, seed + 8);
  const r = Math.hypot(dx, dz * 1.06) * warp;
  let h = profile(r);
  h += fbm(x / 17, z / 17, seed + 20) * 17 * smooth(18, 32, r);
  h += fbm(x / 7, z / 7, seed + 40, 3) * 3.4;
  // Geschützte, sanft geneigte Mulde des alten Hafens
  const hd = Math.hypot(x - OLD_HARBOR.x, z - OLD_HARBOR.z);
  h = lerp(h, -33 + fbm(x / 6, z / 6, seed + 60, 2) * 2, (1 - smooth(5, 12, hd)) * 0.95);
  // Gebirgsriegel im Norden, unterbrochen durch die Dammlücke
  const gap = smooth(DAM.x0 - 10, DAM.x0, x) * (1 - smooth(DAM.x1, DAM.x1 + 10, x));
  const wall = (1 - smooth(9, 24, z)) * (0.25 + 0.75 * smooth(-60, 2, z));
  const crest = 34 + 34 * fbm(x / 15, z / 11, seed + 80, 5) + 13 * Math.abs(noise(x / 6, z / 6, seed + 90));
  h = lerp(h, crest, wall * (1 - gap));
  const channel = (1 - smooth(14, 34, z)) * gap;
  h = lerp(h, -84 + fbm(x / 8, z / 8, seed + 95, 3) * 8, channel);
  return h;
}

const cache = new Map<number, World>();
export function getWorld(seed: number): World {
  let w = cache.get(seed);
  if (!w) {
    w = build(seed);
    if (cache.size > 3) cache.clear();
    cache.set(seed, w);
  }
  return w;
}

function build(seed: number): World {
  const V = N + 1;
  const verts = new Float32Array(V * V);
  for (let z = 0; z < V; z++) for (let x = 0; x < V; x++) verts[z * V + x] = heightAt(x, z, seed);
  const tile = new Float32Array(N * N);
  for (let z = 0; z < N; z++)
    for (let x = 0; x < N; x++) {
      const i = z * V + x;
      tile[z * N + x] = (verts[i] + verts[i + 1] + verts[i + V] + verts[i + V + 1]) / 4;
    }
  // Parzellen: verschobenes Raster, jedes Feld gehört zum nächsten Mittelpunkt
  const rnd = { rng: seed ^ 0x5bd1e995 };
  const G = 8, S = N / G;
  const pts: { x: number; z: number }[] = [];
  for (let gz = 0; gz < G; gz++)
    for (let gx = 0; gx < G; gx++)
      pts.push({ x: (gx + 0.5 + (nextRandom(rnd) - 0.5) * 0.62) * S, z: (gz + 0.5 + (nextRandom(rnd) - 0.5) * 0.62) * S });
  const parcelOf = new Int16Array(N * N);
  const parcels: WorldParcel[] = pts.map((p, id) => ({ id, cx: p.x, cz: p.z, tiles: [], meanH: 0 }));
  for (let z = 0; z < N; z++)
    for (let x = 0; x < N; x++) {
      if (z < 22) { parcelOf[z * N + x] = -1; continue; } // Gebirge und Dammvorfeld sind Staatsland
      let best = 0, bd = 1e9;
      const px = x + 0.5 + noise(x / 7, z / 7, seed + 300) * 1.6, pz = z + 0.5 + noise(x / 7, z / 7, seed + 301) * 1.6;
      for (let i = 0; i < pts.length; i++) {
        const d = (pts[i].x - px) ** 2 + (pts[i].z - pz) ** 2;
        if (d < bd) { bd = d; best = i; }
      }
      parcelOf[z * N + x] = best;
      parcels[best].tiles.push(z * N + x);
    }
  for (const p of parcels) if (p.tiles.length) p.meanH = p.tiles.reduce((s, t) => s + tile[t], 0) / p.tiles.length;
  // Fortlaufende Nummern ohne leere Parzellen
  const kept = parcels.filter((p) => p.tiles.length >= 60);
  const remap = new Map(kept.map((p, i) => [p.id, i]));
  for (let i = 0; i < parcelOf.length; i++) parcelOf[i] = remap.get(parcelOf[i]) ?? -1;
  kept.forEach((p, i) => (p.id = i));
  return { seed, verts, tile, parcelOf, parcels: kept };
}

export function dryFraction(w: World, parcel: number, sea: number): number {
  const p = w.parcels[parcel];
  let n = 0;
  for (const t of p.tiles) if (w.tile[t] > sea) n++;
  return n / p.tiles.length;
}
