/** Planvoller Testspieler: nutzt nur öffentliche Befehle und beweist, dass das Spiel gewinnbar ist. */
import { BUILDINGS, DAYS_PER_YEAR, GOODS, GOOD_IDS, HARBOR_IDS, INVENTION_IDS, PARTY_IDS, RIVAL_IDS, type BuildingKind, type GoodId } from '../src/sim/data';
import { build, checkAfford, demolish, findSpot, finishDrill, repair } from '../src/sim/build';
import { auctionStep, buyFromRival, canAuction, canDeal, dealPrice, canRaise, dismissAuction, leaveAuction, nextBid, parcelValue, raise, requestAuction } from '../src/sim/auction';
import { canResearch, demand, outputPerDay, setResearch } from '../src/sim/economy';
import { approval, canPeace, closeConference, favor, gift, pact, propose, relation, vote, VOTE_AT } from '../src/sim/diplomacy';
import { answerEncounter, buyShip, canBuyShip, quoteSell, reachable, sendShip } from '../src/sim/trade';
import { count, has, jobs, mine, ownedParcels, population, storageCap, workforce } from '../src/sim/core';
import { closeEnd, closeReport, finishFire, newGame, tick } from '../src/sim/game';
import type { GameState } from '../src/sim/types';
import { dryFraction, getWorld } from '../src/sim/world';

function handle(s: GameState) {
  const p = s.pending[0];
  if (p.type === 'report') closeReport(s, s.mood > 72 ? 0.16 : s.mood > 60 ? 0.12 : 0.08, 1);
  else if (p.type === 'end') closeEnd(s);
  else if (p.type === 'encounter') { if (!answerEncounter(s, 'zahlen').ok) answerEncounter(s, 'ausweichen'); }
  else if (p.type === 'fire') finishFire(s, null);
  else if (p.type === 'conference') {
    const c = s.conference!;
    if (canPeace(s).ok) {
      propose(s, 0, true);
      for (const q of PARTY_IDS) while (approval(s, c, q) < VOTE_AT && (favor(s, q, 'ware').ok || favor(s, q, 'geld').ok));
      if (PARTY_IDS.filter((q) => approval(s, c, q) >= VOTE_AT).length < 3) propose(s, 2, false);
    } else propose(s, s.sea > -52 ? 4 : 2, false);
    vote(s); closeConference(s);
  } else if (p.type === 'auction') {
    const a = s.auction!;
    const limit = Math.min(s.treasury * 0.6, parcelValue(s, a.parcel) * (score(s, a.parcel) > 20000 ? 2.5 : 1.4));
    while (!a.done) {
      if (a.leader !== 'player') {
        if (nextBid(s) <= limit && canRaise(s).ok) raise(s);
        else { leaveAuction(s); break; }
      }
      auctionStep(s);
    }
    dismissAuction(s);
  }
}
const planned = (s: GameState, g: GoodId) => mine(s).reduce((n, b) => n + (b.damaged || (BUILDINGS[b.kind].needsWater && !b.wet) ? 0 : (outputPerDay(s, b)[g] ?? 0)), 0);
const used = (s: GameState, g: GoodId) => mine(s).reduce((n, b) => n + ((BUILDINGS[b.kind].in?.[g] ?? 0) / (BUILDINGS[b.kind].days ?? 1)), 0);

function put(s: GameState, kind: BuildingKind): boolean {
  if (!checkAfford(s, kind).ok) return false;
  const hall = s.buildings.find((b) => b.kind === 'rathaus')!;
  const w = getWorld(s.seed);
  const centers = [{ x: hall.x, z: hall.z }, ...s.parcels.flatMap((p, i) => (p.owner === 'player' ? [{ x: Math.round(w.parcels[i].cx), z: Math.round(w.parcels[i].cz) }] : []))];
  for (const c of centers) {
    const spot = findSpot(s, kind, c.x, c.z, 11, 'player');
    if (spot && build(s, kind, spot.x, spot.z).ok) return true;
  }
  return false;
}
const MAKER: Partial<Record<GoodId, BuildingKind>> = {
  holz: 'forst', ziegel: 'ziegelei', fisch: 'fischerei', getreide: 'hof', salz: 'saline', brot: 'baeckerei', salzfisch: 'raeucherei',
  oel: 'bohrturm', kerosin: 'raffinerie', kupfer: 'mine', glas: 'glashuette', radio: 'radiowerk',
};
/** Ufer sichern, bevor die alten Fischgründe trockenfallen. */
function coast(s: GameState, p: number): number {
  const w = getWorld(s.seed);
  const wet = (i: number) => dryFraction(w, i, s.sea) < 0.93;
  const have = s.parcels.filter((q, i) => q.owner === 'player' && wet(i)).length;
  return wet(p) && have < 3 ? 30000 : 0;
}
/** Fehlende Vorkommen zuerst. */
function score(s: GameState, p: number): number {
  const has = (d: 'salz' | 'oel' | 'kupfer') => s.parcels.some((q) => q.owner === 'player' && q.known[d] === 'sicher');
  const k = s.parcels[p].known;
  return parcelValue(s, p) + (['oel', 'kupfer', 'salz'] as const).reduce((a, d) => a + (k[d] !== 'keine' && !has(d) ? 20000 : 0), 0) + coast(s, p);
}
function plan(s: GameState) {
  for (const b of mine(s)) {
    if (b.kind === 'bohrturm' && b.drill === null) finishDrill(s, b.id, 0.7);
    if (b.damaged) repair(s, b.id);
    if (BUILDINGS[b.kind].needsWater && !b.wet) demolish(s, b.id);
  }
  if (!s.research) for (const id of INVENTION_IDS) if (canResearch(s, id).ok) { setResearch(s, id); break; }
  if (s.treasury < 2500) return;
  const pop = population(s), d = demand(s);
  const tierGoal: GoodId[] = ['fisch', 'holz', 'ziegel'];
  if (pop > 330) tierGoal.push('salz', 'getreide', 'brot');
  if (pop > 800) tierGoal.push('salzfisch', 'oel', 'kerosin');
  if (pop > 1700 && planned(s, 'kerosin') > 0) tierGoal.push('kupfer', 'glas', 'radio');
  const short = workforce(s) < jobs(s) * 1.03;
  const reserve = pop > 800 ? 4000 : 1500;
  if (!short)
    for (const g of tierGoal) {
      const base = { holz: 2.4, ziegel: 1.8, fisch: 1, salz: 1, getreide: 1, brot: 1, salzfisch: 0.6, oel: 1, kerosin: 1, kupfer: 0.5, glas: 0.6, radio: 0.3 }[g];
      const need = Math.max(base, (d[g] + used(s, g)) * 1.15 + (['holz', 'ziegel'].includes(g) ? pop / 1500 : 0));
      const kind = MAKER[g]!;
      if (planned(s, g) < need && s.stock[g] < storageCap(s) * 0.8 && s.treasury > BUILDINGS[kind].cost + reserve * 0.5) {
        const open = (Object.keys(BUILDINGS[kind].in ?? {}) as GoodId[]).every((i) => planned(s, i) > 0);
        if (open && put(s, kind)) return;
      }
    }
  if (short || jobs(s) > workforce(s) * 0.75 || (s.day % 16 === 0 && s.supply.fisch > 0.95 && s.stock.fisch > 30 && s.treasury > 7000)) { if (s.supply.fisch > 0.8 && pop < 8500 && put(s, 'haus')) return; }
  if (pop > 600 && !count(s, 'akademie')) { if (put(s, 'akademie')) return; }
  if (pop > 1500 && count(s, 'akademie') < 2) { if (put(s, 'akademie')) return; }
  if (count(s, 'park') < pop / 600) { if (put(s, 'park')) return; }
  if (count(s, 'lager') < pop / 900) { if (put(s, 'lager')) return; }
  if (pop > 500 && !count(s, 'hafen')) { if (put(s, 'hafen')) return; }
  if (count(s, 'bohrturm') && !count(s, 'feuerwache')) { if (put(s, 'feuerwache')) return; }
  if (count(s, 'hafen') && s.ships.length < 2 && canBuyShip(s, 'frachter').ok && s.treasury > 9000) { buyShip(s, 'frachter'); return; }
  if (s.treasury > 5500 && s.day % 11 === 0) {
    const free = s.parcels.map((_, i) => i).filter((i) => canAuction(s, i).ok).sort((a, b) => score(s, b) - score(s, a));
    if (free.length) requestAuction(s, free[0]);
    if (!s.auction) {
      const deals = s.parcels.map((_, i) => i).filter((i) => canDeal(s, i).ok && dealPrice(s, i) < s.treasury * 0.7).sort((a, b) => score(s, b) - score(s, a));
      if (deals.length && (score(s, deals[0]) > 20000 || s.treasury > 20000)) buyFromRival(s, deals[0]);
    }
  }
  if (s.treasury > 16000 && s.day % 10 === 0) {
    for (const r of RIVAL_IDS) if (!pact(s, r, 'ruhe').ok) pact(s, r, 'handel');
    const cold = [...PARTY_IDS].sort((a, b) => relation(s, a) - relation(s, b))[0];
    gift(s, cold);
  }
  for (const q of s.ships) {
    if (q.phase !== 'idle') continue;
    let best = 0, go: null | (() => void) = null;
    for (const h of HARBOR_IDS) {
      if (!reachable(s, q.kind, h)) continue;
      for (const g of GOOD_IDS) {
        const n = Math.min(60, Math.floor(s.stock[g] - storageCap(s) * 0.55));
        if (n < 20) continue;
        const v = quoteSell(s, h, g, n);
        if (v > best) { best = v; go = () => void sendShip(s, q.id, h, [{ good: g, n }], [], false); }
      }
    }
    go?.();
  }
}
export function playBot(seed: number, years: number, each?: (s: GameState) => void): GameState {
  const s = newGame(seed);
  let guard = 0;
  while (s.day < years * DAYS_PER_YEAR && !s.won && !s.over && guard++ < 1e6) {
    if (s.pending.length) { handle(s); continue; }
    plan(s);
    if (s.pending.length) continue;
    tick(s);
    each?.(s);
  }
  return s;
}
export function summary(s: GameState): string {
  const r = s.reports.map((q) => `${q.year}: pop ${q.pop} mood ${q.mood.toFixed(0)} geld ${q.treasury.toFixed(0)} meer ${q.sea.toFixed(0)} parz ${q.parcels}${q.promoted ? ' RANG ' + q.promoted : ''}`);
  const k: Record<string, number> = {};
  for (const b of mine(s)) k[b.kind] = (k[b.kind] ?? 0) + 1;
  return [...r, JSON.stringify(k), `Land ${ownedParcels(s)}, Stufen ${[0, 1, 2, 3].map((t) => mine(s).filter((b) => b.kind === 'haus' && b.tier === t).length)}, ${s.inventions.length} Erfindungen, Frieden ${s.peace}, funk ${has(s, 'funk')}`,
    GOOD_IDS.map((g) => `${GOODS[g].name} ${s.stock[g].toFixed(0)}/${s.supply[g].toFixed(2)}`).join(' ')].join('\n');
}
