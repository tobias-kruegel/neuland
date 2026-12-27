import { DAYS_PER_YEAR, DROPS, GOODS, PARTIES, PARTY_IDS, PEACE_SEA, type PartyId, type RivalId } from './data';
import { fmt, has, mark, news, no, ok, push, spend } from './core';
import type { Conference, GameState, Result } from './types';
import { MIN_SEA } from './world';

const zero = () => ({ brandt: 0, morosin: 0, castell: 0, fischer: 0 });
export const relation = (s: GameState, p: PartyId) => (p === 'fischer' ? s.fisherRelation : s.rivals[p].relation);
export function addRelation(s: GameState, p: PartyId, d: number) {
  const v = Math.max(-100, Math.min(100, relation(s, p) + d));
  if (p === 'fischer') s.fisherRelation = v;
  else s.rivals[p].relation = v;
}

/** Wunsch und Begründung einer Partei beim heutigen Meeresspiegel. */
export function wish(s: GameState, p: PartyId): { drop: number; why: string } {
  const d = s.sea;
  if (p === 'brandt') return d > -72 ? { drop: 6, why: 'Unter dem Schelf liegt Öl. Je schneller, desto besser.' } : { drop: 4, why: 'Die besten Felder sind frei, der Rest hat Zeit.' };
  if (p === 'castell') return d > -62 ? { drop: 4, why: 'Der Damm trägt vier Meter im Jahr ohne Mühe.' } : { drop: 2, why: 'Der Druck auf die Mauer wächst. Bitte langsamer.' };
  if (p === 'morosin') return d > -52 ? { drop: 2, why: 'Meine Schiffe brauchen Wasser unter dem Kiel.' } : { drop: 0, why: 'Zwei meiner Häfen liegen schon im Schlick.' };
  return { drop: 0, why: d > -60 ? 'Jeder Meter weniger ist ein Fischgrund weniger.' : 'Bald fischen wir in Pfützen.' };
}
/** Was vom laufenden Jahresbeschluss noch aussteht. */
export const dropLeft = (s: GameState) => s.yearDrop * (1 - (s.day % DAYS_PER_YEAR) / DAYS_PER_YEAR);
export const allowedDrops = (s: GameState) => DROPS.filter((d) => d === 0 || s.sea - dropLeft(s) - d >= MIN_SEA - 0.01);

export const VOTE_AT = 20;
/** Zustimmung einer Partei; ab 20 stimmt sie zu. */
export function approval(s: GameState, c: Conference, p: PartyId): number {
  const rel = relation(s, p), favor = c.favors[p] + (has(s, 'meereskunde') ? 8 : 0);
  if (c.peace) {
    const eager = { brandt: -28, castell: -8, morosin: 14, fischer: 24 }[p];
    return Math.round(10 + eager + rel * 0.45 + favor + Math.max(0, PEACE_SEA - s.sea) * 0.7);
  }
  return Math.round(44 - Math.abs(wish(s, p).drop - c.proposal) * 12 + rel * 0.35 + favor);
}
export const canPeace = (s: GameState): Result =>
  s.peace ? no('Schon geschlossen')
  : !has(s, 'meereskunde') ? no('Braucht die Erfindung Meereskunde')
  : s.sea > PEACE_SEA ? no(`Erst ab ${fmt(PEACE_SEA)} m Meeresspiegel`)
  : ok;

export function openConference(s: GameState) {
  s.conference = { proposal: allowedDrops(s).includes(4) ? 4 : 0, peace: false, favors: zero(), gifts: zero(), delivered: { brandt: false, morosin: false, castell: false, fischer: false }, result: null };
  push(s, { type: 'conference' });
}
export function propose(s: GameState, drop: number, peace: boolean): Result {
  const c = s.conference;
  if (!c || c.result) return no('Es tagt keine Konferenz');
  if (peace) { const r = canPeace(s); if (!r.ok) return r; }
  else if (!allowedDrops(s).includes(drop)) return no('So tief darf das Meer nicht sinken');
  c.proposal = drop;
  c.peace = peace;
  return ok;
}
export const FAVOR_COST = 800, FAVOR_GAIN = 9, GOODS_NEED = 20, GOODS_GAIN = 16, FAVOR_MAX = 3;
export function favor(s: GameState, p: PartyId, kind: 'geld' | 'ware'): Result {
  const c = s.conference;
  if (!c || c.result) return no('Es tagt keine Konferenz');
  if (kind === 'geld') {
    if (c.gifts[p] >= FAVOR_MAX) return no('Mehr nimmt diese Partei nicht an');
    if (s.treasury < FAVOR_COST) return no('Zu wenig Geld');
    spend(s, 'Diplomatie', FAVOR_COST);
    c.gifts[p]++;
    c.favors[p] += FAVOR_GAIN;
  } else {
    const g = PARTIES[p].wants;
    if (c.delivered[p]) return no('Schon geliefert');
    if (s.stock[g] < GOODS_NEED) return no(`Es fehlt ${GOODS[g].name} (${Math.floor(s.stock[g])} von ${GOODS_NEED})`);
    s.stock[g] -= GOODS_NEED;
    c.delivered[p] = true;
    c.favors[p] += GOODS_GAIN;
  }
  addRelation(s, p, kind === 'geld' ? 2 : 4);
  return ok;
}
export function vote(s: GameState): Result {
  const c = s.conference;
  if (!c || c.result) return no('Es tagt keine Konferenz');
  const votes: Record<string, boolean> = { player: true };
  for (const p of PARTY_IDS) votes[p] = approval(s, c, p) >= VOTE_AT;
  const yes = Object.values(votes).filter(Boolean).length;
  const accepted = yes >= (c.peace ? 4 : 3);
  let drop: number;
  if (accepted) drop = c.peace ? 0 : c.proposal;
  else {
    const all = [...PARTY_IDS.map((p) => wish(s, p).drop), c.peace ? 0 : c.proposal].sort((a, b) => a - b);
    const max = Math.max(...allowedDrops(s));
    drop = Math.min(max, all[2]);
  }
  c.result = { accepted, peace: accepted && c.peace, drop, votes };
  s.nextDrop = drop;
  if (c.result.peace) {
    s.peace = true;
    s.yearDrop = 0;
    news(s, 'gut', `Der Meeresfrieden ist geschlossen. Das Meer bleibt bei ${fmt(s.sea)} m.`);
    mark(s, 'frieden');
  } else news(s, 'info', `Die Dammkonferenz beschließt: Im nächsten Jahr sinkt das Meer um ${drop} m.`);
  for (const p of PARTY_IDS) {
    const off = Math.abs(wish(s, p).drop - (c.peace ? 0 : c.proposal));
    addRelation(s, p, off === 0 ? 5 : off >= 4 ? -4 : 0);
  }
  addRelation(s, 'fischer', -drop);
  mark(s, 'konferenz');
  return ok;
}
export function closeConference(s: GameState): Result {
  if (!s.conference?.result) return no('Es ist noch nicht abgestimmt');
  s.conference = null;
  s.pending = s.pending.filter((p) => p.type !== 'conference');
  return ok;
}

export const GIFT_COST = 1000, GIFT_GAIN = 8, GIFT_MAX = 3;
export function gift(s: GameState, p: PartyId): Result {
  if (s.giftsThisYear[p] >= GIFT_MAX) return no('Dieses Jahr sind es genug Geschenke');
  if (s.treasury < GIFT_COST) return no('Zu wenig Geld');
  spend(s, 'Diplomatie', GIFT_COST);
  s.giftsThisYear[p]++;
  addRelation(s, p, GIFT_GAIN);
  return ok;
}
export const PACTS = {
  handel: { name: 'Handelsvertrag', need: 25, cost: 1500, text: 'Verkäufe in allen Häfen bringen 5 % mehr.' },
  ruhe: { name: 'Nichteinmischung', need: 10, cost: 1000, text: 'Beide Seiten verzichten auf Streiche.' },
} as const;
export function pact(s: GameState, r: RivalId, kind: keyof typeof PACTS): Result {
  const q = s.rivals[r], d = PACTS[kind];
  if (kind === 'handel' ? q.tradePact : q.truce) return no('Schon geschlossen');
  if (q.relation < d.need) return no(`Braucht ein Verhältnis von ${d.need}, jetzt ${Math.round(q.relation)}`);
  if (s.treasury < d.cost) return no('Zu wenig Geld');
  spend(s, 'Diplomatie', d.cost);
  if (kind === 'handel') q.tradePact = true;
  else q.truce = true;
  mark(s, 'vertrag');
  news(s, 'gut', `${d.name} mit ${PARTIES[r].name} geschlossen.`);
  return ok;
}
