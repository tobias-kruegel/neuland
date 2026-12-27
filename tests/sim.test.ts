import { describe, expect, it } from 'vitest';
import { auctionStep, buyFromRival, canAuction, canRaise, dealPrice, dismissAuction, leaveAuction, openAuction, prank, raise, requestAuction, survey } from '../src/sim/auction';
import { build, checkSite, demolish, findSpot, finishDrill, placeRaw, repair } from '../src/sim/build';
import { count, dryYears, ownedParcels, soilQuality, storageCap } from '../src/sim/core';
import { BUILDINGS, BUILD_KINDS, DAYS_PER_YEAR, GOODS, GOOD_IDS, HARBORS, HARBOR_IDS, INVENTIONS, INVENTION_IDS, PARTY_IDS } from '../src/sim/data';
import { approval, closeConference, favor, openConference, pact, propose, vote, VOTE_AT, wish } from '../src/sim/diplomacy';
import { moodBreakdown, moodTarget, setResearch } from '../src/sim/economy';
import { closeEnd, closeReport, finishFire, newGame, rankConditions, setPolicy, tick } from '../src/sim/game';
import { deserialize, serialize } from '../src/sim/save';
import { answerEncounter, buyPrice, buyShip, checkVoyage, quoteBuy, quoteSell, sellPrice, sendShip } from '../src/sim/trade';
import type { GameState } from '../src/sim/types';
import { dryFraction, getWorld, MIN_SEA } from '../src/sim/world';
import { playBot } from './bot';

const SEEDS = [1931, 7, 42, 99, 1234];
/** Lässt Tage vergehen und beantwortet Fenster mit der einfachsten Wahl. */
function run(s: GameState, days: number) {
  const end = s.day + days;
  let guard = 0;
  while (s.day < end && !s.over && guard++ < 1e5) {
    const p = s.pending[0];
    if (!p) { tick(s); continue; }
    if (p.type === 'report') closeReport(s, s.taxRate, s.grainPrice);
    else if (p.type === 'conference') { vote(s); closeConference(s); }
    else if (p.type === 'auction') { leaveAuction(s); dismissAuction(s); }
    else if (p.type === 'encounter') answerEncounter(s, 'abgeben');
    else if (p.type === 'fire') finishFire(s, true);
    else closeEnd(s);
  }
}
const rich = (seed = 7) => { const s = newGame(seed); s.treasury = 500000; for (const g of GOOD_IDS) s.stock[g] = 150; return s; };
const spot = (s: GameState, kind: Parameters<typeof findSpot>[1]) => findSpot(s, kind, 62, 74, 50, 'player')!;

describe('001 Inselwelt', () => {
  it('gleicher Startwert, gleiche Welt (FR-002)', () => {
    expect(serialize(newGame(5))).toBe(serialize(newGame(5)));
    expect(serialize(newGame(5))).not.toBe(serialize(newGame(6)));
  });
  it('trockene Fläche wächst bis −60 m um mindestens die Hälfte (SC-002)', () => {
    for (const seed of SEEDS) {
      const w = getWorld(seed);
      const dry = (l: number) => w.tile.reduce((a, h, i) => a + (w.parcelOf[i] >= 0 && h > l ? 1 : 0), 0);
      expect(dry(-60)).toBeGreaterThan(dry(-38) * 1.5);
    }
  });
  it('das Meer sinkt um den Beschluss und nie unter die tiefste Marke (FR-004)', () => {
    const s = newGame(7);
    run(s, DAYS_PER_YEAR);
    expect(s.sea).toBeCloseTo(-42, 5);
    s.sea = MIN_SEA + 1; s.yearDrop = 6;
    run(s, 60);
    expect(s.sea).toBe(MIN_SEA);
  });
  it('kennt das Alter trockenen Bodens (FR-005)', () => {
    const s = newGame(7);
    run(s, DAYS_PER_YEAR * 2);
    expect(dryYears(s, -40)).toBeCloseTo(1.5, 1);
    expect(dryYears(s, -99)).toBe(0);
  });
});

describe('002 Siedlung und Waren', () => {
  it('baut, bucht ab und erstattet die Hälfte des Materials (FR-001, FR-003)', () => {
    const s = newGame(7), p = spot(s, 'haus'), money = s.treasury, wood = s.stock.holz;
    expect(build(s, 'haus', p.x, p.z).ok).toBe(true);
    expect(s.treasury).toBe(money - BUILDINGS.haus.cost);
    expect(s.stock.holz).toBe(wood - 4);
    expect(checkSite(s, 'haus', p.x, p.z)).toEqual({ ok: false, reason: 'Schon bebaut' });
    demolish(s, s.buildings.at(-1)!.id);
    expect(s.stock.holz).toBe(wood - 2);
  });
  it('nennt Gründe und schützt das Rathaus (FR-002)', () => {
    const s = newGame(7);
    expect(checkSite(s, 'haus', 2, 100).ok).toBe(false);
    expect(demolish(s, s.buildings[0].id).ok).toBe(false);
    s.stock.holz = 0;
    const p = spot(s, 'haus');
    expect(build(s, 'haus', p.x, p.z)).toMatchObject({ ok: false, reason: expect.stringContaining('Holz') });
  });
  it('jede Kette endet in einer Ware, und jede Ware hat eine Quelle (FR-004, FR-005)', () => {
    const made = new Set(BUILD_KINDS.flatMap((k) => Object.keys(BUILDINGS[k].out ?? {})));
    for (const g of GOOD_IDS) expect(made.has(g)).toBe(true);
  });
  it('die Radiokette liefert', () => {
    const s = rich();
    s.buildings.filter((b) => b.kind === 'haus').forEach((b) => { b.tier = 3; b.pop = 200; });
    for (const k of ['glashuette', 'radiowerk'] as const) { const p = spot(s, k); expect(build(s, k, p.x, p.z).ok).toBe(true); }
    const before = s.stock.radio;
    run(s, 20);
    expect(s.done['ware:radio']).toBeGreaterThan(0);
    expect(before).toBeLessThanOrEqual(150);
  });
  it('Betrieb ohne Rohstoff steht still und nennt ihn (FR-010)', () => {
    const s = rich(), p = spot(s, 'raffinerie');
    build(s, 'raffinerie', p.x, p.z);
    s.stock.oel = 0;
    tick(s);
    expect(s.buildings.at(-1)!.block).toBe('Es fehlt Rohöl');
  });
  it('Meeresboden wird in vier Jahren fruchtbar (FR-008)', () => {
    const s = newGame(7);
    run(s, DAYS_PER_YEAR);
    const fresh = soilQuality(s, s.sea + 0.1);
    expect(fresh).toBeLessThan(0.35);
    expect(soilQuality(s, -10)).toBe(1);
  });
  it('Fischerei steht still, wenn das Wasser fort ist (FR-007)', () => {
    const s = newGame(7), f = s.buildings.find((b) => b.kind === 'fischerei')!;
    expect(f.wet).toBe(true);
    s.sea = -85; s.yearDrop = 0;
    run(s, 5);
    expect(f.block).toBe('Trockengefallen');
  });
  it('Vorräte bleiben in ihren Grenzen (SC-003)', () => {
    playBot(42, 6, (s) => { for (const g of GOOD_IDS) { expect(s.stock[g]).toBeGreaterThanOrEqual(-1e-9); } });
    const s = newGame(7);
    run(s, 200);
    for (const g of GOOD_IDS) expect(s.stock[g]).toBeLessThanOrEqual(storageCap(s) + 1e-9);
  });
});

describe('003 Amt und Jahresbericht', () => {
  it('Posten ergeben genau die Änderung der Kasse (SC-001)', () => {
    let last = 26000, n = 0;
    playBot(7, 8, (s) => {
      if (s.reports.length <= n) return;
      const r = s.reports[n++];
      const sum = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);
      expect(r.treasury - last).toBeCloseTo(sum(r.income) - sum(r.expense), 3);
      last = r.treasury;
    });
    expect(n).toBeGreaterThan(5);
  });
  it('Steuern und Kornpreis senken die Stimmung (FR-005)', () => {
    const s = newGame(7), m = (t: number, g: number) => moodTarget(moodBreakdown(s, t, g));
    expect(m(0.2, 1)).toBeLessThan(m(0.1, 1));
    expect(m(0.1, 1.5)).toBeLessThan(m(0.1, 1));
    expect(setPolicy(s, 0.31, 1).ok).toBe(false);
  });
  it('höchstens ein Rang je Jahr, Präsident nur mit Meeresfrieden (FR-011)', () => {
    const s = newGame(7);
    s.rank = 5;
    expect(rankConditions(s).some((c) => c.text === 'Meeresfrieden' && !c.met)).toBe(true);
  });
  it('Untätigkeit verliert nicht in zwei Jahren und gewinnt nie (SC-003)', () => {
    for (const seed of SEEDS) {
      const s = newGame(seed);
      run(s, DAYS_PER_YEAR * 2 + 1);
      expect(s.over).toBe(false);
      run(s, DAYS_PER_YEAR * 20);
      expect(s.won).toBe(false);
    }
  });
  it('dauerhafte Schulden beenden das Spiel', () => {
    const s = newGame(7);
    s.treasury = -60000;
    run(s, DAYS_PER_YEAR * 2 + 1);
    expect(s.over).toBe(true);
  });
  it('das Spiel ist bei planvollem Spiel in höchstens 25 Jahren gewinnbar (SC-002)', () => {
    const wins = SEEDS.filter((seed) => playBot(seed, 25).won).length;
    expect(wins).toBeGreaterThanOrEqual(4);
  }, 60000);
});

describe('004 Handel', () => {
  it('Einkauf ist immer teurer als Verkauf, Hin und Her lohnt nie (FR-003, SC-002)', () => {
    const s = newGame(7);
    for (const r of ['brandt', 'morosin', 'castell'] as const) s.rivals[r].tradePact = true;
    for (const h of HARBOR_IDS) for (const g of GOOD_IDS) {
      expect(buyPrice(s, h, g)).toBeGreaterThan(sellPrice(s, h, g));
      const n = 60, cost = quoteBuy(s, h, g, n);
      s.prices[h][g].pressure += 0.0045 * n;
      expect(quoteSell(s, h, g, n)).toBeLessThan(cost);
      s.prices[h][g].pressure = 0;
    }
  });
  it('jede Ware ist irgendwo teuer und irgendwo billig (SC-003)', () => {
    for (const g of GOOD_IDS) {
      const m = HARBOR_IDS.map((h) => HARBORS[h].mult[g] ?? 1);
      expect(Math.max(...m)).toBeGreaterThan(1);
      expect(Math.min(...m)).toBeLessThan(1);
    }
  });
  it('eine Fahrt verkauft, kauft ein und kehrt heim', () => {
    const s = rich(), f = s.buildings.find((b) => b.kind === 'fischerei')!;
    placeRaw(s, 'hafen', f.x, f.z, 'player');
    expect(buyShip(s, 'frachter').ok).toBe(true);
    const q = s.ships[0], money = s.treasury, wood = s.stock.holz;
    expect(checkVoyage(s, q.id, 'lindhaven', [{ good: 'salz', n: 61 }], []).ok).toBe(false);
    expect(sendShip(s, q.id, 'lindhaven', [{ good: 'salz', n: 40 }], [{ good: 'holz', n: 20 }], false).ok).toBe(true);
    run(s, 14);
    expect(q.phase).toBe('idle');
    expect(s.ledger.income['Handel']).toBeGreaterThan(300);
    expect(s.stock.holz + 1).toBeGreaterThan(Math.min(wood, 150));
    expect(s.treasury).not.toBe(money);
  });
  it('trockene Handelsorte sind nur noch aus der Luft erreichbar (FR-008)', () => {
    const s = rich(), f = s.buildings.find((b) => b.kind === 'fischerei')!;
    placeRaw(s, 'hafen', f.x, f.z, 'player');
    buyShip(s, 'frachter');
    s.sea = -55;
    expect(checkVoyage(s, s.ships[0].id, 'salin', [{ good: 'brot', n: 5 }], []).ok).toBe(false);
  });
});

describe('005 Parzellen und Bohrungen', () => {
  const free = (s: GameState) => s.parcels.findIndex((_, i) => canAuction(s, i).ok);
  it('Auktion: erhöhen gewinnt, Preis wird abgebucht', () => {
    const s = rich(), p = free(s);
    expect(requestAuction(s, p).ok).toBe(true);
    const a = s.auction!;
    let steps = 0;
    while (!a.done && steps++ < 200) { if (canRaise(s).ok) raise(s); auctionStep(s); }
    expect(steps).toBeLessThan(75); // unter 90 Sekunden bei 1,2 s je Schlag
    expect(s.parcels[p].owner).toBe('player');
    expect(s.ledger.expense['Parzellen']).toBe(a.price + 200);
    expect(dismissAuction(s).ok).toBe(true);
  });
  it('Rivalen bieten nie über ihre Mittel (FR-007) und bauen sichtbar (FR-009)', () => {
    let built = 0;
    for (const seed of SEEDS) {
      const s = newGame(seed), p = free(s);
      openAuction(s, p);
      leaveAuction(s);
      for (const r of Object.values(s.rivals)) expect(r.money).toBeGreaterThanOrEqual(0);
      const o = s.parcels[p].owner;
      if (o) built += s.buildings.filter((b) => b.owner === o).length;
    }
    expect(built).toBeGreaterThan(0);
  });
  it('„sicher“ stimmt immer, „vermutet“ zu 40 bis 80 % (SC-002)', () => {
    let maybe = 0, hit = 0;
    for (let seed = 1; seed < 40; seed++) for (const p of newGame(seed).parcels) for (const d of ['salz', 'oel', 'kupfer'] as const) {
      if (p.known[d] === 'sicher') expect(p.truth[d]).toBe(true);
      if (p.known[d] === 'vermutet') { maybe++; if (p.truth[d]) hit++; }
    }
    expect(hit / maybe).toBeGreaterThan(0.4);
    expect(hit / maybe).toBeLessThan(0.8);
  });
  it('Öl und Kupfer liegen in jeder Welt in der Nähe (SC-004)', () => {
    for (let seed = 1; seed < 40; seed++) {
      const s = newGame(seed), w = getWorld(seed);
      expect(ownedParcels(s)).toBeGreaterThanOrEqual(4);
      for (const d of ['oel', 'kupfer'] as const) expect(s.parcels.some((p, i) => p.known[d] === 'sicher' && dryFraction(w, i, -48) >= 0.45)).toBe(true);
    }
  });
  it('Bohrung bestimmt die Förderung, trockene Bohrung erstattet (FR-010)', () => {
    const s = rich(), p = free(s), w = getWorld(s.seed);
    s.parcels[p].owner = 'player'; s.rev++;
    s.parcels[p].truth.oel = true; s.parcels[p].known.oel = 'vermutet';
    const at = findSpot(s, 'bohrturm', w.parcels[p].cx, w.parcels[p].cz, 10, 'player')!;
    expect(build(s, 'bohrturm', at.x, at.z).ok).toBe(true);
    const b = s.buildings.at(-1)!;
    finishDrill(s, b.id, 1);
    expect(b.drill).toBe(1.5);
    demolish(s, b.id);
    s.parcels[p].truth.oel = false; s.parcels[p].known.oel = 'vermutet';
    build(s, 'bohrturm', at.x, at.z);
    expect(finishDrill(s, s.buildings.at(-1)!.id, 1).dry).toBe(true);
    expect(count(s, 'bohrturm')).toBe(0);
  });
  it('Brand: Misslingen legt still, Reparatur hilft (FR-011)', () => {
    const s = rich(), b = placeRaw(s, 'raffinerie', spot(s, 'raffinerie').x, spot(s, 'raffinerie').z, 'player');
    s.pending.push({ type: 'fire', building: b.id });
    finishFire(s, false);
    expect(b.damaged).toBe(true);
    expect(repair(s, b.id).ok).toBe(true);
    expect(b.damaged).toBe(false);
  });
  it('Streiche: Ertappt kostet Geld, Ansehen und den Vertrag (FR-013)', () => {
    const s = rich();
    s.rivals.brandt.tradePact = true;
    let caught = false;
    for (let i = 0; i < 40 && !caught; i++) { s.rivals.brandt.rumorUntil = 0; caught = !!prank(s, 'brandt', 'geruecht').caught; }
    expect(caught).toBe(true);
    expect(s.rivals.brandt.tradePact).toBe(false);
    expect(s.scandal).toBeGreaterThan(0);
    s.rivals.brandt.truce = true;
    expect(prank(s, 'brandt', 'gestaenge').ok).toBe(false);
  });
  it('Gutachten schafft Gewissheit (FR-006), Rivalen verkaufen bei gutem Verhältnis (FR-015)', () => {
    const s = rich(), i = s.parcels.findIndex((p) => Object.values(p.known).includes('vermutet'));
    survey(s, i);
    expect(Object.values(s.parcels[i].known)).not.toContain('vermutet');
    const p = free(s);
    s.parcels[p].owner = 'brandt';
    s.rivals.brandt.relation = -1;
    expect(buyFromRival(s, p).ok).toBe(false);
    s.rivals.brandt.relation = 20;
    expect(dealPrice(s, p)).toBeGreaterThan(0);
    expect(buyFromRival(s, p).ok).toBe(true);
    expect(s.parcels[p].owner).toBe('player');
  });
});

describe('006 Erfindungen und Dammkonferenz', () => {
  it('die Stimmenvorschau trifft immer ein (SC-001)', () => {
    for (const seed of SEEDS) for (const drop of [0, 2, 4, 6]) {
      const s = newGame(seed);
      openConference(s);
      propose(s, drop, false);
      const c = s.conference!, before = PARTY_IDS.map((p) => approval(s, c, p) >= VOTE_AT);
      vote(s);
      expect(PARTY_IDS.map((p) => c.result!.votes[p])).toEqual(before);
      expect(s.nextDrop).toBe(c.result!.drop);
      if (!c.result!.accepted) expect(c.result!.drop).toBe([...PARTY_IDS.map((p) => wish(s, p).drop), drop].sort((a, b) => a - b)[2]);
    }
  });
  it('Zugeständnisse heben die Zustimmung um den genannten Wert', () => {
    const s = rich();
    openConference(s);
    const c = s.conference!, a = approval(s, c, 'fischer');
    favor(s, 'fischer', 'geld');
    expect(approval(s, c, 'fischer')).toBeGreaterThanOrEqual(a + 9);
  });
  it('Meeresfrieden hält das Meer an (FR-011) und beendet die Konferenzen', () => {
    const s = rich();
    s.sea = -56; s.inventions.push('meereskunde');
    for (const p of ['brandt', 'morosin', 'castell'] as const) s.rivals[p].relation = 60;
    openConference(s);
    expect(propose(s, 0, true).ok).toBe(true);
    vote(s);
    expect(s.peace).toBe(true);
    closeConference(s);
    run(s, DAYS_PER_YEAR);
    expect(s.sea).toBe(-56);
    expect(s.conference).toBeNull();
  });
  it('Voraussetzungen der Erfindungen sind erfüllbar (FR-007)', () => {
    expect(INVENTION_IDS).toHaveLength(12);
    for (const i of INVENTION_IDS) for (const n of INVENTIONS[i].needs) expect(INVENTIONS[n].level).toBeLessThan(INVENTIONS[i].level);
    const s = rich();
    expect(setResearch(s, 'entsalzung').ok).toBe(false);
    const p = spot(s, 'akademie');
    build(s, 'akademie', p.x, p.z);
    expect(setResearch(s, 'luftschiff').ok).toBe(false);
    expect(setResearch(s, 'entsalzung').ok).toBe(true);
  });
  it('Verträge brauchen Vertrauen (FR-010)', () => {
    const s = rich();
    s.rivals.morosin.relation = 5;
    expect(pact(s, 'morosin', 'handel').ok).toBe(false);
    s.rivals.morosin.relation = 30;
    expect(pact(s, 'morosin', 'handel').ok).toBe(true);
  });
});

describe('007 Spielstand', () => {
  it('Speichern und Laden ist verlustfrei und spielt gleich weiter (SC-001)', () => {
    const a = newGame(42);
    run(a, 130);
    const r = deserialize(serialize(a));
    if (!r.ok) throw new Error(r.reason);
    expect(serialize(r.state)).toBe(serialize(a));
    run(a, 150); run(r.state, 150);
    expect(serialize(r.state)).toBe(serialize(a));
  });
  it('lehnt Beschädigtes ab (FR-008)', () => {
    for (const t of ['', '{', 'null', '{"version":99}', '{"version":1}']) expect(deserialize(t).ok).toBe(false);
  });
  it('kein „Krieg“ in Spieltexten (FR-001)', () => {
    const text = JSON.stringify([GOODS, BUILDINGS, HARBORS, INVENTIONS]);
    expect(text.toLowerCase()).not.toContain('krieg');
  });
});
