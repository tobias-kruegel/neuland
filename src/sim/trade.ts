import { BUY_MARKUP, GOODS, GOOD_IDS, HARBORS, HARBOR_IDS, RIVAL_IDS, SHIPS, SHIP_NAMES, type GoodId, type HarborId } from './data';
import { addStock, count, earn, fmt, has, mark, mine, news, no, ok, push, spend } from './core';
import { nextRandom } from './rng';
import type { CargoLine, GameState, Result, Ship } from './types';

const PER_UNIT = 0.0045;
const FLOOR = 0.35;

export const tradeBonus = (s: GameState) => 1 + 0.05 * RIVAL_IDS.filter((r) => s.rivals[r].tradePact).length;
export function sellPrice(s: GameState, h: HarborId, g: GoodId, extra = 0): number {
  const p = s.prices[h][g];
  return GOODS[g].price * (HARBORS[h].mult[g] ?? 1) * (1 + p.drift) * Math.max(FLOOR, 1 + p.pressure + extra);
}
/** Der Handelsvertrag verbessert beide Seiten; der Einkauf bleibt stets teurer als der Verkauf. */
export function buyPrice(s: GameState, h: HarborId, g: GoodId, extra = 0): number {
  return Math.max(sellPrice(s, h, g, extra) * BUY_MARKUP, sellPrice(s, h, g, extra) * tradeBonus(s) * 1.02);
}
export function quoteSell(s: GameState, h: HarborId, g: GoodId, n: number): number {
  let sum = 0;
  for (let i = 0; i < n; i++) sum += sellPrice(s, h, g, -PER_UNIT * (i + 0.5));
  return sum * tradeBonus(s);
}
export function quoteBuy(s: GameState, h: HarborId, g: GoodId, n: number): number {
  let sum = 0;
  for (let i = 0; i < n; i++) sum += buyPrice(s, h, g, PER_UNIT * (i + 0.5));
  return sum;
}

export const portsWorking = (s: GameState) => mine(s).filter((b) => b.kind === 'hafen' && b.wet && !b.paused).length;
export const fleet = (s: GameState, kind: Ship['kind']) => s.ships.filter((q) => q.kind === kind).length;
export function canBuyShip(s: GameState, kind: Ship['kind']): Result {
  const d = SHIPS[kind];
  if (kind === 'zeppelin' && !has(s, 'luftschiff')) return no('Braucht die Erfindung Luftschiffbau');
  const homes = kind === 'frachter' ? count(s, 'hafen') * 3 : count(s, 'luftschiffhafen') * 2;
  if (!homes) return no(kind === 'frachter' ? 'Braucht einen Hafen' : 'Braucht einen Luftschiffhafen');
  if (fleet(s, kind) >= homes) return no('Kein Liegeplatz frei');
  if (s.treasury < d.cost) return no('Zu wenig Geld');
  return ok;
}
export function buyShip(s: GameState, kind: Ship['kind']): Result {
  const c = canBuyShip(s, kind);
  if (!c.ok) return c;
  spend(s, 'Fahrzeuge', SHIPS[kind].cost);
  const names = SHIP_NAMES[kind], used = new Set(s.ships.map((q) => q.name));
  const name = names.find((n) => !used.has(n)) ?? `${SHIPS[kind].name} ${s.nextId}`;
  s.ships.push({ id: s.nextId++, kind, name, phase: 'idle', harbor: null, t: 0, total: 0, sell: [], buy: [], cargo: {}, proceeds: 0, repeat: false, meetAt: -1 });
  mark(s, 'kauf:' + kind);
  return ok;
}
export function sellShip(s: GameState, id: number): Result {
  const q = s.ships.find((x) => x.id === id);
  if (!q) return no('Nicht vorhanden');
  if (q.phase !== 'idle') return no('Ist noch unterwegs');
  earn(s, 'Fahrzeugverkauf', SHIPS[q.kind].cost * 0.5);
  s.ships = s.ships.filter((x) => x !== q);
  return ok;
}
export const reachable = (s: GameState, kind: Ship['kind'], h: HarborId) => kind === 'zeppelin' || s.sea > HARBORS[h].minSea;
export function travelDays(s: GameState, kind: Ship['kind'], h: HarborId): number {
  return Math.max(2, Math.round(HARBORS[h].days / (SHIPS[kind].speed * (kind === 'frachter' && has(s, 'diesel') ? 1.4 : 1))));
}
export function checkVoyage(s: GameState, id: number, h: HarborId, sell: CargoLine[], buy: CargoLine[]): Result {
  const q = s.ships.find((x) => x.id === id);
  if (!q) return no('Nicht vorhanden');
  if (q.phase !== 'idle') return no('Ist noch unterwegs');
  if (q.kind === 'frachter' && !portsWorking(s)) return no('Kein Hafen am Wasser');
  if (q.kind === 'zeppelin' && !count(s, 'luftschiffhafen')) return no('Kein Luftschiffhafen');
  if (!reachable(s, q.kind, h)) return no(`${HARBORS[h].name} liegt für Frachter auf dem Trockenen`);
  const cap = SHIPS[q.kind].cap, sum = (l: CargoLine[]) => l.reduce((a, c) => a + c.n, 0);
  if (sum(sell) > cap || sum(buy) > cap) return no(`Laderaum fasst nur ${cap}`);
  if (sum(sell) + sum(buy) <= 0) return no('Wähle Waren zum Verkaufen oder Einkaufen');
  return ok;
}
export function sendShip(s: GameState, id: number, h: HarborId, sell: CargoLine[], buy: CargoLine[], repeat: boolean): Result {
  const c = checkVoyage(s, id, h, sell, buy);
  if (!c.ok) return c;
  const q = s.ships.find((x) => x.id === id)!;
  q.sell = sell.filter((l) => l.n > 0).map((l) => ({ ...l }));
  q.buy = buy.filter((l) => l.n > 0).map((l) => ({ ...l }));
  q.repeat = repeat;
  q.harbor = h;
  depart(s, q);
  mark(s, 'fahrt');
  return ok;
}
function depart(s: GameState, q: Ship) {
  q.cargo = {};
  for (const l of q.sell) {
    const n = Math.min(l.n, Math.floor(s.stock[l.good]));
    if (n > 0) { s.stock[l.good] -= n; q.cargo[l.good] = (q.cargo[l.good] ?? 0) + n; }
  }
  q.phase = 'out';
  q.t = 0;
  q.proceeds = 0;
  q.total = travelDays(s, q.kind, q.harbor!);
  rollMeeting(s, q);
}
function rollMeeting(s: GameState, q: Ship) {
  q.meetAt = -1;
  const loaded = cargoValue(q) > 150;
  if (q.kind === 'frachter' && loaded && nextRandom(s) < HARBORS[q.harbor!].risk) q.meetAt = Math.max(1, Math.floor(q.total * (0.3 + nextRandom(s) * 0.5)));
}
export const cargoValue = (q: Ship) => (Object.entries(q.cargo) as [GoodId, number][]).reduce((a, [g, n]) => a + GOODS[g].price * n, 0);

export function moveShips(s: GameState) {
  for (const q of s.ships) {
    if (q.phase === 'idle') {
      if (q.repeat && q.harbor && s.day % 3 === 0) {
        const enough = !q.sell.length || q.sell.some((l) => s.stock[l.good] >= l.n);
        const c = checkVoyage(s, q.id, q.harbor, q.sell, q.buy);
        if (c.ok && enough) depart(s, q);
        else if (!c.ok) { q.repeat = false; news(s, 'warnung', `Dauerauftrag der ${q.name} beendet: ${c.reason}.`); }
      }
      continue;
    }
    q.t++;
    if (q.t === q.meetAt) {
      const chance = Math.min(0.95, 0.45 + (has(s, 'funk') ? 0.3 : 0) + (has(s, 'diesel') ? 0.1 : 0));
      push(s, { type: 'encounter', ship: q.id, toll: Math.round((150 + cargoValue(q) * 0.25) / 10) * 10, chance });
      q.meetAt = -1;
    }
    if (q.t < q.total) continue;
    if (q.phase === 'out') arrive(s, q);
    else comeHome(s, q);
  }
}
function arrive(s: GameState, q: Ship) {
  const h = q.harbor!;
  let sum = 0;
  for (const [g, n] of Object.entries(q.cargo) as [GoodId, number][]) {
    sum += quoteSell(s, h, g, n);
    s.prices[h][g].pressure -= PER_UNIT * n;
  }
  earn(s, 'Handel', sum);
  q.cargo = {};
  let cost = 0;
  for (const l of q.buy) {
    let n = l.n;
    while (n > 0 && quoteBuy(s, h, l.good, n) > Math.max(0, s.treasury)) n--;
    if (n <= 0) continue;
    const c = quoteBuy(s, h, l.good, n);
    spend(s, 'Handelseinkauf', c);
    cost += c;
    s.prices[h][l.good].pressure += PER_UNIT * n;
    q.cargo[l.good] = (q.cargo[l.good] ?? 0) + n;
  }
  q.proceeds = sum - cost;
  q.phase = 'back';
  q.t = 0;
  q.total = travelDays(s, q.kind, h);
  rollMeeting(s, q);
  if (sum > 0) mark(s, 'handel');
}
function comeHome(s: GameState, q: Ship) {
  let rest = 0;
  for (const [g, n] of Object.entries(q.cargo) as [GoodId, number][]) rest += addStock(s, g, n) * GOODS[g].price * 0.5;
  earn(s, 'Handel', rest);
  q.cargo = {};
  q.phase = 'idle';
  q.t = 0;
  if (!q.repeat) news(s, 'gut', `Die ${q.name} ist zurück aus ${HARBORS[q.harbor!].name}: ${q.proceeds >= 0 ? 'Gewinn' : 'Ausgaben'} ${fmt(Math.abs(q.proceeds))} Kronen.`);
}

export type EncounterChoice = 'zahlen' | 'ausweichen' | 'abgeben';
export function answerEncounter(s: GameState, choice: EncounterChoice): Result & { text?: string } {
  const p = s.pending[0];
  if (p?.type !== 'encounter') return no('Keine Begegnung');
  const q = s.ships.find((x) => x.id === p.ship);
  let text = 'Die Schmuggler sind schon weg.';
  if (q) {
    const lose = (f: number) => { for (const g of Object.keys(q.cargo) as GoodId[]) q.cargo[g] = Math.floor(q.cargo[g]! * (1 - f)); };
    if (choice === 'zahlen') {
      if (s.treasury < p.toll) return no('Zu wenig Geld');
      spend(s, 'Wegzoll', p.toll);
      text = `Die Schmuggler zählen ${fmt(p.toll)} Kronen nach und wünschen gute Fahrt.`;
    } else if (choice === 'abgeben') {
      lose(0.35);
      text = 'Ein Drittel der Ladung wechselt das Boot. Der Rest fährt weiter.';
    } else if (nextRandom(s) < p.chance) text = 'Im Nebel abgehängt! Die Ladung ist vollständig.';
    else {
      lose(0.6);
      text = 'Eingeholt. Mehr als die Hälfte der Ladung ist weg.';
    }
  }
  s.pending.shift();
  mark(s, 'schmuggler');
  return { ok: true, text };
}

export function driftPrices(s: GameState) {
  for (const h of HARBOR_IDS)
    for (const g of GOOD_IDS) {
      const p = s.prices[h][g];
      p.drift = Math.max(-0.22, Math.min(0.22, p.drift * 0.985 + (nextRandom(s) - 0.5) * 0.03));
      p.pressure *= 0.982;
    }
}
export function warnHarbors(s: GameState) {
  for (const h of HARBOR_IDS) {
    const d = HARBORS[h];
    if (s.sea <= d.minSea && !s.warned.includes(h + '!')) {
      s.warned.push(h + '!');
      news(s, 'warnung', `${d.name} ist trockengefallen. Nur noch Zeppeline kommen hin.`);
    } else if (s.sea <= d.minSea + 6 && !s.warned.includes(h)) {
      s.warned.push(h);
      news(s, 'warnung', `${d.name} meldet flaches Wasser: Unter ${fmt(d.minSea)} m kommen keine Frachter mehr hin.`);
    }
  }
}
