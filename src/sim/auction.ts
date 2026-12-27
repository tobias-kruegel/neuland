import { DAYS_PER_YEAR, PARTIES, PRANKS, RIVAL_IDS, type BuildingKind, type PrankId, type RivalId } from './data';
import { has, mark, news, no, ok, push, spend, yearIndex, fmt } from './core';
import { findSpot, placeRaw } from './build';
import { nextRandom, randInt } from './rng';
import type { Certainty, Deposit, GameState, Owner, Result } from './types';
import { dryFraction, getWorld, N } from './world';

const CHANCE: Record<Certainty, number> = { keine: 0, vermutet: 0.55, sicher: 1 };
const WORTH: Record<Deposit, number> = { salz: 1200, oel: 5200, kupfer: 3600 };
export const DRY_SHARE = 0.45;
export const SURVEY_COST = 600;
export const REQUEST_FEE = 200;

export function parcelValue(s: GameState, p: number, taste?: Record<Deposit, number>): number {
  const w = getWorld(s.seed);
  let v = 900 + w.parcels[p].tiles.length * 9 * dryFraction(w, p, s.sea);
  for (const d of ['salz', 'oel', 'kupfer'] as Deposit[]) v += WORTH[d] * CHANCE[s.parcels[p].known[d]] * (taste?.[d] ?? 1);
  return v * (1 + yearIndex(s) * 0.05);
}
export function canAuction(s: GameState, p: number): Result {
  if (s.parcels[p].owner) return no('Schon vergeben');
  const f = dryFraction(getWorld(s.seed), p, s.sea);
  if (f < DRY_SHARE) return no(`Erst zu ${Math.round(f * 100)} % trocken, nötig sind 45 %`);
  return ok;
}
export function requestAuction(s: GameState, p: number): Result {
  const c = canAuction(s, p);
  if (!c.ok) return c;
  if (s.auction) return no('Es läuft schon eine Auktion');
  if (s.pending.length) return no('Erst die offene Entscheidung treffen');
  if (s.day - s.lastRequest < 10) return no(`Das Amt braucht noch ${10 - (s.day - s.lastRequest)} Tage`);
  if (s.treasury < REQUEST_FEE) return no('Zu wenig Geld für die Gebühr');
  spend(s, 'Parzellen', REQUEST_FEE);
  s.lastRequest = s.day;
  openAuction(s, p);
  return ok;
}
export function openAuction(s: GameState, p: number) {
  const base = parcelValue(s, p);
  const limits = {} as Record<RivalId, number>;
  for (const r of RIVAL_IDS) {
    const q = s.rivals[r];
    const will = parcelValue(s, p, PARTIES[r].taste) * (0.7 + nextRandom(s) * 0.6) * (q.rumorUntil > s.day ? 0.75 : 1);
    limits[r] = Math.max(0, Math.min(q.money * 0.75, will));
  }
  s.auction = { parcel: p, price: Math.round((base * 0.4) / 50) * 50, leader: null, strikes: 0, limits, playerOut: false, rounds: 0, done: false, log: [] };
  push(s, { type: 'auction' });
}
export const increment = (price: number, rounds: number) => Math.max(200, Math.round((price * 0.06) / 50) * 50) * (rounds > 25 ? 2 : 1);
export const nextBid = (s: GameState) => {
  const a = s.auction!;
  return a.leader ? a.price + increment(a.price, a.rounds) : a.price;
};
export const ownerName = (o: Owner) => (o === 'player' ? 'Du' : PARTIES[o].name);

/** Ein Schlag der Auktionsuhr: Ein Rivale bietet, oder der Hammer fällt. */
export function auctionStep(s: GameState) {
  const a = s.auction;
  if (!a || a.done) return;
  a.rounds++;
  const bid = nextBid(s);
  const keen = RIVAL_IDS.filter((r) => r !== a.leader && a.limits[r] >= bid);
  if (keen.length && nextRandom(s) < 0.72) {
    const r = keen[randInt(s, keen.length)];
    a.leader = r;
    a.price = bid;
    a.strikes = 0;
    a.log.push(`${PARTIES[r].name} bietet ${fmt(bid)}`);
    return;
  }
  a.strikes++;
  a.log.push(['Zum Ersten …', 'Zum Zweiten …', 'Zum Dritten!'][a.strikes - 1]);
  if (a.strikes >= 3) close(s);
}
export function canRaise(s: GameState): Result {
  const a = s.auction;
  if (!a || a.done) return no('Keine laufende Auktion');
  if (a.playerOut) return no('Du bist ausgestiegen');
  if (a.leader === 'player') return no('Du führst schon');
  if (s.treasury < nextBid(s)) return no('So viel Geld hast du nicht');
  return ok;
}
export function raise(s: GameState): Result {
  const c = canRaise(s);
  if (!c.ok) return c;
  const a = s.auction!;
  a.price = nextBid(s);
  a.leader = 'player';
  a.strikes = 0;
  a.log.push(`Du bietest ${fmt(a.price)}`);
  return ok;
}
/** Aussteigen beendet die Auktion zügig unter den Rivalen. */
export function leaveAuction(s: GameState): Result {
  const a = s.auction;
  if (!a || a.done) return no('Keine laufende Auktion');
  if (a.leader === 'player') return no('Du führst: Dein Gebot gilt');
  a.playerOut = true;
  while (!a.done) auctionStep(s);
  return ok;
}
function close(s: GameState) {
  const a = s.auction!;
  a.done = true;
  const p = s.parcels[a.parcel], w = getWorld(s.seed).parcels[a.parcel], at = { x: w.cx, z: w.cz };
  if (!a.leader) { news(s, 'info', `Parzelle ${a.parcel + 1} fand keinen Käufer.`, at); return; }
  p.owner = a.leader;
  s.rev++;
  if (a.leader === 'player') {
    spend(s, 'Parzellen', a.price);
    for (const r of RIVAL_IDS) if (a.limits[r] > a.price * 0.7) s.rivals[r].relation -= 1.5;
    mark(s, 'parzelle');
    news(s, 'gut', `Parzelle ${a.parcel + 1} gehört dir.`, at);
  } else {
    s.rivals[a.leader].money -= a.price;
    news(s, 'info', `Parzelle ${a.parcel + 1} geht an ${ownerName(a.leader)}.`, at);
    for (let i = 0; i < 3; i++) rivalBuild(s, a.leader, a.parcel);
  }
}
export function dismissAuction(s: GameState): Result {
  if (!s.auction?.done) return no('Die Auktion läuft noch');
  s.auction = null;
  s.pending = s.pending.filter((p) => p.type !== 'auction');
  return ok;
}

export function rivalBuild(s: GameState, r: RivalId, parcel: number) {
  const w = getWorld(s.seed), p = w.parcels[parcel];
  const here = s.buildings.filter((b) => b.owner === r && w.parcelOf[b.z * N + b.x] === parcel);
  if (here.length >= 7) return;
  const t = s.parcels[parcel].truth;
  const list: BuildingKind[] = [];
  if (t.oel) list.push('bohrturm');
  if (t.kupfer) list.push('mine');
  if (t.salz) list.push('saline');
  list.push('haus', 'haus', 'forst', 'haus', 'lager');
  const kind = list[Math.min(here.length, list.length - 1)];
  // Rivalen kennen ihr eigenes Land
  const known = s.parcels[parcel].known;
  for (const d of ['salz', 'oel', 'kupfer'] as Deposit[]) known[d] = t[d] ? 'sicher' : 'keine';
  const spot = findSpot(s, kind, p.cx + (nextRandom(s) - 0.5) * 6, p.cz + (nextRandom(s) - 0.5) * 6, 9, r);
  if (!spot) return;
  const b = placeRaw(s, kind, spot.x, spot.z, r);
  b.drill = 1;
  b.eff = 1;
  if (kind === 'haus') { b.tier = randInt(s, 3); b.pop = 40; }
}

/** Freihandkauf: Rivalen verkaufen bei gutem Verhältnis zum Aufpreis und räumen ihr Land. */
export function dealPrice(s: GameState, p: number): number {
  const o = s.parcels[p].owner;
  if (!o || o === 'player') return 0;
  return Math.round((parcelValue(s, p, PARTIES[o].taste) * (2 - s.rivals[o].relation / 200)) / 50) * 50;
}
export function canDeal(s: GameState, p: number): Result {
  const o = s.parcels[p].owner;
  if (!o || o === 'player') return no('Gehört keinem Rivalen');
  if (s.rivals[o].relation < 0) return no('Nur bei gutem Verhältnis (ab 0)');
  if (s.treasury < dealPrice(s, p)) return no('Zu wenig Geld');
  return ok;
}
export function buyFromRival(s: GameState, p: number): Result {
  const c = canDeal(s, p);
  if (!c.ok) return c;
  const o = s.parcels[p].owner as RivalId, price = dealPrice(s, p), w = getWorld(s.seed);
  spend(s, 'Parzellen', price);
  s.rivals[o].money += price;
  s.buildings = s.buildings.filter((b) => b.owner !== o || w.parcelOf[b.z * N + b.x] !== p);
  s.parcels[p].owner = 'player';
  s.rev++;
  mark(s, 'parzelle');
  news(s, 'gut', `${PARTIES[o].name} verkauft dir Parzelle ${p + 1}.`, { x: w.parcels[p].cx, z: w.parcels[p].cz });
  return ok;
}

export function surveyCost(s: GameState) { return has(s, 'geologie') ? 0 : SURVEY_COST; }
export function survey(s: GameState, p: number): Result {
  const q = s.parcels[p];
  if (!(Object.keys(q.known) as Deposit[]).some((d) => q.known[d] === 'vermutet')) return no('Alles ist schon bekannt');
  if (s.treasury < surveyCost(s)) return no('Zu wenig Geld');
  spend(s, 'Gutachten', surveyCost(s));
  reveal(s, p);
  mark(s, 'gutachten');
  return ok;
}
export function reveal(s: GameState, p: number) {
  const q = s.parcels[p];
  for (const d of ['salz', 'oel', 'kupfer'] as Deposit[]) q.known[d] = q.truth[d] ? 'sicher' : 'keine';
}

export function prank(s: GameState, r: RivalId, id: PrankId): Result & { caught?: boolean } {
  const d = PRANKS[id], q = s.rivals[r];
  if (s.treasury < d.cost) return no('Zu wenig Geld');
  if (q.truce) return no('Der Vertrag Nichteinmischung verbietet das');
  if (id === 'geruecht' && q.rumorUntil > s.day) return no('Das Gerücht macht noch die Runde');
  if (id === 'gestaenge' && q.jamUntil > s.day) return no('Das Gestänge ist schon locker');
  const w = getWorld(s.seed);
  const secret = s.parcels.map((_, i) => i).filter((i) => !s.parcels[i].owner && Object.values(s.parcels[i].known).includes('vermutet'))
    .sort((a, b) => w.parcels[b].meanH - w.parcels[a].meanH);
  if (id === 'karten' && !secret.length) return no('Es gibt keine offenen Vermutungen');
  spend(s, 'Heimliches', d.cost);
  mark(s, 'streich');
  if (id === 'geruecht') q.rumorUntil = s.day + DAYS_PER_YEAR;
  if (id === 'gestaenge') q.jamUntil = s.day + DAYS_PER_YEAR;
  if (id === 'karten') for (const i of secret.slice(0, 3)) reveal(s, i);
  if (nextRandom(s) < d.risk) {
    spend(s, 'Strafen', 2000);
    q.relation = Math.max(-100, q.relation - 30);
    q.tradePact = false;
    s.scandal += 12;
    news(s, 'warnung', `Ertappt! ${PARTIES[r].name} verlangt 2.000 Kronen Entschädigung, und das Volk schüttelt den Kopf.`);
    return { ok: true, caught: true };
  }
  return { ok: true, caught: false };
}

export function rivalsSeason(s: GameState) {
  for (const r of RIVAL_IDS) {
    const q = s.rivals[r];
    const n = s.parcels.filter((p) => p.owner === r).length;
    q.money += (900 + 750 * n) * (q.jamUntil > s.day ? 0.4 : 1);
  }
}
