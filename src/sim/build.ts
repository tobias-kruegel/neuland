import { BUILDINGS, GOODS, type BuildingKind, type GoodId } from './data';
import { addStock, has, mark, meanHeight, mine, nearWater, no, occupancy, ok, push, soilQuality, spend } from './core';
import type { Building, GameState, Owner, Result } from './types';
import { getWorld, N } from './world';
import { MAX_SLOPE } from './data';

/** Prüft nur den Ort, nicht Geld und Material. */
export function checkSite(s: GameState, kind: BuildingKind, x: number, z: number, owner: Owner = 'player'): Result {
  const d = BUILDINGS[kind], w = getWorld(s.seed), occ = occupancy(s);
  if (x < 0 || z < 0 || x + d.size > N || z + d.size > N) return no('Außerhalb der Karte');
  let lo = 1e9, hi = -1e9, road = false, deposit = !d.deposit;
  for (let j = 0; j < d.size; j++)
    for (let i = 0; i < d.size; i++) {
      const t = (z + j) * N + x + i;
      if (w.tile[t] <= s.sea + 0.25) return no('Liegt unter Wasser');
      const p = w.parcelOf[t];
      if (p < 0) return no('Staatsland am Damm');
      if (s.parcels[p].owner !== owner) return no(s.parcels[p].owner ? 'Gehört einem Rivalen' : 'Gehört dir noch nicht');
      if (occ[t] > 0) return no('Schon bebaut');
      if (occ[t] < 0) road = true;
      lo = Math.min(lo, w.tile[t]);
      hi = Math.max(hi, w.tile[t]);
      if (d.deposit && s.parcels[p].known[d.deposit] !== 'keine') deposit = true;
    }
  if (road) return no('Hier verläuft ein Weg');
  if (hi - lo > MAX_SLOPE * d.size) return no('Zu steil');
  if (!deposit) return no({ salz: 'Kein Salzvorkommen', oel: 'Kein Ölvorkommen', kupfer: 'Kein Kupfervorkommen' }[d.deposit!]);
  if (d.needsWater && !nearWater(s, x, z, d.size)) return no('Zu weit vom Wasser');
  return ok;
}

/** Sperrgrund unabhängig vom Ort: Erfindung, Geld, Material. */
export function checkAfford(s: GameState, kind: BuildingKind): Result {
  const d = BUILDINGS[kind];
  if (kind === 'rathaus') return no('Es gibt nur ein Rathaus');
  if (kind === 'luftschiffhafen' && !has(s, 'luftschiff')) return no('Braucht die Erfindung Luftschiffbau');
  if (s.treasury < d.cost) return no('Zu wenig Geld');
  for (const [g, n] of Object.entries(d.mat) as [GoodId, number][])
    if (s.stock[g] < n) return no(`Es fehlt ${GOODS[g].name} (${Math.floor(s.stock[g])} von ${n})`);
  return ok;
}

export function makeBuilding(s: GameState, kind: BuildingKind, x: number, z: number, owner: Owner): Building {
  return {
    id: s.nextId++, kind, x, z, owner, day: s.day, paused: false, progress: 0, block: null, eff: 0,
    wet: true, soil: 1, tier: 0, pop: 0, up: 0, down: 0, drill: null, damaged: false,
  };
}
export function placeRaw(s: GameState, kind: BuildingKind, x: number, z: number, owner: Owner): Building {
  const b = makeBuilding(s, kind, x, z, owner);
  b.soil = soilQuality(s, meanHeight(s, x, z, BUILDINGS[kind].size));
  s.buildings.push(b);
  s.rev++;
  connectRoad(s, b);
  return b;
}
export function build(s: GameState, kind: BuildingKind, x: number, z: number): Result {
  const a = checkAfford(s, kind);
  if (!a.ok) return a;
  const c = checkSite(s, kind, x, z);
  if (!c.ok) return c;
  const d = BUILDINGS[kind];
  spend(s, 'Bau', d.cost);
  for (const [g, n] of Object.entries(d.mat) as [GoodId, number][]) s.stock[g] -= n;
  const b = placeRaw(s, kind, x, z, 'player');
  if (kind === 'bohrturm') b.block = 'Bohrung steht aus';
  mark(s, 'bau:' + kind);
  return ok;
}
export function demolish(s: GameState, id: number): Result {
  const b = s.buildings.find((q) => q.id === id);
  if (!b || b.owner !== 'player') return no('Gehört dir nicht');
  if (b.kind === 'rathaus') return no('Das Rathaus bleibt stehen');
  for (const [g, n] of Object.entries(BUILDINGS[b.kind].mat) as [GoodId, number][]) addStock(s, g, Math.floor(n / 2));
  removeBuilding(s, id);
  return ok;
}
export function removeBuilding(s: GameState, id: number) {
  s.buildings = s.buildings.filter((q) => q.id !== id);
  s.pending = s.pending.filter((p) => !(p.type === 'fire' && p.building === id));
  s.rev++;
}
export function togglePause(s: GameState, id: number): Result {
  const b = s.buildings.find((q) => q.id === id);
  if (!b || b.owner !== 'player') return no('Gehört dir nicht');
  b.paused = !b.paused;
  return ok;
}
export const repairCost = (b: Building) => Math.round(BUILDINGS[b.kind].cost * 0.4);
export function repair(s: GameState, id: number): Result {
  const b = s.buildings.find((q) => q.id === id);
  if (!b || !b.damaged) return no('Nichts zu reparieren');
  if (s.treasury < repairCost(b)) return no('Zu wenig Geld');
  spend(s, 'Reparaturen', repairCost(b));
  b.damaged = false;
  b.block = null;
  return ok;
}

/** Ergebnis der Bohrung: quality 0..1, oder null für „Vorarbeiter übernimmt“. */
export function finishDrill(s: GameState, id: number, quality: number | null): Result & { dry?: boolean } {
  const b = s.buildings.find((q) => q.id === id);
  if (!b || b.kind !== 'bohrturm' || b.drill !== null) return no('Hier ist nichts zu bohren');
  if (!hasOil(s, b)) {
    const w = getWorld(s.seed);
    const back = Math.round(BUILDINGS.bohrturm.cost / 2);
    s.parcels[w.parcelOf[b.z * N + b.x]].known.oel = 'keine';
    s.treasury += back;
    s.ledger.income['Erstattung'] = (s.ledger.income['Erstattung'] ?? 0) + back;
    removeBuilding(s, id);
    return { ok: true, dry: true };
  }
  b.drill = 0.5 + Math.min(1, Math.max(0, quality ?? 0.5));
  b.block = null;
  s.parcels[oilParcel(s, b)].known.oel = 'sicher';
  mark(s, 'bohrung');
  return ok;
}
function oilParcel(s: GameState, b: Building): number {
  const w = getWorld(s.seed), n = BUILDINGS[b.kind].size;
  let first = w.parcelOf[b.z * N + b.x];
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const p = w.parcelOf[(b.z + j) * N + b.x + i];
      if (p >= 0 && s.parcels[p].truth.oel) first = p;
    }
  return first;
}
export const hasOil = (s: GameState, b: Building) => s.parcels[oilParcel(s, b)].truth.oel;

/** Sucht spiralförmig den nächsten zulässigen Bauplatz. */
export function findSpot(s: GameState, kind: BuildingKind, cx: number, cz: number, radius: number, owner: Owner): { x: number; z: number } | null {
  const x0 = Math.round(cx), z0 = Math.round(cz);
  for (let r = 0; r <= radius; r++)
    for (let j = -r; j <= r; j++)
      for (let i = -r; i <= r; i++) {
        if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
        if (checkSite(s, kind, x0 + i, z0 + j, owner).ok) return { x: x0 + i, z: z0 + j };
      }
  return null;
}

/** Verbindet ein Gebäude auf dem kürzesten trockenen Weg mit dem nächsten Weg desselben Besitzers. */
export function connectRoad(s: GameState, b: Building) {
  const w = getWorld(s.seed), occ = occupancy(s), n = BUILDINGS[b.kind].size;
  const others = s.buildings.some((o) => o.id !== b.id && o.owner === b.owner);
  const free = (x: number, z: number) => x >= 0 && z >= 0 && x < N && z < N && occ[z * N + x] <= 0 && w.tile[z * N + x] > s.sea && w.parcelOf[z * N + x] >= 0;
  const prev = new Map<number, number>();
  const ring: number[] = [];
  for (let i = 0; i < n; i++)
    for (const [x, z] of [[b.x + i, b.z + n], [b.x + i, b.z - 1], [b.x - 1, b.z + i], [b.x + n, b.z + i]])
      if (free(x, z)) {
        const t = z * N + x;
        if (occ[t] === -1) return;
        if (!prev.has(t)) { prev.set(t, -1); ring.push(t); }
      }
  if (!ring.length) return;
  if (!others) return addRoad(s, [ring[0]]);
  let queue = ring;
  for (let depth = 0; depth < 26 && queue.length; depth++) {
    const next: number[] = [];
    for (const t of queue) {
      const x = t % N, z = (t - x) / N;
      for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (!free(x + i, z + j)) continue;
        const u = (z + j) * N + x + i;
        if (prev.has(u) || Math.abs(w.tile[u] - w.tile[t]) > 5) continue;
        prev.set(u, t);
        if (occ[u] === -1) {
          const path: number[] = [];
          for (let q = t; q !== -1; q = prev.get(q)!) path.push(q);
          return addRoad(s, path);
        }
        next.push(u);
      }
    }
    queue = next;
  }
}
function addRoad(s: GameState, tiles: number[]) {
  const set = new Set(s.roads);
  for (const t of tiles) set.add(t);
  s.roads = [...set];
  s.rev++;
}

export function startFire(s: GameState, b: Building) {
  if (s.pending.some((p) => p.type === 'fire')) return;
  push(s, { type: 'fire', building: b.id });
}
export function fireStationNear(s: GameState, b: Building): boolean {
  return mine(s).some((o) => o.kind === 'feuerwache' && !o.paused && Math.hypot(o.x - b.x, o.z - b.z) <= 14);
}
