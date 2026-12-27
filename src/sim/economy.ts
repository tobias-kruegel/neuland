/** Betriebe, Bewohner, Steuern und Volkslaune. */
import { BUILDINGS, DAYS_PER_YEAR, GOODS, GOOD_IDS, KNOWLEDGE_CAP, INVENTIONS, SHIPS, TIERS, type GoodId } from './data';
import { addStock, count, earn, has, jobs, mark, meanHeight, mine, nearWater, news, no, ok, popByTier, population, soilQuality, spend, storageCap, workforce } from './core';
import type { Building, GameState, Result } from './types';
import type { InventionId } from './data';

export const staffing = (s: GameState) => Math.min(1, workforce(s) / Math.max(1, jobs(s)));

function bonus(s: GameState, b: Building): number {
  let m = has(s, 'strom') ? 1.15 : 1;
  if ((b.kind === 'baeckerei' || b.kind === 'raeucherei') && has(s, 'grossbackofen')) m *= 1.3;
  if (b.kind === 'fischerei' && has(s, 'meereskunde')) m *= 1.3;
  if (b.kind === 'bohrturm') m *= (b.drill ?? 0) * (has(s, 'rotation') ? 1.25 : 1);
  if (BUILDINGS[b.kind].soil) m *= b.soil;
  return m;
}
/** Menge je Tag bei voller Leistung (für Anzeigen). */
export function outputPerDay(s: GameState, b: Building): Partial<Record<GoodId, number>> {
  const d = BUILDINGS[b.kind], r: Partial<Record<GoodId, number>> = {};
  for (const [g, n] of Object.entries(d.out ?? {}) as [GoodId, number][]) r[g] = (n / d.days!) * bonus(s, b);
  return r;
}

export function refreshSites(s: GameState) {
  for (const b of s.buildings) {
    if (b.owner !== 'player') continue;
    const d = BUILDINGS[b.kind];
    if (d.needsWater) {
      const wet = nearWater(s, b.x, b.z, d.size);
      if (!wet && b.wet) news(s, 'warnung', `${d.name} trockengefallen: Das Wasser ist zu weit weg.`, b);
      b.wet = wet;
    }
    if (d.soil) b.soil = soilQuality(s, meanHeight(s, b.x, b.z, d.size));
  }
}

export function produce(s: GameState) {
  const staff = staffing(s), cap = storageCap(s);
  for (const b of s.buildings) {
    if (b.owner !== 'player') continue;
    const d = BUILDINGS[b.kind];
    b.eff = 0;
    if (b.kind === 'haus' || b.kind === 'rathaus') continue;
    if (b.damaged) { b.block = 'Ausgebrannt, Reparatur nötig'; continue; }
    if (b.paused) { b.block = 'Pausiert'; continue; }
    if (d.needsWater && !b.wet) { b.block = 'Trockengefallen'; continue; }
    if (b.kind === 'bohrturm' && b.drill === null) { b.block = 'Bohrung steht aus'; continue; }
    if (staff <= 0.02) { b.block = 'Keine Arbeitskräfte'; continue; }
    if (!d.out) { b.eff = staff; b.block = staff < 0.95 ? 'Zu wenige Arbeitskräfte' : null; continue; }
    const m = bonus(s, b);
    // Rohstoffe werden zu Beginn des Arbeitsgangs entnommen
    if (b.progress <= 0) {
      const lack = (Object.entries(d.in ?? {}) as [GoodId, number][]).find(([g, n]) => s.stock[g] < n);
      if (lack) { b.block = `Es fehlt ${GOODS[lack[0]].name}`; continue; }
      const full = (Object.keys(d.out) as GoodId[]).every((g) => s.stock[g] >= cap);
      if (full) { b.block = 'Lager voll'; continue; }
      for (const [g, n] of Object.entries(d.in ?? {}) as [GoodId, number][]) s.stock[g] -= n;
      b.progress = 1e-6;
    }
    b.progress = Math.min(1, b.progress + (staff * m) / d.days!);
    b.eff = staff * Math.min(1, m);
    if (b.progress >= 1) {
      const [g, n] = Object.entries(d.out)[0] as [GoodId, number];
      if (s.stock[g] + n > cap && s.stock[g] > cap - 1) { b.block = 'Lager voll'; b.eff = 0; continue; }
      addStock(s, g, n);
      mark(s, 'ware:' + g);
      b.progress = 0;
    }
    b.block = staff < 0.95 ? 'Zu wenige Arbeitskräfte' : d.soil && b.soil < 0.95 ? 'Boden noch versalzen' : null;
  }
}

export function demand(s: GameState): Record<GoodId, number> {
  const pops = popByTier(s);
  const d = Object.fromEntries(GOOD_IDS.map((g) => [g, 0])) as Record<GoodId, number>;
  pops.forEach((p, t) => { for (const [g, n] of Object.entries(TIERS[t].needs) as [GoodId, number][]) d[g] += (p / 100) * n; });
  return d;
}
export const retailPrice = (s: GameState, g: GoodId) => GOODS[g].price * (g === 'brot' ? s.grainPrice : 1) * 0.72;

export function consume(s: GameState) {
  const d = demand(s);
  for (const g of GOOD_IDS) {
    if (d[g] <= 0) { s.supply[g] += (1 - s.supply[g]) * 0.05; continue; }
    const got = Math.min(d[g], s.stock[g]);
    s.stock[g] -= got;
    earn(s, 'Verkauf an Bewohner', got * retailPrice(s, g));
    s.supply[g] += (got / d[g] - s.supply[g]) * 0.12;
  }
}

/** Mittlere Versorgung einer Bewohnerstufe, 0..1. */
export function tierSupply(s: GameState, tier: number): number {
  const g = Object.keys(TIERS[tier].needs) as GoodId[];
  return g.reduce((a, q) => a + s.supply[q], 0) / g.length;
}
const newNeeds = (tier: number) =>
  (Object.keys(TIERS[tier].needs) as GoodId[]).filter((g) => tier === 0 || !(g in TIERS[tier - 1].needs));

export function households(s: GameState) {
  let upgrades = 0;
  const moveIn = 0.6 + s.mood / 70;
  for (const b of s.buildings) {
    if (b.owner !== 'player' || b.kind !== 'haus') continue;
    const cap = TIERS[b.tier].cap;
    const supply = tierSupply(s, b.tier);
    const target = cap * Math.min(1, 0.25 + supply * 0.85) * (s.mood < 30 ? 0.5 + s.mood / 60 : 1);
    if (b.pop < target) b.pop = Math.min(target, b.pop + cap * 0.035 * moveIn);
    else b.pop = Math.max(target, b.pop - cap * 0.02);
    b.block = null;
    // Aufstieg
    if (b.tier < TIERS.length - 1) {
      const fresh = newNeeds(b.tier + 1);
      const missing = fresh.find((g) => s.stock[g] < 10);
      if (missing) b.block = `Aufstieg braucht ${GOODS[missing].name} im Lager`;
      else if (s.mood < 45) b.block = 'Aufstieg braucht bessere Volkslaune';
      else if (supply < 0.88 || b.pop < cap * 0.88) b.block = 'Aufstieg braucht gute Versorgung';
      const go = !b.block;
      b.up = go ? b.up + 1 : Math.max(0, b.up - 1);
      if (b.up >= 10 && upgrades === 0 && s.day % 2 === 0) {
        const bricks = 2 + b.tier * 2;
        if (s.stock.ziegel >= bricks) {
          s.stock.ziegel -= bricks;
          b.tier++; b.up = 0; b.down = 0; upgrades++;
          s.rev++;
          if (!s.done['stufe:' + b.tier]) news(s, 'gut', `Die ersten ${TIERS[b.tier].plural} leben auf deiner Insel.`, b);
          mark(s, 'stufe:' + b.tier);
        } else b.block = 'Aufstieg braucht Ziegel';
      }
    }
    // Abstieg, wenn die Güter der eigenen Stufe lange fehlen
    const own = newNeeds(b.tier);
    const poor = b.tier > 0 && own.some((g) => s.supply[g] < 0.3);
    b.down = poor ? b.down + 1 : Math.max(0, b.down - 2);
    if (b.down > 30 + (b.id % 12)) {
      b.tier--; b.down = 0; b.up = 0;
      s.rev++;
      news(s, 'warnung', `Ein Haus steigt ab: Es fehlt ${GOODS[own.find((g) => s.supply[g] < 0.3) ?? own[0]].name}.`, b);
    }
  }
}

export const taxPerYear = (s: GameState, rate = s.taxRate) => popByTier(s).reduce((a, p, t) => a + (p * TIERS[t].taxBase * rate) / 10, 0);
export function upkeepPerYear(s: GameState): number {
  let u = 0;
  for (const b of mine(s)) u += BUILDINGS[b.kind].upkeep * (b.paused ? 0.5 : 1);
  for (const q of s.ships) u += SHIPS[q.kind].upkeep;
  return u;
}
/** Eine größere Stadt kostet je Kopf mehr Verwaltung. */
export const adminPerYear = (s: GameState) => (population(s) ** 2) / 520;
export function finances(s: GameState) {
  earn(s, 'Steuern', taxPerYear(s) / DAYS_PER_YEAR);
  spend(s, 'Unterhalt', upkeepPerYear(s) / DAYS_PER_YEAR);
  spend(s, 'Verwaltung', adminPerYear(s) / DAYS_PER_YEAR);
  if (s.treasury < 0) spend(s, 'Zinsen', (-s.treasury * 0.1) / DAYS_PER_YEAR);
}

export function moodBreakdown(s: GameState, rate = s.taxRate, grain = s.grainPrice): { name: string; value: number }[] {
  const pops = popByTier(s), pop = Math.max(1, population(s));
  const avg = pops.reduce((a, p, t) => a + p * tierSupply(s, t), 0) / pop;
  const parts = [
    { name: 'Grundstimmung', value: 50 },
    { name: 'Versorgung', value: Math.max(-40, Math.min(18, (avg - 0.78) * 82)) },
    { name: 'Steuern', value: (0.1 - rate) * 150 },
    { name: 'Kornpreis', value: (1 - grain) * 18 },
  ];
  const parks = mine(s).filter((b) => b.kind === 'park' && !b.paused).length;
  if (parks) parts.push({ name: 'Promenaden', value: Math.min(12, (parks * 500 * 12) / pop) });
  const idle = 1 - Math.min(1, jobs(s) / Math.max(1, workforce(s)));
  if (idle > 0.35 && pop > 200) parts.push({ name: 'Arbeitslosigkeit', value: -(idle - 0.35) * 22 });
  const tiers = pops.reduce((a, p, t) => a + p * t, 0) / pop;
  if (tiers > 0.1) parts.push({ name: 'Wohlstand', value: tiers * 3 });
  if (has(s, 'volksbildung')) parts.push({ name: 'Volksbildung', value: 5 });
  if (s.peace) parts.push({ name: 'Meeresfrieden', value: 6 });
  if (s.scandal > 0.5) parts.push({ name: 'Skandal', value: -s.scandal });
  if (s.treasury < 0) parts.push({ name: 'Leere Kasse', value: -8 });
  return parts;
}
export const moodTarget = (parts: { value: number }[]) => Math.min(100, Math.max(0, parts.reduce((a, p) => a + p.value, 0)));
export function updateMood(s: GameState) {
  s.moodParts = moodBreakdown(s);
  s.mood += (moodTarget(s.moodParts) - s.mood) * 0.035;
  s.scandal *= 0.985;
}

// ---------- Erfindungen ----------
export function knowledgePerDay(s: GameState): number {
  const staff = staffing(s);
  return count(s, 'akademie') ? mine(s).filter((b) => b.kind === 'akademie' && !b.paused).length * 0.9 * staff * (has(s, 'volksbildung') ? 1.25 : 1) : 0;
}
export function research(s: GameState) {
  const k = knowledgePerDay(s);
  if (!s.research) { s.knowledge = Math.min(Math.max(KNOWLEDGE_CAP, s.knowledge), s.knowledge + k); return; }
  const id = s.research, d = INVENTIONS[id];
  const use = k + s.knowledge;
  s.knowledge = 0;
  s.progress[id] = (s.progress[id] ?? 0) + use;
  if (s.progress[id]! >= d.cost) {
    s.knowledge = Math.min(KNOWLEDGE_CAP, s.progress[id]! - d.cost);
    delete s.progress[id];
    s.inventions.push(id);
    s.research = null;
    mark(s, 'erfindung');
    news(s, 'gut', `Erfunden: ${d.name}. ${d.text}`);
    refreshSites(s);
  }
}
export function canResearch(s: GameState, id: InventionId): Result {
  if (has(s, id)) return no('Schon erfunden');
  const lack = INVENTIONS[id].needs.find((n) => !has(s, n));
  if (lack) return no(`Braucht zuerst ${INVENTIONS[lack].name}`);
  if (!count(s, 'akademie')) return no('Braucht eine Akademie');
  return ok;
}
export function setResearch(s: GameState, id: InventionId): Result {
  const c = canResearch(s, id);
  if (c.ok) s.research = id;
  return c;
}
