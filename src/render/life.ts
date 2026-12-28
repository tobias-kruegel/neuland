/**
 * Leben auf der Insel: Menschen, Tiere, Verkehr, Boote und Kleinteile (Spec 008).
 * Reine Darstellung: liest den Spielstand, ändert ihn nie.
 */
import * as THREE from 'three';
import { BUILDINGS, type BuildingKind } from '../sim/data';
import { occupancy } from '../sim/core';
import { hash2 } from '../sim/rng';
import type { Building, GameState } from '../sim/types';
import { getWorld, N } from '../sim/world';
import { Builder, materials, type Mat } from './builder';
import { Crowd, type FigureKind, type Folk } from './figures';
import type { Model } from './models';
import { buildNet, degree, DX, DZ, nextDir, pathLength, pathPose, STEP, type Net, type Pose } from './roads';
import { doorTile, type Terrain } from './terrain';
import { M, TILE, tx, wx } from './units';
import { BOATS, PROPS, VEHICLES, type BoatKind, type PropKind, type VehicleKind } from './vehicles';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const LIMITS = { hoch: { folk: 560, cars: 110, grass: 5200 }, mittel: { folk: 320, cars: 60, grass: 2200 }, niedrig: { folk: 120, cars: 24, grass: 0 } };
const C = (a: number[]) => a.map((h) => new THREE.Color(h));
const COATS: Record<Folk, THREE.Color[]> = {
  mann: C([0x6b5a45, 0x4a5561, 0x7a6a50, 0x3f4a3c, 0x8a7358, 0x9a9488]), herr: C([0x2e3238, 0x4a4038, 0x5b5f62, 0x37424c, 0x6a5a48]), frau: C([0xb8553c, 0x6f8fa3, 0xd9c08a, 0x8a5a78, 0x5f7a5a, 0xe4dccb]),
  dame: C([0xc23b3b, 0x2f6a72, 0xe0b04a, 0x7a3f5c, 0xf0e4d0, 0x3f5a86]), kind: C([0xd98a3c, 0x4f86a0, 0xc9483a, 0xe8d27a, 0x6fa06a]), arbeiter: C([0x7f94a5, 0xcfc3a8, 0x8a6a4a, 0x9aa38c]),
};
const LOWER: Record<Folk, THREE.Color[]> = {
  mann: C([0x3a3a3c, 0x5a4a38, 0x4a4f55]), herr: C([0x2a2c30, 0x3d3833, 0x4a4e52]), frau: C([0x4a5a6a, 0x7a4a3a, 0x5a5a3f, 0x3f3a4a]), dame: C([0x2f3a4a, 0xc9b48a, 0x6a2f3a, 0x2f5a5a]), kind: C([0x4a3f35, 0x2f4a6a, 0x6a5a4a]), arbeiter: C([0x4a4a42, 0x5a4a3a, 0x3f4a5a]),
};
const HORSE = C([0x6a3f24, 0x4a2f20, 0x8a5a34, 0xb8a48c, 0x2f2622]), MANE = C([0x2a1d16, 0x1f1a18, 0xd8c39a]), COW = C([0xe8e0d2, 0x7a4a2c, 0x2f2a28, 0xb07a4a]), PATCH = C([0x3a2a22, 0xe8e0d2, 0xe0d8ca, 0xf0e6d6]), WOOL = C([0xe8e2d2, 0xd8d0bd]), FACE = C([0x3a322c, 0xd8cdb8]), DOG = C([0x8a5a34, 0x3a302a, 0xd8c4a0, 0xf0ece4]);
const pick = <T,>(a: T[], r: number) => a[Math.min(a.length - 1, Math.floor(r * a.length))];

/** Ortsfeste Menschen je Gebäude: x, z, Höhe über Grund, Tätigkeit, Blickrichtung */
type Spot = [number, number, number, 'arbeit' | 'warten' | 'sitzen' | 'kreis', number];
const SPOTS: Partial<Record<BuildingKind, Spot[]>> = {
  rathaus: [[-1.7, 2.45, 0.06, 'warten', 1.2], [-1.35, 2.6, 0.06, 'warten', -1.8], [-1.6, 2.8, 0.06, 'warten', 2.6], [1.5, 2.5, 0.06, 'warten', 0.6], [1.75, 2.75, 0.06, 'warten', -2.4], [2.3, 1.2, 0.06, 'warten', 1.5], [-2.4, 1.1, 0.06, 'kreis', 0.35]],
  park: [[0.71, 0.71, 0, 'sitzen', -2.36], [-0.71, 0.71, 0, 'sitzen', 2.36], [0, 0, 0.045, 'kreis', 0.92], [0, 0, 0.045, 'kreis', -0.98], [-1.5, 0.05, 0.04, 'warten', 1.6], [1.45, -0.1, 0.04, 'warten', -1.5], [0.05, 1.5, 0.04, 'warten', 3.0]],
  akademie: [[-1.0, 2.68, 0, 'warten', 1.4], [-0.65, 2.7, 0, 'warten', -1.6], [1.2, 2.72, 0, 'warten', 0.3], [1.9, 2.3, 0, 'sitzen', 0]],
  hof: [[-1.6, 0.35, 0, 'arbeit', 0.4], [0.3, 1.1, 0, 'arbeit', -0.6], [1.4, 0.5, 0, 'arbeit', 0.2], [-0.6, 2.0, 0, 'arbeit', 2.8], [-1.7, -0.7, 0, 'warten', 0]],
  saline: [[-0.92, -1.2, 0.1, 'arbeit', 1.57], [0.93, 0.1, 0.1, 'arbeit', -1.57], [-0.92, 1.4, 0.1, 'arbeit', 1.4], [0.93, 1.8, 0.1, 'arbeit', 1.57], [1.9, -0.95, 0, 'warten', 0]],
  hafen: [[0.1, 0.35, 0.25, 'arbeit', 0], [-0.4, 1.2, 0.25, 'warten', 2.2], [-0.75, 1.3, 0.25, 'warten', 1.2], [2.5, 1.2, 0.25, 'arbeit', -0.7], [-2.0, 0.5, 0.25, 'arbeit', 0.4], [0.2, 2.6, 0.22, 'warten', 0.1]],
  fischerei: [[0.35, 1.0, 0.19, 'arbeit', 0.5], [-1.0, 1.1, 0.19, 'arbeit', -0.8], [1.2, 0.5, 0.19, 'warten', 0]],
  baeckerei: [[-0.45, 1.55, 0, 'warten', 2.0], [-0.1, 1.5, 0, 'warten', -2.6], [0.75, 1.5, 0, 'warten', 3.1]], raeucherei: [[-0.6, 1.4, 0, 'arbeit', 2.6], [0.5, 1.5, 0, 'warten', -2.6]],
  forst: [[0.3, 0.75, 0, 'arbeit', 1.3], [1.55, 0.65, 0, 'arbeit', -1.4]], ziegelei: [[0.45, 1.35, 0, 'arbeit', -1.3], [0.3, 0.75, 0, 'arbeit', 1.3]], mine: [[-0.1, 1.35, 0, 'arbeit', -1.4], [0.1, 0.4, 0, 'warten', -2]],
  bohrturm: [[0.45, 0.8, 0.14, 'arbeit', 2.8], [-0.7, 0.45, 0.14, 'arbeit', 1.5], [1.2, 0.9, 0.14, 'warten', -2.4]], raffinerie: [[-0.1, 1.2, 0, 'arbeit', 1.5], [0.35, 2.5, 0, 'warten', 0]], glashuette: [[1.0, 1.6, 0, 'arbeit', 1.5], [-0.6, 1.6, 0, 'warten', 0.5]],
  radiowerk: [[0.6, 2.4, 0, 'warten', 1.4], [0.95, 2.45, 0, 'warten', -1.6], [-1.1, 2.4, 0, 'arbeit', -1.5]], lager: [[0.55, 1.45, 0.16, 'arbeit', 1.4], [-0.95, 1.4, 0.16, 'arbeit', -1.2]], feuerwache: [[-0.3, 1.45, 0, 'warten', 0.2]], luftschiffhafen: [[0.2, 2.4, 0, 'warten', 1.0], [0.6, 2.7, 0, 'warten', -1.5], [2.0, 1.6, 0, 'arbeit', 0.6], [-1.4, 3.2, 0, 'warten', 0.5]],
};

/** Vervielfältigtes Modell aus dem Baukasten; „lack“ trägt die Farbe des einzelnen Stücks. */
class Swarm {
  parts: { mat: Mat; mesh: THREE.InstancedMesh }[] = [];
  n = 0; cap = 0;
  constructor(private b: Builder, private parent: THREE.Object3D, cap: number) { this.grow(cap); }
  private grow(cap: number) {
    const old = this.parts, m = materials(); this.cap = cap;
    this.parts = this.b.parts().map(({ mat, geo }, i) => {
      const q = new THREE.InstancedMesh(geo, m[mat], cap); q.castShadow = mat !== 'glas' && mat !== 'wasser'; q.receiveShadow = true; q.frustumCulled = false; q.count = 0;
      if (mat === 'lack' || mat === 'gras' || mat === 'stoff') q.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3);
      if (old[i]) { (q.instanceMatrix.array as Float32Array).set(old[i].mesh.instanceMatrix.array as Float32Array); if (q.instanceColor && old[i].mesh.instanceColor) (q.instanceColor.array as Float32Array).set(old[i].mesh.instanceColor!.array as Float32Array); }
      this.parent.add(q); return { mat, mesh: q };
    });
    for (const o of old) { this.parent.remove(o.mesh); o.mesh.geometry.dispose(); o.mesh.dispose(); }
  }
  begin() { this.n = 0; }
  add(m: THREE.Matrix4, c?: THREE.Color, only: Mat = 'lack') {
    if (this.n >= this.cap) this.grow(this.cap * 2);
    for (const p of this.parts) { p.mesh.setMatrixAt(this.n, m); if (c && p.mat === only && p.mesh.instanceColor) p.mesh.setColorAt(this.n, c); }
    this.n++;
  }
  end() { for (const p of this.parts) { p.mesh.count = this.n; p.mesh.visible = this.n > 0; p.mesh.instanceMatrix.needsUpdate = true; if (p.mesh.instanceColor) p.mesh.instanceColor.needsUpdate = true; } }
}

interface Mover { t: number; din: number; dout: number; off: number; d: number; len: number; v: number; now: number; wait: number }
interface Walker extends Mover { kind: Folk; size: number; c1: THREE.Color; c2: THREE.Color; dog: THREE.Color | null; phase: number; mode: 0 | 1 | 2; k: number; hx: number; hz: number; crossing: boolean }
interface Car extends Mover { kind: VehicleKind; col: THREE.Color; id: number; L: number }
interface Door { t: number; x: number; z: number }
interface Still { x: number; y: number; z: number; ry: number; mode: Spot[3]; seed: number; r: number; kind: Folk }
interface Animal { x: number; z: number; kind: 'kuh' | 'schaf'; seed: number }
interface Boat { x: number; z: number; r: number; kind: BoatKind; dir: number; seed: number }

export class Life {
  group = new THREE.Group();
  enabled = true;
  net: Net | null = null;
  walkers: Walker[] = [];
  cars: Car[] = [];
  private limit = LIMITS.hoch;
  private crowds: Record<FigureKind, Crowd>;
  private movers = new THREE.Group();
  private fleet = {} as Record<VehicleKind, Swarm>;
  private boats: Boat[] = [];
  private boatSwarm = {} as Record<BoatKind, Swarm>;
  private props = {} as Record<PropKind, Swarm>;
  private spins = new Map<string, { swarm: Swarm; list: { m: THREE.Matrix4; b: Building }[]; at: THREE.Matrix4; speed: number; axis: 'x' | 'z' }>();
  private spinAngle = 0;
  private grass: Swarm; private flowers: Swarm;
  private grassAt = V(1e9, 0, 0);
  private wires: THREE.LineSegments;
  private doors: Door[] = []; private doorsAt = new Map<number, Door[]>();
  private still: Still[] = []; private animals: Animal[] = [];
  private target = { folk: 0, cars: 0, town: 0 };
  private seed = 1; private boatKey = ''; private stillAge = 9; private uid = 0;
  private terrain!: Terrain;
  /** Fahrzeuge je Feld */
  private onTile = new Map<number, Car[]>();
  private crossing = new Map<number, number>();

  constructor() {
    const caps: Record<FigureKind, number> = { mann: 420, herr: 260, frau: 320, dame: 260, kind: 260, arbeiter: 420, radler: 80, pferd: 80, kuh: 120, schaf: 160, hund: 60 };
    this.crowds = Object.fromEntries((Object.keys(caps) as FigureKind[]).map((k) => [k, new Crowd(k, caps[k])])) as Record<FigureKind, Crowd>;
    for (const c of Object.values(this.crowds)) this.movers.add(c.mesh);
    for (const k of Object.keys(VEHICLES) as VehicleKind[]) this.fleet[k] = new Swarm(VEHICLES[k].make(), this.movers, 32);
    for (const k of Object.keys(BOATS) as BoatKind[]) this.boatSwarm[k] = new Swarm(BOATS[k](), this.movers, 16);
    for (const k of Object.keys(PROPS) as PropKind[]) this.props[k] = new Swarm(PROPS[k](), this.group, 32);
    const tuft = (b: Builder, h: number, w: number) => { b.ao = false; for (let i = 0; i < 3; i++) { const a = (i * Math.PI) / 3; b.card('gras', V(0, h, 0), V(Math.cos(a) * w, 0, Math.sin(a) * w), V(0, h, 0), V(0, 1, 0), [0.5, 0.52, 0.42]); } };
    const g = new Builder(); tuft(g, 0.12, 0.2); this.grass = new Swarm(g, this.group, LIMITS.hoch.grass);
    const f = new Builder(); tuft(f, 0.1, 0.16);
    for (const [x, y, z] of [[0.07, 0.21, 0.03], [-0.09, 0.18, 0.06], [0.01, 0.23, -0.09], [-0.05, 0.16, -0.12], [0.13, 0.17, -0.06]]) f.lathe('stoff', x, y, z, [[0.004, -0.02], [0.034, 0.008], [0, 0.014]], 5);
    this.flowers = new Swarm(f, this.group, 900);
    for (const s of [this.grass, this.flowers]) for (const p of s.parts) p.mesh.castShadow = false;
    this.wires = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x2a2f30, transparent: true, opacity: 0.55 })); this.wires.frustumCulled = false;
    this.group.add(this.movers, this.wires);
  }
  private rnd() { this.seed = (Math.imul(this.seed, 48271) >>> 0) % 2147483647 || 1; return this.seed / 2147483647; }

  setQuality(q: keyof typeof LIMITS) { this.limit = LIMITS[q]; this.grassAt.x = 1e9; this.trim(); }
  setEnabled(v: boolean) { this.enabled = v; this.movers.visible = v; }
  load(t: Terrain) { this.terrain = t; this.net = null; this.walkers = []; this.cars = []; this.boats = []; this.boatKey = ''; this.grassAt.x = 1e9; this.seed = 77; }
  stats() { return { menschen: this.walkers.length + this.still.length, unterwegs: this.walkers.length, fahrzeuge: this.cars.length, boote: this.boats.length, tiere: this.animals.length }; }
  private trim() { this.walkers.length = Math.min(this.walkers.length, this.target.folk, this.limit.folk); this.cars.length = Math.min(this.cars.length, this.target.cars, this.limit.cars); }

  // ---------- Aufbau nach Änderungen der Stadt ----------
  sync(s: GameState, place: (b: Building) => { m: THREE.Matrix4; model: Model }) {
    const net = (this.net = buildNet(s)), roads = net.road, set = new Set(s.roads);
    this.doors = []; this.doorsAt.clear();
    let pop = 0, urban = 0;
    for (const b of s.buildings) {
      const people = b.kind === 'haus' ? (b.owner === 'player' ? b.pop : 40 + 50 * b.tier) : 0; pop += people; if (b.kind === 'haus' && b.tier >= 2) urban += people;
      const n = BUILDINGS[b.kind].size, d = doorTile(s, b.x, b.z, n, set);
      if (!d) continue;
      const x = d.t % N, z = (d.t - x) / N, to = [3, 2, 1, 0][d.side], door = { t: d.t, x: wx(x + 0.5) + DX[to] * 1.5, z: wx(z + 0.5) + DZ[to] * 1.5 };
      if (!net.conn[d.t]) continue;
      const k = b.kind === 'haus' ? 1 + b.tier : 2; for (let i = 0; i < k; i++) this.doors.push(door);
      const at = this.doorsAt.get(d.t); if (at) at.push(door); else this.doorsAt.set(d.t, [door]);
    }
    const linked = net.tiles.filter((t) => net.conn[t]).length;
    this.target = this.doors.length ? { folk: Math.round(Math.min(14 + pop / 16, linked * 5)), cars: Math.round(Math.min(3 + pop / 90, linked / 4)), town: pop ? urban / pop : 0 } : { folk: 0, cars: 0, town: 0 };
    const lost = (a: Mover) => !roads[a.t] || !(net.conn[a.t] & (1 << a.dout)) || !(net.conn[a.t] & (1 << ((a.din + 2) % 4)));
    this.walkers = this.walkers.filter((w) => !lost(w)); this.cars = this.cars.filter((c) => !lost(c)); this.trim();
    this.placeProps(s, net); this.placeAnimals(s);
    for (const q of this.spins.values()) q.list = [];
    for (const b of s.buildings) {
      const { m, model } = place(b);
      model.spin?.forEach((sp, i) => {
        const key = `${b.kind}:${i}`; let q = this.spins.get(key);
        if (!q) this.spins.set(key, (q = { swarm: new Swarm(sp.b, this.group, 8), list: [], at: new THREE.Matrix4().makeTranslation(...sp.at), speed: sp.speed, axis: sp.axis }));
        q.list.push({ m: m.clone(), b });
      });
    }
    this.stillAge = 9; this.boatKey = ''; this.grassAt.x = 1e9;
  }
  private placeProps(s: GameState, net: Net) {
    const occ = occupancy(s), w = getWorld(s.seed), by = new Map(s.buildings.map((b) => [b.id, b])), T = this.terrain;
    for (const p of Object.values(this.props)) p.begin();
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = V(0, 1, 0);
    const put = (k: PropKind, x: number, z: number, ry: number, sc = 1) => { q.setFromAxisAngle(up, ry); m.compose(V(x, T.y(x, z) - 0.015, z), q, V(sc, sc, sc)); this.props[k].add(m); };
    for (let z = 1; z < N - 1; z++) for (let x = 1; x < N - 1; x++) {
      const t = z * N + x; if (occ[t] !== 0 || w.tile[t] < s.sea + 2) continue;
      let near: Building | undefined, road = -1, houses = 0, works = 0, farm = false;
      for (let d = 0; d < 4; d++) { const o = occ[t + STEP[d]]; if (o > 0) { near = by.get(o); if (near?.kind === 'haus' || near?.kind === 'rathaus' || near?.kind === 'akademie') houses = Math.max(houses, 1 + near.tier + (near.kind === 'haus' ? 0 : 3)); else if (near?.kind === 'hof') farm = true; else if (near && near.kind !== 'park' && near.kind !== 'forst') works++; } else if (o < 0) road = d; }
      if (!near) continue;
      const cx = wx(x + 0.5), cz = wx(z + 0.5), h = [T.y(cx - 0.8, cz), T.y(cx + 0.8, cz), T.y(cx, cz - 0.8), T.y(cx, cz + 0.8)], flat = Math.max(...h) - Math.min(...h);
      const r = hash2(x, z, 301), a = hash2(x, z, 302), ry = road >= 0 ? [Math.PI / 2, 0, -Math.PI / 2, Math.PI][road] : Math.floor(a * 4) * (Math.PI / 2), jx = cx + (hash2(x, z, 303) - 0.5) * 0.5, jz = cz + (hash2(x, z, 304) - 0.5) * 0.5;
      if (flat > 0.75) { if (r < 0.55) put('busch', jx, jz, a * 6.28, 0.8 + a * 0.5); continue; }
      let k: PropKind | null = null;
      if (houses >= 3) k = r < 0.24 ? 'baum' : r < 0.4 ? 'beet' : r < 0.52 ? 'busch' : r < 0.62 ? 'bank' : r < 0.67 ? 'saeule' : r < 0.71 && road >= 0 ? 'kiosk' : r < 0.8 ? 'waesche' : r < 0.86 ? 'stapel' : null;
      else if (houses) k = r < 0.26 ? 'garten' : r < 0.42 ? 'waesche' : r < 0.58 ? 'busch' : r < 0.74 ? 'baum' : r < 0.8 ? 'brunnen' : r < 0.86 ? 'stapel' : null;
      else if (farm) k = r < 0.4 ? 'heu' : r < 0.55 ? 'baum' : r < 0.65 ? 'busch' : null;
      else if (works) k = r < 0.42 ? 'stapel' : r < 0.6 ? 'busch' : r < 0.7 ? 'tanne' : null;
      if (!k) continue;
      const big = k === 'garten' || k === 'waesche' || k === 'kiosk' || k === 'beet';
      put(k, big ? cx : jx, big ? cz : jz, k === 'baum' || k === 'busch' || k === 'heu' ? a * 6.28 : ry, k === 'baum' ? 0.85 + a * 0.35 : 1);
      if ((k === 'bank' || k === 'beet') && a < 0.6) put('baum', cx + (a < 0.3 ? 0.75 : -0.75), cz - 0.6, a * 9, 0.75);
    }
    // Laternen am Pflaster, Telegrafenmasten am Landweg
    const line: number[] = [], poles = new Map<number, [number, number, number, number]>();
    for (const t of net.tiles) {
      const x = t % N, z = (t - x) / N, cx = wx(x + 0.5), cz = wx(z + 0.5), c = net.conn[t];
      if (net.paved[t]) { if ((x + z) % 2) continue; const open = [0, 1, 2, 3].filter((d) => !(c & (1 << d))); if (open.length) { const d = open[(x >> 1) % open.length]; put('laterne', cx + DX[d] * 0.94, cz + DZ[d] * 0.94, d % 2 ? 0 : Math.PI / 2); } continue; }
      if (c !== 5 && c !== 10) continue;
      const along = c === 5 ? 0 : 1; if ((along ? z : x) % 3) continue;
      const side = along ? 0 : 1; if (occ[t + STEP[side]] > 0) continue;
      const px = cx + DX[side] * 0.93, pz = cz + DZ[side] * 0.93; put('mast', px, pz, along ? 0 : Math.PI / 2); poles.set(t, [px, T.y(px, pz) + 1.94, pz, along]);
    }
    for (const [t, [x, y, z, a]] of poles) {
      const e = poles.get(t + STEP[a] * 3); if (!e || e[3] !== a || !net.road[t + STEP[a]] || !net.road[t + STEP[a] * 2]) continue;
      for (const o of [-0.26, 0.26]) { const ox = a ? o : 0, oz = a ? 0 : o; for (let i = 0; i < 6; i++) for (const u of [i / 6, (i + 1) / 6]) line.push(x + (e[0] - x) * u + ox, y + (e[1] - y) * u - Math.sin(u * Math.PI) * 0.22, z + (e[2] - z) * u + oz); }
    }
    this.wires.geometry.dispose(); this.wires.geometry = new THREE.BufferGeometry(); this.wires.geometry.setAttribute('position', new THREE.Float32BufferAttribute(line, 3)); this.wires.visible = line.length > 0;
    for (const p of Object.values(this.props)) p.end();
  }
  private placeAnimals(s: GameState) {
    const occ = occupancy(s), w = getWorld(s.seed), used = new Set<number>(); this.animals = [];
    for (const b of s.buildings) {
      if (b.kind !== 'hof' || this.animals.length > 90) continue;
      const spots: number[] = [];
      for (let z = Math.max(1, b.z - 4); z < Math.min(N - 1, b.z + 7); z++) for (let x = Math.max(1, b.x - 4); x < Math.min(N - 1, b.x + 7); x++) { const t = z * N + x; if (occ[t] || used.has(t) || w.tile[t] < s.sea + 6 || Math.abs(w.tile[t + 1] - w.tile[t - 1]) > 4 || Math.abs(w.tile[t + N] - w.tile[t - N]) > 4) continue; let clear = true; for (const e of STEP) if (occ[t + e] > 0) clear = false; if (clear) spots.push(t); }
      spots.sort((p, q) => hash2(p, b.id, 5) - hash2(q, b.id, 5));
      const kind = hash2(b.x, b.z, 71) < 0.55 ? 'kuh' as const : 'schaf' as const;
      for (const t of spots.slice(0, kind === 'kuh' ? 5 : 8)) { used.add(t); const x = t % N, z = (t - x) / N; this.animals.push({ x: wx(x + 0.5), z: wx(z + 0.5), kind, seed: t }); }
    }
  }
  private placeStill(s: GameState, place: (b: Building) => { m: THREE.Matrix4 }) {
    this.still = []; const v = V(0, 0, 0), max = this.limit.folk * 0.5;
    for (const b of s.buildings) {
      if (this.still.length > max) break;
      const list = SPOTS[b.kind]; if (!list || b.damaged) continue;
      const works = BUILDINGS[b.kind].out || BUILDINGS[b.kind].needsWater;
      if (b.owner === 'player' && (b.paused || (works && b.eff <= 0.05))) continue;
      const m = place(b).m, ry = Math.atan2(m.elements[8], m.elements[10]);
      list.forEach(([x, z, y, mode, a], i) => { v.set(x, y, z).applyMatrix4(m); const seed = b.id * 16 + i, r = hash2(seed, 1, 9); this.still.push({ x: v.x, y: y ? v.y : this.terrain.y(v.x, v.z), z: v.z, ry: ry + a, mode, seed, r: a, kind: mode === 'arbeit' ? 'arbeiter' : mode === 'kreis' ? 'kind' : pick<Folk>(['mann', 'herr', 'frau', 'dame'], r) }); });
    }
  }
  private placeBoats(s: GameState) {
    const w = getWorld(s.seed), sea = s.sea; this.boats = [];
    const deep = (x: number, z: number, r: number) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const X = Math.round(x + i), Z = Math.round(z + j); if (X < 0 || Z < 22 || X >= N || Z >= N || w.tile[Z * N + X] > sea - 1.6) return false; } return true; };
    const add = (x: number, z: number, kind: BoatKind, seed: number, r: number) => { if (!deep(x, z, Math.ceil(r + 0.6)) || this.boats.some((b) => Math.hypot(tx(b.x) - x, tx(b.z) - z) < 5)) return false; this.boats.push({ x: wx(x + 0.5), z: wx(z + 0.5), r: r * TILE, kind, dir: hash2(seed, 2, 3) < 0.5 ? 1 : -1, seed }); return true; };
    for (const b of s.buildings) {
      if (b.kind !== 'fischerei' || !b.wet) continue;
      for (let k = 0, got = 0; k < 40 && got < 2; k++) { const a = hash2(b.id, k, 11) * 6.28, d = 4 + k * 0.25; if (add(b.x + 1 + Math.cos(a) * d, b.z + 1 + Math.sin(a) * d, got ? 'ruderboot' : 'kutter', b.id * 50 + k, got ? 0.9 : 1.7)) got++; }
    }
    for (let k = 0, got = 0; k < 160 && got < 9; k++) if (add(4 + hash2(k, s.seed, 13) * (N - 8), 26 + hash2(k, s.seed, 14) * (N - 30), k % 4 === 3 ? 'kutter' : 'segler', 9000 + k, 2.4)) got++;
  }

  // ---------- Unterwegs ----------
  private enter(a: Mover) { a.len = pathLength(a.din, a.dout, a.off); }
  private start(a: Mover, tile: number) {
    const net = this.net!, c = net.conn[tile]; const from = [0, 1, 2, 3].filter((d) => c & (1 << d)), e = pick(from, this.rnd());
    a.t = tile; a.din = (e + 2) % 4; a.dout = nextDir(c, a.din, this.rnd()); this.enter(a); a.d = this.rnd() * a.len; a.wait = 0;
  }
  private step(a: Mover) { const net = this.net!; a.d -= a.len; a.t += STEP[a.dout]; a.din = a.dout; a.dout = nextDir(net.conn[a.t], a.din, this.rnd()); this.enter(a); }
  private spawnWalker(scatter: boolean) {
    const door = pick(this.doors, this.rnd()), r = this.rnd(), town = this.target.town;
    const kind: Folk = r < 0.13 ? 'kind' : r < 0.13 + 0.2 * (1 - town) ? 'arbeiter' : pick<Folk>(this.rnd() < 0.25 + town * 0.5 ? ['herr', 'dame'] : ['mann', 'frau'], this.rnd());
    const w: Walker = { t: 0, din: 0, dout: 0, off: (0.77 + (this.rnd() - 0.5) * 0.17) * (this.rnd() < 0.5 ? 1 : -1), d: 0, len: 0, v: (0.42 + this.rnd() * 0.22) * (kind === 'kind' ? 1.35 : 1), now: 0, wait: 0, kind, size: (kind === 'kind' ? 0.4 : 0.56) * (0.94 + this.rnd() * 0.12), c1: pick(COATS[kind], this.rnd()), c2: pick(LOWER[kind], this.rnd()), dog: this.rnd() < 0.05 ? pick(DOG, this.rnd()) : null, phase: this.rnd() * 6, mode: 0, k: 0, hx: door.x, hz: door.z, crossing: false };
    this.start(w, door.t);
    if (scatter) { for (let i = Math.floor(this.rnd() * 9); i > 0; i--) { w.d = w.len; this.step(w); } w.d = this.rnd() * w.len; } else { w.mode = 1; w.d = w.len / 2; }
    this.walkers.push(w);
  }
  private spawnCar(scatter: boolean) {
    const r = this.rnd(), t = this.target.town, car = 0.12 + t * 0.58;
    const kind: VehicleKind = r < car * 0.55 ? 'limousine' : r < car * 0.72 ? 'cabrio' : r < car ? 'laster' : r < car + t * 0.09 ? 'bus' : r < car + t * 0.09 + (1 - car - t * 0.09) * 0.42 ? 'wagen' : r < car + (1 - car) * 0.86 ? 'rad' : 'karren';
    const def = VEHICLES[kind], c: Car = { t: 0, din: 0, dout: 0, off: kind === 'rad' || kind === 'karren' ? 0.44 : 0.31, d: 0, len: 0, v: def.speed * (0.9 + this.rnd() * 0.2), now: 0, wait: 0, kind, col: new THREE.Color(pick(def.colors, this.rnd())), id: this.uid++, L: def.length };
    for (let k = 0; k < 12; k++) {
      this.start(c, pick(this.doors, this.rnd()).t);
      for (let i = Math.floor(this.rnd() * (scatter ? 25 : 8)); i > 0; i--) { c.d = c.len; this.step(c); }
      c.d = this.rnd() * c.len;
      if (!this.cars.some((o) => o.t === c.t)) { this.cars.push(c); return; }
    }
  }
  private moveCars(dt: number) {
    const net = this.net!, on = this.onTile; on.clear();
    for (const c of this.cars) { const l = on.get(c.t); if (l) l.push(c); else on.set(c.t, [c]); }
    for (const c of this.cars) {
      let gap = 9;
      for (const o of on.get(c.t)!) if (o !== c && o.din === c.din && (o.d > c.d || (o.d === c.d && o.id > c.id))) gap = Math.min(gap, o.d - c.d - (o.L + c.L) / 2);
      const nt = c.t + STEP[c.dout], left = c.len - c.d, there = on.get(nt);
      if (there) for (const o of there) if (o !== c && o.din === c.dout) gap = Math.min(gap, left + o.d - (o.L + c.L) / 2);
      // Kreuzung nur befahren, wenn niemand quert
      if (degree(net.conn[nt]) >= 3 && left < c.L / 2 + 0.9 && c.d + c.L / 2 < c.len + 0.15) {
        const busy = (there?.some((o) => o.din !== c.dout && !(o.din === (c.dout + 2) % 4 && o.dout === o.din)) ?? false) || (this.crossing.get(nt) ?? 0) > 0;
        if (busy && c.wait < 1.8 + (c.id % 7) * 0.25) gap = Math.min(gap, left - c.L / 2 - 0.02);
      }
      const bend = c.din !== c.dout ? 0.6 : 1, want = c.v * bend * Math.max(0, Math.min(1, (gap - 0.22) / 0.9));
      c.now += (want - c.now) * Math.min(1, dt * (want < c.now ? 9 : 1.8));
      c.wait = c.now < 0.06 ? c.wait + dt : Math.max(0, c.wait - dt * 0.6);
      c.d += Math.min(c.now * dt, Math.max(0, gap));
      if (c.d >= c.len) this.step(c);
    }
  }
  private moveWalkers(dt: number) {
    const net = this.net!, cross = this.crossing; cross.clear();
    for (let i = this.walkers.length - 1; i >= 0; i--) {
      const w = this.walkers[i];
      if (w.mode) { // zwischen Tür und Gehweg
        w.k += dt * w.v * 1.1; w.now = w.v;
        if (w.k >= 1) { if (w.mode === 2) { this.walkers.splice(i, 1); continue; } w.mode = 0; w.k = 0; }
        w.phase += dt * w.v * 13; continue;
      }
      const left = w.len - w.d, nt = w.t + STEP[w.dout], jam = left < 0.12 && degree(net.conn[nt]) >= 3 && this.onTile.has(nt) && w.wait < 1.1;
      if (jam) { w.wait += dt; w.now = 0; } else { w.now = w.v; const before = w.d; w.d += w.v * dt; w.phase += w.v * dt * (w.kind === 'kind' ? 17 : 13);
        if (w.d >= w.len) { w.wait = 0; this.step(w); }
        else if (before < w.len / 2 && w.d >= w.len / 2) { const at = this.doorsAt.get(w.t); if (at && this.rnd() < 0.09) { const door = pick(at, this.rnd()); w.mode = 2; w.k = 0; w.hx = door.x; w.hz = door.z; } } }
      const c = net.conn[w.t]; if (degree(c) >= 3) { const turn = (w.dout - w.din + 4) % 4, side = w.off > 0 ? (w.din + 1) % 4 : (w.din + 3) % 4; w.crossing = turn === 0 ? !!(c & (1 << side)) : turn === 1 ? w.off < 0 : turn === 3 ? w.off > 0 : true; if (w.crossing && w.d > 0.15 && w.d < w.len - 0.2) cross.set(w.t, (cross.get(w.t) ?? 0) + 1); }
    }
  }

  update(s: GameState, dt: number, time: number, cam: { x: number; z: number; dist: number }, winter: number, place: (b: Building) => { m: THREE.Matrix4; model: Model }) {
    dt = Math.min(dt, 0.1);
    const T = this.terrain, m = new THREE.Matrix4(), P: Pose = { x: 0, z: 0, dx: 0, dz: 1 }, R = cam.dist * 2.4 + 24, seen = (x: number, z: number) => Math.abs(x - cam.x) < R && Math.abs(z - cam.z) < R;
    // Mühlräder drehen sich auch ohne Straßenleben
    this.spinAngle += dt; const rot = new THREE.Matrix4();
    for (const q of this.spins.values()) { q.swarm.begin(); q.list.forEach(({ m: base, b }, i) => { const on = b.owner !== 'player' || b.eff > 0.05, a = (on ? this.spinAngle * q.speed : 0) + i * 1.3; q.axis === 'x' ? rot.makeRotationX(a) : rot.makeRotationZ(a); q.swarm.add(m.copy(base).multiply(q.at).multiply(rot)); }); q.swarm.end(); }
    this.meadow(s, cam, winter);
    if (!this.enabled || !this.net) return;
    const folk = Math.min(this.target.folk, this.limit.folk), cars = Math.min(this.target.cars, this.limit.cars);
    if (this.doors.length) {
      if (this.walkers.length < folk * 0.7) while (this.walkers.length < folk) this.spawnWalker(true); else for (let i = 0; i < 4 && this.walkers.length < folk; i++) this.spawnWalker(false);
      if (this.cars.length < cars * 0.7) for (let i = 0; i < cars * 2 && this.cars.length < cars; i++) this.spawnCar(true); else if (this.cars.length < cars) this.spawnCar(false);
    }
    this.moveCars(dt); this.moveWalkers(dt);
    this.stillAge += dt; if (this.stillAge > 2) { this.stillAge = 0; this.placeStill(s, place); }
    const key = `${s.rev}:${Math.floor(s.sea)}`; if (key !== this.boatKey) { this.boatKey = key; this.placeBoats(s); }
    const cr = this.crowds; for (const c of Object.values(cr)) c.begin(); for (const f of Object.values(this.fleet)) f.begin(); for (const f of Object.values(this.boatSwarm)) f.begin();
    const mid = (t: number) => { const x = t % N; return [wx(x + 0.5), wx((t - x) / N + 0.5)] as const; };
    for (const w of this.walkers) {
      const [cx, cz] = mid(w.t); pathPose(w.din, w.dout, w.off, w.d, P); let x = cx + P.x, z = cz + P.z, dx = P.dx, dz = P.dz;
      if (w.mode) { const k = w.mode === 1 ? 1 - w.k : w.k, ax = w.hx - x, az = w.hz - z; x += ax * k; z += az * k; dx = w.mode === 1 ? -ax : ax; dz = w.mode === 1 ? -az : az; }
      if (!seen(x, z)) continue;
      const go = w.now > 0 ? 1 : 0;
      cr[w.kind].add(x, T.y(x, z) + 0.01, z, dx, dz, w.size, w.phase, 0.52 * go, 0.42 * go, 0, w.c1, w.c2);
      if (w.dog) { const l = Math.hypot(dx, dz) || 1, hx = x + (dx * 0.24 - dz * 0.12) / l, hz = z + (dz * 0.24 + dx * 0.12) / l; cr.hund.add(hx, T.y(hx, hz) + 0.01, hz, dx, dz, 0.44, w.phase * 1.7, 0.5 * go, 0, 0, w.dog, w.dog); }
    }
    for (const c of this.cars) {
      const [cx, cz] = mid(c.t); pathPose(c.din, c.dout, c.off, c.d, P); const x = cx + P.x, z = cz + P.z; if (!seen(x, z)) continue;
      const h = c.L * 0.36, ya = T.y(x + P.dx * h, z + P.dz * h), yb = T.y(x - P.dx * h, z - P.dz * h), f = V(P.dx * 2 * h, ya - yb, P.dz * 2 * h).normalize(), r = V(P.dz, 0, -P.dx), u = f.clone().cross(r), y = (ya + yb) / 2 + 0.012, roll = c.d * 1.5 + c.t * 3;
      m.makeBasis(r, u, f).setPosition(x, y, z); this.fleet[c.kind].add(m, c.col);
      const at = (lz: number, ly: number) => V(x + f.x * lz + u.x * ly, y + f.y * lz + u.y * ly, z + f.z * lz + u.z * ly), i = c.id;
      if (c.kind === 'wagen') { const p = at(0.62, 0), q = at(-0.07, 0.31); cr.pferd.add(p.x, p.y, p.z, P.dx, P.dz, 0.5, roll * 4.5, c.now > 0.05 ? 0.42 : 0, 0, 0.12 + Math.sin(time * 2 + i) * 0.05, HORSE[i % 5], MANE[i % 3]); cr.mann.add(q.x, q.y, q.z, P.dx, P.dz, 0.52, 0, 9, 0, 0.1, COATS.mann[i % 6], LOWER.mann[i % 3]); }
      else if (c.kind === 'rad') { const p = at(-0.06, 0.075); cr.radler.add(p.x, p.y, p.z, P.dx, P.dz, 0.52, c.now > 0.05 ? roll * 5 : 0, 0.55, 0, 0.12, COATS.mann[i % 6], LOWER.mann[i % 3]); }
      else if (c.kind === 'karren') { const p = at(-0.5, 0); cr.mann.add(p.x, p.y, p.z, P.dx, P.dz, 0.55, roll * 8, c.now > 0.05 ? 0.5 : 0, 0, 0.13, COATS.mann[i % 6], LOWER.mann[i % 3]); }
    }
    for (const q of this.still) {
      if (!seen(q.x, q.z)) continue;
      const c1 = COATS[q.kind], c2 = LOWER[q.kind], t = time + q.seed * 1.7, a = c1[q.seed % c1.length], b = c2[(q.seed >> 1) % c2.length];
      if (q.mode === 'kreis') { const rr = Math.abs(q.r), dir = Math.sign(q.r), w = (t * 0.95) / rr * dir * 0.8; cr.kind.add(q.x + Math.cos(w) * rr, q.y, q.z + Math.sin(w) * rr, -Math.sin(w) * dir, Math.cos(w) * dir, 0.4, t * 13, 0.7, 0.8, 0, a, b); }
      else if (q.mode === 'sitzen') cr[q.kind].add(q.x, q.y - 0.0, q.z, Math.sin(q.ry), Math.cos(q.ry), 0.55, 0, 9, 0, 0.1, a, b);
      else { const y = q.ry + Math.sin(t * 0.35) * 0.35; q.mode === 'arbeit' ? cr[q.kind].add(q.x, q.y, q.z, Math.sin(y), Math.cos(y), 0.56, t * 2.6, 0, 0, 0.42, a, b) : cr[q.kind].add(q.x, q.y, q.z, Math.sin(y), Math.cos(y), 0.56, t * 1.8, 0, 0.16 + 0.14 * Math.sin(t * 0.7), 0, a, b); }
    }
    for (const a of this.animals) {
      if (!seen(a.x, a.z)) continue;
      const t = time * 0.11 + a.seed, x = a.x + Math.sin(t) * 0.6, z = a.z + Math.sin(t * 0.7 + 1) * 0.6, dx = Math.cos(t), dz = 0.7 * Math.cos(t * 0.7 + 1), go = Math.hypot(dx, dz) > 0.45 ? 0.25 : 0, eat = 0.55 + 0.4 * Math.sin(time * 0.4 + a.seed * 2);
      if (a.kind === 'kuh') cr.kuh.add(x, T.y(x, z), z, dx, dz, 0.46, time * 1.6 + a.seed, go, 0, Math.max(0, eat), COW[a.seed % 4], PATCH[a.seed % 4]); else cr.schaf.add(x, T.y(x, z), z, dx, dz, 0.42, time * 2.2 + a.seed, go, 0, Math.max(0, eat), WOOL[a.seed % 2], FACE[(a.seed >> 1) % 2]);
    }
    const e = new THREE.Euler(), sea = s.sea * M;
    for (const b of this.boats) { const a = ((time * (b.kind === 'ruderboot' ? 0.25 : b.kind === 'segler' ? 0.62 : 0.42)) / b.r) * b.dir + b.seed, x = b.x + Math.cos(a) * b.r, z = b.z + Math.sin(a) * b.r; if (!seen(x, z)) continue; e.set(Math.sin(time * 0.9 + b.seed) * 0.05, Math.atan2(-Math.sin(a) * b.dir, Math.cos(a) * b.dir), Math.sin(time * 0.7 + b.seed) * 0.06 + (b.kind === 'segler' ? -0.1 * b.dir : 0), 'YXZ'); this.boatSwarm[b.kind].add(m.makeRotationFromEuler(e).setPosition(x, sea + 0.06 + Math.sin(time * 1.1 + b.seed) * 0.04, z)); }
    for (const c of Object.values(cr)) c.end(); for (const f of Object.values(this.fleet)) f.end(); for (const f of Object.values(this.boatSwarm)) f.end();
  }

  /** Gräser und Blumen rund um den Blickpunkt */
  private meadow(s: GameState, cam: { x: number; z: number; dist: number }, winter: number) {
    const max = cam.dist > 72 || winter > 0.45 ? 0 : this.limit.grass, R = Math.min(34, 12 + cam.dist * 0.42);
    if (!max) { if (this.grass.n) { this.grass.begin(); this.grass.end(); this.flowers.begin(); this.flowers.end(); } this.grassAt.x = 1e9; return; }
    if (Math.hypot(cam.x - this.grassAt.x, cam.z - this.grassAt.z) < R * 0.12 && Math.abs(cam.dist - this.grassAt.y) < 6) return;
    this.grassAt.set(cam.x, cam.dist, cam.z);
    const occ = occupancy(s), w = getWorld(s.seed), T = this.terrain, step = Math.sqrt((Math.PI * R * R) / max), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = V(0, 1, 0), col = new THREE.Color(), FL = [0xf4f0e4, 0xe8c23c, 0xc8402f, 0x7a6ac0, 0xf0a8b8];
    this.grass.begin(); this.flowers.begin();
    // Abstand ist auf feste Stufen gerundet, damit Halme beim Verschieben stehen bleiben
    const g = Math.max(0.5, Math.round(step * 5) / 5), i0 = Math.floor((cam.x - R) / g), i1 = Math.ceil((cam.x + R) / g), j0 = Math.floor((cam.z - R) / g), j1 = Math.ceil((cam.z + R) / g);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const h = hash2(i, j, 401), x = (i + hash2(i, j, 402)) * g, z = (j + hash2(i, j, 403)) * g, far = Math.hypot(x - cam.x, z - cam.z) / R; if (far > 1) continue;
      const X = Math.floor(tx(x)), Z = Math.floor(tx(z)); if (X < 1 || Z < 1 || X >= N - 1 || Z >= N - 1) continue;
      const t = Z * N + X; if (occ[t]) continue;
      const above = w.tile[t] - s.sea; if (above < 9 + h * 7) continue;
      const y = T.y(x, z); if (Math.abs(T.y(x + 0.5, z) - y) + Math.abs(T.y(x, z + 0.5) - y) > 0.42) continue;
      const patch = hash2(Math.floor(x / 5), Math.floor(z / 5), 404), k = (0.65 + h * 0.75) * Math.min(1, (1 - far) * 4);
      q.setFromAxisAngle(up, h * 40); m.compose(V(x, y - 0.015, z), q, V(k, k * (0.7 + patch * 0.6), k));
      if (patch > 0.55 && h > 0.62 && this.flowers.n < 880) { col.setHex(FL[Math.floor(patch * 97) % 5]); this.flowers.add(m, col, 'stoff'); }
      else if (this.grass.n < max) { const v = 0.8 + h * 0.45; col.setRGB(v * (1 + patch * 0.25), v, v * 0.9); this.grass.add(m, col, 'gras'); }
    }
    this.grass.end(); this.flowers.end();
  }
}

