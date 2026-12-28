/** Wegenetz als Fahrbahn: Anschlüsse, Pflasterung und Kurven. Reine Rechnung, ohne Darstellung. */
import { BUILDINGS } from '../sim/data';
import type { GameState } from '../sim/types';
import { N } from '../sim/world';

/** 0 Ost (+x), 1 Süd (+z), 2 West, 3 Nord. Rechts von Richtung d liegt (d + 1) % 4. */
export const DX = [1, 0, -1, 0], DZ = [0, 1, 0, -1], STEP = [1, N, -1, -N];
export interface Net {
  tiles: number[];
  /** Bit d gesetzt: Anschluss in Richtung d */
  conn: Uint8Array;
  road: Uint8Array;
  paved: Uint8Array;
}
export const degree = (c: number) => (c & 1) + ((c >> 1) & 1) + ((c >> 2) & 1) + ((c >> 3) & 1);

export function buildNet(s: GameState): Net {
  const conn = new Uint8Array(N * N), road = new Uint8Array(N * N), paved = new Uint8Array(N * N);
  for (const t of s.roads) road[t] = 1;
  for (const t of s.roads) {
    const x = t % N, z = (t - x) / N;
    for (let d = 0; d < 4; d++) { const X = x + DX[d], Z = z + DZ[d]; if (X >= 0 && Z >= 0 && X < N && Z < N && road[Z * N + X]) conn[t] |= 1 << d; }
  }
  // Pflaster liegt vor besseren Häusern und öffentlichen Bauten
  for (const b of s.buildings) {
    if (!(b.kind === 'rathaus' || b.kind === 'akademie' || (b.kind === 'haus' && b.tier >= 2))) continue;
    const n = BUILDINGS[b.kind].size, r = 2;
    for (let z = Math.max(0, b.z - r); z < Math.min(N, b.z + n + r); z++) for (let x = Math.max(0, b.x - r); x < Math.min(N, b.x + n + r); x++) if (road[z * N + x]) paved[z * N + x] = 1;
  }
  return { tiles: s.roads.slice(), conn, road, paved };
}

/**
 * Weg durch ein Feld (Kantenlänge 2) von der Einfahrt mit Richtung `din` zur Ausfahrt mit Richtung `dout`.
 * `off` ist der Abstand rechts der Mitte, negativ heißt links.
 */
export function pathLength(din: number, dout: number, off: number): number {
  const turn = (dout - din + 4) % 4;
  if (turn === 0) return 2;
  if (turn === 2) return 2 + Math.PI * Math.abs(off);
  return (Math.PI / 2) * (turn === 1 ? 1 - off : 1 + off);
}
export interface Pose { x: number; z: number; dx: number; dz: number }
/** Lage nach Strecke `d`, bezogen auf die Feldmitte; (dx, dz) ist die Blickrichtung. */
export function pathPose(din: number, dout: number, off: number, d: number, out: Pose): Pose {
  const turn = (dout - din + 4) % 4, fx = DX[din], fz = DZ[din], r = (din + 1) % 4, rx = DX[r], rz = DZ[r];
  if (turn === 0) { out.x = fx * (d - 1) + rx * off; out.z = fz * (d - 1) + rz * off; out.dx = fx; out.dz = fz; return out; }
  if (turn === 2) {
    const R = Math.abs(off), arc = Math.PI * R;
    if (d < 1) { out.x = fx * (d - 1) + rx * off; out.z = fz * (d - 1) + rz * off; out.dx = fx; out.dz = fz; return out; }
    if (d > 1 + arc) { const e = d - 1 - arc; out.x = -fx * e - rx * off; out.z = -fz * e - rz * off; out.dx = -fx; out.dz = -fz; return out; }
    const b = (d - 1) / (R || 1), c = Math.cos(b), s = Math.sin(b), q = Math.sign(off);
    out.x = rx * off * c + fx * R * s; out.z = rz * off * c + fz * R * s; out.dx = -rx * q * s + fx * c; out.dz = -rz * q * s + fz * c; return out;
  }
  const side = turn === 1 ? 1 : -1, R = 1 - side * off, a = d / R, c = Math.cos(a), s = Math.sin(a);
  out.x = -fx + side * rx + (-side * rx * c + fx * s) * R; out.z = -fz + side * rz + (-side * rz * c + fz * s) * R;
  out.dx = side * rx * s + fx * c; out.dz = side * rz * s + fz * c;
  return out;
}
/** Nächste Richtung: geradeaus bevorzugt, Wenden nur in der Sackgasse. */
export function nextDir(conn: number, din: number, r: number, straight = 0.55): number {
  const back = (din + 2) % 4, open: number[] = [];
  for (let d = 0; d < 4; d++) if (d !== back && conn & (1 << d)) open.push(d);
  if (!open.length) return back;
  if (open.includes(din)) { if (open.length === 1 || r < straight) return din; r = (r - straight) / (1 - straight); const rest = open.filter((d) => d !== din); return rest[Math.min(rest.length - 1, Math.floor(r * rest.length))]; }
  return open[Math.min(open.length - 1, Math.floor(r * open.length))];
}
