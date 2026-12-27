/** Gemeinsame Helfer des Spielkerns. */
import { BASE_STORAGE, BUILDINGS, DAYS_PER_SEASON, DAYS_PER_YEAR, GOOD_IDS, RIVAL_IDS, SEASONS, START_YEAR, STORAGE_PER_LAGER, TIERS, type GoodId, type InventionId } from './data';
import type { Building, GameState, NewsItem, Pending, Result } from './types';
import { getWorld, N, START_SEA } from './world';

export const ok: Result = { ok: true };
export const no = (reason: string): Result => ({ ok: false, reason });
export const fmt = (n: number) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.').replace(/^-/, '−');

export const yearIndex = (s: GameState) => Math.floor(s.day / DAYS_PER_YEAR);
export const year = (s: GameState) => START_YEAR + yearIndex(s);
export const season = (s: GameState) => Math.floor((s.day % DAYS_PER_YEAR) / DAYS_PER_SEASON);
export const seasonName = (s: GameState) => SEASONS[season(s)];
export const has = (s: GameState, i: InventionId) => s.inventions.includes(i);

export function earn(s: GameState, source: string, amount: number) {
  if (amount <= 0) return;
  s.treasury += amount;
  s.ledger.income[source] = (s.ledger.income[source] ?? 0) + amount;
}
export function spend(s: GameState, source: string, amount: number) {
  if (amount <= 0) return;
  s.treasury -= amount;
  s.ledger.expense[source] = (s.ledger.expense[source] ?? 0) + amount;
}
export function news(s: GameState, kind: NewsItem['kind'], text: string, at?: { x: number; z: number }) {
  s.news.push({ day: s.day, kind, text, ...(at ? { x: at.x, z: at.z } : {}) });
  if (s.news.length > 60) s.news.splice(0, s.news.length - 60);
}
export const push = (s: GameState, p: Pending) => { s.pending.push(p); };
export const mark = (s: GameState, key: string) => { s.done[key] = (s.done[key] ?? 0) + 1; };

export const mine = (s: GameState) => s.buildings.filter((b) => b.owner === 'player');
export const count = (s: GameState, kind: Building['kind']) => s.buildings.reduce((n, b) => n + (b.owner === 'player' && b.kind === kind ? 1 : 0), 0);
export const population = (s: GameState) => Math.round(s.buildings.reduce((n, b) => n + (b.owner === 'player' ? b.pop : 0), 0));
export function popByTier(s: GameState): number[] {
  const r = TIERS.map(() => 0);
  for (const b of s.buildings) if (b.owner === 'player' && b.kind === 'haus') r[b.tier] += b.pop;
  return r;
}
export const ownedParcels = (s: GameState) => s.parcels.reduce((n, p) => n + (p.owner === 'player' ? 1 : 0), 0);
export const storageCap = (s: GameState) => BASE_STORAGE + STORAGE_PER_LAGER * count(s, 'lager');
export const workforce = (s: GameState) => Math.floor(population(s) * 0.42);
export const jobs = (s: GameState) => s.buildings.reduce((n, b) => n + (b.owner === 'player' && !b.paused && !b.damaged ? BUILDINGS[b.kind].workers : 0), 0);
export const pactCount = (s: GameState) => RIVAL_IDS.reduce((n, r) => n + (s.rivals[r].tradePact ? 1 : 0) + (s.rivals[r].truce ? 1 : 0), 0);

export function addStock(s: GameState, g: GoodId, n: number): number {
  const room = Math.max(0, storageCap(s) - s.stock[g]);
  const put = Math.min(room, n);
  s.stock[g] += put;
  return n - put;
}
export const emptyGoods = (v = 0) => Object.fromEntries(GOOD_IDS.map((g) => [g, v])) as Record<GoodId, number>;

export const moodWord = (m: number) =>
  m < 20 ? 'Aufgebracht' : m < 40 ? 'Unzufrieden' : m < 60 ? 'Gelassen' : m < 80 ? 'Zufrieden' : 'Begeistert';

const occ = new WeakMap<GameState, { rev: number; map: Int32Array }>();
/** Belegung je Feld: 0 frei, −1 Weg, sonst Gebäude-Id. */
export function occupancy(s: GameState): Int32Array {
  const c = occ.get(s);
  if (c && c.rev === s.rev) return c.map;
  const map = new Int32Array(N * N);
  for (const r of s.roads) map[r] = -1;
  for (const b of s.buildings) {
    const n = BUILDINGS[b.kind].size;
    for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) map[(b.z + z) * N + b.x + x] = b.id;
  }
  occ.set(s, { rev: s.rev, map });
  return map;
}

/** Jahre, seit denen eine Höhe trocken liegt. Vor Spielbeginn sank das Meer etwa 3 m im Jahr. */
export function dryYears(s: GameState, h: number): number {
  if (h <= s.sea) return 0;
  const now = s.day / DAYS_PER_YEAR;
  if (h >= START_SEA) return now + (h - START_SEA) / 3;
  for (let y = 0; y < s.seaLog.length; y++) {
    const a = s.seaLog[y], b = y + 1 < s.seaLog.length ? s.seaLog[y + 1] : a - s.yearDrop;
    if (h >= b && b < a) return Math.max(0, now - (y + (a - h) / (a - b)));
  }
  return 0;
}
/** Bodengüte 0,25 bis 1: frischer Meeresboden ist versalzen. */
export function soilQuality(s: GameState, h: number): number {
  const y = dryYears(s, h) * (has(s, 'entsalzung') ? 2 : 1);
  return Math.min(1, 0.25 + (0.75 * y) / 4);
}
export function meanHeight(s: GameState, x: number, z: number, size: number): number {
  const w = getWorld(s.seed);
  let sum = 0;
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) sum += w.tile[(z + j) * N + x + i];
  return sum / (size * size);
}
export const waterReach = (s: GameState) => (has(s, 'stege') ? 9 : 4);
export function nearWater(s: GameState, x: number, z: number, size: number, reach = waterReach(s)): boolean {
  const w = getWorld(s.seed);
  for (let j = Math.max(0, z - reach); j < Math.min(N, z + size + reach); j++)
    for (let i = Math.max(0, x - reach); i < Math.min(N, x + size + reach); i++) if (w.tile[j * N + i] <= s.sea) return true;
  return false;
}
