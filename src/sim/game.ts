/** Spielbeginn, Tagesablauf, Jahreswechsel, Ziele. */
import { DAYS_PER_SEASON, DAYS_PER_YEAR, GOOD_IDS, HARBOR_IDS, RANKS, RIVAL_IDS, PARTIES, START_YEAR, type GoodId, type HarborId, type RankDef } from './data';
import { count, earn, emptyGoods, fmt, has, mark, mine, news, no, ok, ownedParcels, pactCount, popByTier, population, push, season, spend, year, yearIndex } from './core';
import { findSpot, fireStationNear, placeRaw, repairCost, startFire } from './build';
import { consume, finances, households, produce, refreshSites, research, updateMood } from './economy';
import { canAuction, openAuction, rivalBuild, rivalsSeason } from './auction';
import { driftPrices, moveShips, warnHarbors } from './trade';
import { openConference } from './diplomacy';
import { nextRandom, randInt } from './rng';
import type { Certainty, Deposit, GameState, ParcelState, Report, Result } from './types';
import { dryFraction, getWorld, MIN_SEA, N, START_SEA } from './world';

export const SAVE_VERSION = 1;

export function newGame(seed: number): GameState {
  const s: GameState = {
    version: SAVE_VERSION, seed, rng: seed ^ 0x2f6e2b1, day: 0, sea: START_SEA, yearDrop: 4, nextDrop: 4, peace: false, seaLog: [START_SEA],
    treasury: 26000, taxRate: 0.1, grainPrice: 1, stock: emptyGoods(), trend: emptyGoods(), supply: emptyGoods(1),
    buildings: [], roads: [], rev: 1, nextId: 1, parcels: [],
    rivals: Object.fromEntries(RIVAL_IDS.map((r) => [r, { money: 14000, relation: r === 'castell' ? 10 : r === 'brandt' ? -5 : 0, tradePact: false, truce: false, rumorUntil: 0, jamUntil: 0 }])) as GameState['rivals'],
    fisherRelation: 5, mood: 58, moodParts: [], scandal: 0, rank: 0, ships: [],
    prices: Object.fromEntries(HARBOR_IDS.map((h) => [h, Object.fromEntries(GOOD_IDS.map((g) => [g, { drift: 0, pressure: 0 }]))])) as Record<HarborId, Record<GoodId, { drift: number; pressure: number }>>,
    warned: [], inventions: [], research: null, knowledge: 0, progress: {}, auction: null, lastRequest: -99, conference: null,
    giftsThisYear: { brandt: 0, morosin: 0, castell: 0, fischer: 0 }, ledger: { income: {}, expense: {} }, reports: [],
    debtYears: 0, angryYears: 0, pending: [], news: [], goal: 0, goalsOn: true, done: {}, over: false, won: false,
  };
  Object.assign(s.stock, { holz: 90, ziegel: 40, fisch: 60, getreide: 20, salz: 20, brot: 10 });
  s.parcels = dealParcels(s);
  const spot = findSpot(s, 'rathaus', 62, 74, 30, 'player');
  if (!spot) throw new Error('Kein Platz für das Rathaus');
  placeRaw(s, 'rathaus', spot.x, spot.z, 'player');
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + 0.4;
    const h = findSpot(s, 'haus', spot.x + 1 + Math.cos(a) * 5, spot.z + 1 + Math.sin(a) * 5, 16, 'player');
    if (h) placeRaw(s, 'haus', h.x, h.z, 'player').pop = 44;
  }
  const f = findFishery(s);
  if (f) placeRaw(s, 'fischerei', f.x, f.z, 'player');
  const wood = findSpot(s, 'forst', spot.x - 7, spot.z - 4, 24, 'player');
  if (wood) placeRaw(s, 'forst', wood.x, wood.z, 'player');
  refreshSites(s);
  updateMood(s);
  news(s, 'info', `Frühling ${START_YEAR}. Der Damm steht, das Meer sinkt. Willkommen auf deiner Insel.`);
  return s;
}

/** Fischerei mit möglichst tiefem Wasser vor dem Steg, damit sie eine Weile hält. */
function findFishery(s: GameState): { x: number; z: number } | null {
  const w = getWorld(s.seed);
  let best: { x: number; z: number } | null = null, score = -1e9;
  for (let z = 24; z < N - 4; z += 2)
    for (let x = 4; x < N - 4; x += 2) {
      const h = w.tile[z * N + x];
      if (h < START_SEA || h > START_SEA + 5) continue;
      if (!findSpot(s, 'fischerei', x, z, 0, 'player')) continue;
      let low = 0;
      for (let j = -3; j <= 4; j++) for (let i = -3; i <= 4; i++) low = Math.min(low, w.tile[Math.min(N - 1, z + j) * N + Math.min(N - 1, x + i)] ?? 0);
      const v = -low - Math.hypot(x - 62, z - 74) * 0.4;
      if (v > score) { score = v; best = { x, z }; }
    }
  return best;
}

function dealParcels(s: GameState): ParcelState[] {
  const w = getWorld(s.seed);
  const list: ParcelState[] = w.parcels.map((p) => {
    const truth: Record<Deposit, boolean> = {
      salz: p.meanH < -28 && nextRandom(s) < 0.6,
      oel: p.meanH < -36 && nextRandom(s) < 0.32,
      kupfer: nextRandom(s) < 0.28,
    };
    const known = {} as Record<Deposit, Certainty>;
    for (const d of ['salz', 'oel', 'kupfer'] as Deposit[]) known[d] = truth[d] ? (nextRandom(s) < 0.45 ? 'sicher' : 'vermutet') : nextRandom(s) < 0.2 ? 'vermutet' : 'keine';
    return { owner: null, truth, known };
  });
  const near = w.parcels.map((p) => ({ id: p.id, d: Math.hypot(p.cx - 62, p.cz - 73), dry: dryFraction(w, p.id, START_SEA) })).sort((a, b) => a.d - b.d);
  const home: number[] = [];
  for (const p of near) if (home.length < 5 && p.dry >= 0.6) home.push(p.id);
  for (const id of home) list[id].owner = 'player';
  // Startland: Salz an der tiefsten eigenen Parzelle, Öl und Kupfer in der Nachbarschaft
  const lowest = [...home].sort((a, b) => w.parcels[a].meanH - w.parcels[b].meanH)[0];
  for (const id of home) list[id].truth.oel = false;
  for (const id of home) if (list[id].known.oel !== 'keine') list[id].known.oel = 'keine';
  list[lowest].truth.salz = true;
  list[lowest].known.salz = 'sicher';
  const next = near.filter((p) => !home.includes(p.id) && dryFraction(w, p.id, START_SEA - 10) >= 0.5);
  const give = (i: number, d: Deposit) => { const p = next[i]; if (p) { list[p.id].truth[d] = true; list[p.id].known[d] = 'sicher'; } };
  give(0, 'oel');
  give(1, 'kupfer');
  give(3, 'oel');
  give(4, 'kupfer');
  give(5, 'salz');
  return list;
}

// ---------- Ränge ----------
export interface Condition { text: string; have: string; want: string; met: boolean }
export function rankConditions(s: GameState, r: RankDef = RANKS[Math.min(RANKS.length - 1, s.rank + 1)]): Condition[] {
  const tiers = popByTier(s), c: Condition[] = [];
  const add = (text: string, have: number, want: number | undefined, show = fmt) => { if (want !== undefined) c.push({ text, have: show(have), want: show(want), met: have >= want }); };
  add('Einwohner', population(s), r.pop);
  add('Volkslaune', Math.floor(s.mood), r.mood);
  add('Eigene Parzellen', ownedParcels(s), r.parcels);
  add('Bürger und Städter', Math.round(tiers[2] + tiers[3]), r.citizens);
  add('Städter', Math.round(tiers[3]), r.urban);
  add('Kronen in der Kasse', s.treasury, r.treasury);
  add('Geschlossene Verträge', pactCount(s), r.pacts);
  if (r.peace) c.push({ text: 'Meeresfrieden', have: s.peace ? 'geschlossen' : 'offen', want: 'geschlossen', met: s.peace });
  return c;
}

// ---------- Ziele ----------
export const GOALS: { text: string; hint: string; met: (s: GameState) => boolean }[] = [
  { text: 'Baue zwei Wohnhäuser', hint: 'Im Baumenü unter Wohnen. Grün heißt: Hier passt es.', met: (s) => (s.done['bau:haus'] ?? 0) >= 2 },
  { text: 'Baue eine Ziegelei', hint: 'Ziegel brauchst du für fast alles Größere.', met: (s) => count(s, 'ziegelei') > 0 },
  { text: 'Gewinne Salz', hint: 'Eine Saline braucht eine Parzelle mit Salz. Die Parzellenansicht (P) zeigt sie.', met: (s) => (s.done['ware:salz'] ?? 0) > 0 },
  { text: 'Backe Brot', hint: 'Getreidehof und Bäckerei bauen. Mit Brot steigen Häuser zu Handwerkern auf.', met: (s) => (s.done['ware:brot'] ?? 0) > 0 },
  { text: 'Ersteigere eine Parzelle', hint: 'Klicke in der Parzellenansicht auf freies, trockenes Land.', met: (s) => (s.done['parzelle'] ?? 0) > 0 },
  { text: 'Schicke einen Frachter auf Handelsfahrt', hint: 'Hafen am Wasser bauen, im Fenster Handel einen Frachter kaufen.', met: (s) => (s.done['fahrt'] ?? 0) > 0 },
  { text: 'Werde Vorsteher', hint: 'Das Fenster Amt zeigt, was noch fehlt.', met: (s) => s.rank >= 1 },
  { text: 'Lenke eine Ölbohrung', hint: 'Bohrturm auf eine Parzelle mit Öl setzen und anklicken.', met: (s) => (s.done['bohrung'] ?? 0) > 0 },
  { text: 'Mache deine erste Erfindung', hint: 'Eine Akademie erzeugt Wissen. Wähle dann eine Erfindung.', met: (s) => s.inventions.length > 0 },
  { text: 'Schließe einen Vertrag', hint: 'Im Fenster Diplomatie. Geschenke bessern das Verhältnis.', met: (s) => pactCount(s) > 0 },
  { text: 'Baue ein Radio', hint: 'Kupfer, Glas und Holz kommen im Radiowerk zusammen.', met: (s) => (s.done['ware:radio'] ?? 0) > 0 },
  { text: 'Schließe den Meeresfrieden', hint: 'Meereskunde erfinden und auf der Dammkonferenz vier Stimmen gewinnen.', met: (s) => s.peace },
  { text: 'Werde Präsident', hint: 'Das letzte Amt. Alle Bedingungen stehen im Fenster Amt.', met: (s) => s.rank >= RANKS.length - 1 },
];

// ---------- Tagesablauf ----------
export function tick(s: GameState): boolean {
  if (s.pending.length || (s.over && !s.won)) return false;
  const before = { ...s.stock };
  s.day++;
  if (!s.peace) s.sea = Math.max(MIN_SEA, s.sea - s.yearDrop / DAYS_PER_YEAR);
  if (s.day % 4 === 0) { refreshSites(s); warnHarbors(s); }
  produce(s);
  consume(s);
  households(s);
  finances(s);
  updateMood(s);
  research(s);
  moveShips(s);
  driftPrices(s);
  for (const g of GOOD_IDS) s.trend[g] += (s.stock[g] - before[g] - s.trend[g]) * 0.08;
  dailyChance(s);
  if (s.goalsOn && s.goal < GOALS.length && GOALS[s.goal].met(s)) {
    news(s, 'gut', `Ziel erreicht: ${GOALS[s.goal].text}.`);
    s.goal++;
    earn(s, 'Prämien', 300);
  }
  if (s.day % DAYS_PER_SEASON === 0) seasonStart(s);
  return true;
}

function dailyChance(s: GameState) {
  for (const b of s.buildings) {
    if (b.owner !== 'player' || b.damaged || b.paused || b.eff <= 0) continue;
    if (b.kind !== 'bohrturm' && b.kind !== 'raffinerie') continue;
    const risk = 0.0011 * (fireStationNear(s, b) ? 0.4 : 1) * (has(s, 'loeschschaum') ? 0.5 : 1);
    if (nextRandom(s) < risk) { news(s, 'warnung', 'Feuer im Ölbetrieb!', b); startFire(s, b); }
  }
}

function seasonStart(s: GameState) {
  rivalsSeason(s);
  pranksOnPlayer(s);
  const q = season(s);
  if (q === 0) yearEnd(s);
  else if (q === 2 && !s.peace) openConference(s);
  else if (!s.auction && nextRandom(s) < 0.6) {
    const free = s.parcels.map((_, i) => i).filter((i) => canAuction(s, i).ok);
    if (free.length) openAuction(s, free[randInt(s, free.length)]);
  }
  if (q === 1) {
    s.parcels.forEach((p, i) => { if (p.owner && p.owner !== 'player') rivalBuild(s, p.owner, i); });
  }
}

function pranksOnPlayer(s: GameState) {
  for (const r of RIVAL_IDS) {
    const q = s.rivals[r];
    if (q.truce || q.relation > -20 || nextRandom(s) > 0.3) continue;
    const oil = mine(s).filter((b) => b.kind === 'bohrturm' && b.drill !== null && !b.damaged);
    if (oil.length && nextRandom(s) < 0.4) {
      const b = oil[randInt(s, oil.length)];
      news(s, 'warnung', `Jemand hat am Ventil gedreht. ${PARTIES[r].name} pfeift unschuldig.`, b);
      startFire(s, b);
    } else {
      s.scandal += 6;
      news(s, 'warnung', `${PARTIES[r].name} erzählt überall, dein Brot sei von gestern. Die Volkslaune leidet.`);
    }
  }
}

function yearEnd(s: GameState) {
  s.seaLog.push(s.sea);
  s.yearDrop = s.peace ? 0 : s.nextDrop;
  let promoted: number | null = null;
  if (s.rank < RANKS.length - 1 && rankConditions(s).every((c) => c.met)) {
    s.rank++;
    promoted = s.rank;
    earn(s, 'Prämien', RANKS[s.rank].bonus);
    news(s, 'gut', `Neues Amt: ${RANKS[s.rank].name}.`);
  }
  const rep: Report = {
    year: year(s) - 1, income: { ...s.ledger.income }, expense: { ...s.ledger.expense }, treasury: s.treasury,
    pop: population(s), mood: s.mood, sea: s.sea, parcels: ownedParcels(s), promoted,
  };
  s.reports.push(rep);
  s.ledger = { income: {}, expense: {} };
  s.giftsThisYear = { brandt: 0, morosin: 0, castell: 0, fischer: 0 };
  push(s, { type: 'report' });
  s.debtYears = s.treasury < -10000 ? s.debtYears + 1 : 0;
  s.angryYears = s.mood < 15 ? s.angryYears + 1 : 0;
  if (s.won) return;
  if (promoted === RANKS.length - 1) {
    s.won = true;
    push(s, { type: 'end', won: true, reason: `Nach ${yearIndex(s)} Jahren wählt dich das Neuland ins Präsidentenamt.` });
  } else if (s.debtYears >= 2 || s.angryYears >= 2) {
    s.over = true;
    push(s, { type: 'end', won: false, reason: s.debtYears >= 2 ? 'Zwei Jahre in Folge mehr als 10.000 Kronen Schulden: Die Bank übernimmt die Insel.' : 'Zwei Jahre in Folge tiefer Unmut: Die Bewohner wählen dich ab.' });
  }
}

export function closeReport(s: GameState, tax: number, grain: number): Result {
  if (s.pending[0]?.type !== 'report') return no('Kein Bericht offen');
  const r = setPolicy(s, tax, grain);
  if (!r.ok) return r;
  s.pending.shift();
  return ok;
}
export function setPolicy(s: GameState, tax: number, grain: number): Result {
  if (!(tax >= 0 && tax <= 0.3)) return no('Steuersatz zwischen 0 und 30 %');
  if (!(grain >= 0.5 && grain <= 2)) return no('Kornpreis zwischen 50 und 200 %');
  s.taxRate = tax;
  s.grainPrice = grain;
  return ok;
}
export function closeEnd(s: GameState): Result {
  if (s.pending[0]?.type !== 'end') return no('Kein Ende offen');
  s.pending.shift();
  return ok;
}

/** Ergebnis des Löschens. null: Die Feuerwehr übernimmt ohne dich. */
export function finishFire(s: GameState, saved: boolean | null): Result & { saved?: boolean } {
  const p = s.pending[0];
  if (p?.type !== 'fire') return no('Es brennt nicht');
  const b = s.buildings.find((q) => q.id === p.building);
  s.pending.shift();
  if (!b) return { ok: true, saved: true };
  const good = saved ?? nextRandom(s) < (fireStationNear(s, b) ? 0.75 : 0.4);
  if (good) news(s, 'gut', 'Der Brand ist gelöscht, der Betrieb läuft weiter.', b);
  else if (fireStationNear(s, b)) {
    spend(s, 'Reparaturen', Math.round(repairCost(b) / 2));
    news(s, 'warnung', 'Die Feuerwache hat das Schlimmste verhindert. Kleine Reparatur bezahlt.', b);
  } else {
    b.damaged = true;
    b.block = 'Ausgebrannt, Reparatur nötig';
    news(s, 'warnung', 'Der Betrieb ist ausgebrannt und steht still, bis du ihn reparierst.', b);
  }
  mark(s, 'brand');
  return { ok: true, saved: good };
}
