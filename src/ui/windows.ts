/** Große Fenster: Handel, Amt, Erfindungen, Diplomatie, Meldungen, Menü. */
import { GAME_NAME } from '../config/identity';
import { GOODS, GOOD_IDS, HARBORS, HARBOR_IDS, INVENTIONS, INVENTION_IDS, KNOWLEDGE_CAP, PARTIES, PARTY_IDS, PRANKS, RANKS, RIVAL_IDS, SHIPS, START_YEAR, DAYS_PER_YEAR, SEASONS, DAYS_PER_SEASON, type GoodId, type HarborId, type PrankId, type RivalId } from '../sim/data';
import { fmt, has, ownedParcels } from '../sim/core';
import { prank } from '../sim/auction';
import { GIFT_COST, gift, pact, PACTS, relation, wish } from '../sim/diplomacy';
import { adminPerYear, canResearch, knowledgePerDay, moodBreakdown, moodTarget, setResearch, taxPerYear, upkeepPerYear } from '../sim/economy';
import { rankConditions, setPolicy } from '../sim/game';
import { buyPrice, buyShip, canBuyShip, cargoValue, checkVoyage, quoteBuy, quoteSell, reachable, sellPrice, sellShip, sendShip, tradeBonus, travelDays } from '../sim/trade';
import type { CargoLine, GameState, Ship } from '../sim/types';
import licences from '../../THIRD_PARTY.md?raw';
import type { App } from './app';
import { bar, btn, h, icon } from './dom';
import { good, kr } from './hud';
import { GOOD_ICON, ICON } from './icons';
import { info, SLOTS, slotName, type Slot } from './storage';

export type Win = 'handel' | 'amt' | 'erfindung' | 'diplomatie' | 'meldung' | 'menue' | 'hilfe' | 'lizenzen';
export const frame = (a: App, title: string, body: Parameters<typeof h>[2][], sub = 'Die Zeit ruht, solange dieses Fenster offen ist.') => [
  h('header', null, h('div', null, h('h2', { tabindex: -1 }, title), h('small', null, sub)), btn(icon(ICON.zu), () => a.open(null), { name: 'Schließen', cls: 'x' })),
  h('div', { class: 'body' }, body),
];
export function windowContent(a: App, w: Win) {
  if (w === 'handel') return frame(a, 'Handel', trade(a));
  if (w === 'amt') return frame(a, 'Amt', office(a));
  if (w === 'erfindung') return frame(a, 'Erfindungen', inventions(a));
  if (w === 'diplomatie') return frame(a, 'Diplomatie', diplomacy(a));
  if (w === 'meldung') return frame(a, 'Meldungen', messages(a));
  if (w === 'hilfe') return frame(a, 'So spielst du', help());
  if (w === 'lizenzen') return frame(a, 'Lizenzen', [h('pre', { class: 'lic' }, licences)], 'Verwendete freie Software und Schriften');
  return frame(a, 'Menü', menu(a), GAME_NAME);
}

// ---------- Handel ----------
export interface Order { ship: number | null; harbor: HarborId | null; sell: Partial<Record<GoodId, number>>; buy: Partial<Record<GoodId, number>>; repeat: boolean }
export const emptyOrder = (): Order => ({ ship: null, harbor: null, sell: {}, buy: {}, repeat: false });
const lines = (r: Partial<Record<GoodId, number>>): CargoLine[] => (Object.entries(r) as [GoodId, number][]).filter(([, n]) => n > 0).map(([g, n]) => ({ good: g, n }));
const total = (r: Partial<Record<GoodId, number>>) => Object.values(r).reduce((x, y) => x + y, 0);
function shipState(s: GameState, q: Ship) {
  if (q.phase === 'idle') return q.repeat ? 'wartet auf Ladung (Dauerauftrag)' : 'liegt bereit';
  return `${q.phase === 'out' ? 'unterwegs nach' : 'auf dem Heimweg aus'} ${HARBORS[q.harbor!].name}, noch ${q.total - q.t} Tage`;
}
function trade(a: App) {
  const s = a.s, o = a.order;
  if (!s.ships.some((q) => q.id === o.ship)) o.ship = (s.ships.find((q) => q.phase === 'idle') ?? s.ships[0])?.id ?? null;
  const q = s.ships.find((x) => x.id === o.ship);
  const buyB = (k: Ship['kind']) => { const c = canBuyShip(s, k), d = SHIPS[k]; return btn([h('b', null, `${d.name} kaufen`), h('small', null, `${kr(d.cost)}, lädt ${d.cap}, ${k === 'zeppelin' ? 'schnell, meidet Schmuggler' : 'kostet ' + kr(d.upkeep) + ' im Jahr'}`), !c.ok && h('small', { class: 'why' }, c.reason)], () => { a.act(buyShip(s, k), 'geld'); o.ship = s.ships[s.ships.length - 1]?.id ?? null; a.paint(); }, { why: c.ok ? null : c.reason, cls: 'pick', key: 'kauf' + k }); };
  return [h('div', { class: 'cols trade' },
    h('div', { class: 'col' }, h('h3', null, 'Flotte'),
      s.ships.map((x) => btn([h('b', null, x.name), h('small', null, `${SHIPS[x.kind].name}, ${shipState(s, x)}`)], () => { o.ship = x.id; o.sell = {}; o.buy = {}; o.repeat = x.repeat; a.paint(); }, { cls: 'pick', pressed: x.id === o.ship, key: 's' + x.id })),
      buyB('frachter'), buyB('zeppelin')),
    h('div', { class: 'col wide' }, q ? order(a, q) : h('p', { class: 'info' }, 'Du brauchst zuerst ein Schiff. Frachter liegen im Hafen, Zeppeline im Luftschiffhafen.')))];
}
function order(a: App, q: Ship) {
  const s = a.s, o = a.order, cap = SHIPS[q.kind].cap;
  if (q.phase !== 'idle' || q.repeat) return [h('h3', null, q.name), h('p', null, `Die ${q.name} ist ${shipState(s, q)}.`), cargoValue(q) > 0 && h('p', null, 'An Bord: ', (Object.entries(q.cargo) as [GoodId, number][]).filter(([, n]) => n > 0).map(([g, n]) => good(g, n))), q.repeat && btn('Dauerauftrag beenden', () => { q.repeat = false; o.repeat = false; a.paint(); }, { cls: 'main' })];
  const harbors = h('div', { class: 'harbors' }, HARBOR_IDS.map((id) => {
    const d = HARBORS[id], ok = reachable(s, q.kind, id), t = travelDays(s, q.kind, id);
    return btn([h('b', null, d.name), h('small', null, d.text), h('small', null, ok ? `${t * 2} Tage hin und zurück, Risiko ${q.kind === 'zeppelin' ? 0 : Math.round(d.risk * 100)} %` : 'Trockengefallen, nur per Zeppelin')], () => { o.harbor = id; a.paint(); }, { cls: 'pick', pressed: o.harbor === id, why: ok ? null : `${d.name} liegt für Frachter auf dem Trockenen`, key: 'h' + id });
  }));
  const id = o.harbor;
  if (!id) return [h('h3', null, `Wohin fährt die ${q.name}?`), harbors];
  const set = (r: Order['sell'], g: GoodId, n: number, max: number) => { r[g] = Math.max(0, Math.min(max, (r[g] ?? 0) + n)); a.paint(); };
  const step = (side: 'sell' | 'buy', g: GoodId, max: number) => {
    const r = o[side], room = cap - total(r), n = r[g] ?? 0, word = side === 'sell' ? 'verkaufen' : 'einkaufen';
    return h('span', { class: 'step' }, btn('−', () => set(r, g, -5, max), { name: `Weniger ${GOODS[g].name} ${word}`, why: n ? null : 'Schon null', key: side + g + '-' }), h('b', null, n), btn('+', () => set(r, g, Math.min(5, room), max), { name: `Mehr ${GOODS[g].name} ${word}`, why: room <= 0 ? 'Der Laderaum ist voll' : n >= max ? 'Mehr ist nicht im Lager' : null, key: side + g + '+' }), btn('voll', () => set(r, g, room, max), { name: `${GOODS[g].name}: Laderaum füllen, ${word}`, why: room <= 0 ? 'Der Laderaum ist voll' : n >= max ? 'Mehr ist nicht im Lager' : null, key: side + g + 'v' }));
  };
  const sum = lines(o.sell).reduce((x, l) => x + quoteSell(s, id, l.good, l.n), 0), cost = lines(o.buy).reduce((x, l) => x + quoteBuy(s, id, l.good, l.n), 0);
  const c = checkVoyage(s, q.id, id, lines(o.sell), lines(o.buy));
  const tip = (g: GoodId) => { const m = sellPrice(s, id, g) / GOODS[g].price; return m > 1.12 ? 'gut' : m < 0.88 ? 'schlecht' : ''; };
  return [h('h3', null, `Wohin fährt die ${q.name}?`), harbors,
    h('div', { class: 'tablewrap' }, h('table', null, h('thead', null, h('tr', null, h('th', null, 'Ware'), h('th', null, 'Lager'), h('th', null, 'Erlös'), h('th', null, 'Mitnehmen'), h('th', null, 'Preis'), h('th', null, 'Heimbringen'))),
      h('tbody', null, GOOD_IDS.map((g) => h('tr', null, h('td', null, icon(GOOD_ICON[g]), ' ', GOODS[g].name), h('td', null, Math.floor(s.stock[g])), h('td', { class: tip(g) }, fmt(sellPrice(s, id, g) * tradeBonus(s)), tip(g) === 'gut' ? ' ▲' : tip(g) === 'schlecht' ? ' ▼' : ''), h('td', null, step('sell', g, Math.floor(s.stock[g]))), h('td', null, fmt(buyPrice(s, id, g))), h('td', null, step('buy', g, 999))))))),
    h('div', { class: 'sum' }, h('span', null, `Laderaum hin ${total(o.sell)}/${cap}, zurück ${total(o.buy)}/${cap}`), h('span', null, `Erlös etwa ${kr(sum)}, Einkauf ${kr(cost)}`), h('b', null, `${sum - cost >= 0 ? 'Gewinn' : 'Kosten'} ${kr(Math.abs(sum - cost))}`)),
    h('div', { class: 'actions' }, h('label', null, h('input', { type: 'checkbox', checked: o.repeat, onchange: (e: Event) => { o.repeat = (e.target as HTMLInputElement).checked; } }), ' Als Dauerauftrag wiederholen'),
      btn(a.confirm === 'schiff' + q.id ? 'Wirklich verkaufen?' : 'Schiff verkaufen', () => { if (a.ask('schiff' + q.id)) a.act(sellShip(s, q.id), 'geld'); }, { key: 'verk', title: `Bringt ${kr(SHIPS[q.kind].cost / 2)}`, cls: a.confirm === 'schiff' + q.id ? 'danger' : 'quiet' }),
      btn('Leinen los', () => { if (a.act(sendShip(s, q.id, id, lines(o.sell), lines(o.buy), o.repeat), 'erfolg')) { a.order = emptyOrder(); a.paint(); } }, { cls: 'main', why: c.ok ? null : c.reason, key: 'los' }))];
}

// ---------- Amt ----------
export function policy(a: App) {
  const s = a.s, d = a.draft ?? (a.draft = { tax: s.taxRate, grain: s.grainPrice });
  const parts = moodBreakdown(s, d.tax, d.grain), goal = moodTarget(parts), now = moodTarget(moodBreakdown(s));
  const slider = (label: string, v: number, min: number, max: number, step: number, on: (n: number) => void, key: string) => h('label', { class: 'slider' }, h('span', null, label), h('input', { type: 'range', min, max, step, value: Math.round(v * 100), 'data-key': key, oninput: (e: Event) => { on(+(e.target as HTMLInputElement).value / 100); a.paint(); } }), h('b', null, `${Math.round(v * 100)} %`));
  return { d, view: h('div', { class: 'policy' }, slider('Steuersatz', d.tax, 0, 30, 1, (n) => (d.tax = n), 'steuer'), slider('Kornpreis', d.grain, 50, 200, 5, (n) => (d.grain = n), 'korn'),
    h('p', null, `Steuern im Jahr: ${kr(taxPerYear(s, d.tax))}. Volkslaune strebt auf ${Math.round(goal)} zu (${goal - now >= 0 ? '+' : '−'}${Math.abs(Math.round(goal - now))} gegenüber heute).`)) };
}
export function ranks(a: App) {
  const s = a.s, next = RANKS[s.rank + 1];
  return h('div', null, h('p', null, 'Dein Amt: ', h('b', null, RANKS[s.rank].name)), next ? [h('h3', null, `Nächstes Amt: ${next.name}`), h('ul', { class: 'conds' }, rankConditions(s).map((c) => h('li', { class: c.met ? 'met' : '' }, h('span', null, c.met ? '✓' : '○'), h('span', null, c.text), h('b', null, c.text === 'Meeresfrieden' ? c.have : `${c.have} von ${c.want}`)))), h('p', { class: 'info' }, `Befördert wird zum Jahreswechsel. Prämie: ${kr(next.bonus)}.`)] : h('p', null, 'Höher geht es nicht.'));
}
function office(a: App) {
  const s = a.s, p = policy(a), changed = p.d.tax !== s.taxRate || p.d.grain !== s.grainPrice;
  return [h('div', { class: 'cols' }, h('div', { class: 'col' }, h('h3', null, 'Laufbahn'), ranks(a)),
    h('div', { class: 'col' }, h('h3', null, 'Steuern und Kornpreis'), p.view, btn('Festlegen', () => { if (a.act(setPolicy(s, p.d.tax, p.d.grain))) a.toast('Beschlossen.'); }, { cls: 'main', why: changed ? null : 'Nichts geändert', key: 'fest' }),
      h('h3', null, 'Laufende Kosten im Jahr'), h('div', { class: 'row' }, h('span', null, 'Unterhalt'), h('span', null, kr(upkeepPerYear(s)))), h('div', { class: 'row' }, h('span', null, 'Verwaltung'), h('span', null, kr(adminPerYear(s))))),
    h('div', { class: 'col' }, h('h3', null, 'Woher kommt die Volkslaune?'), s.moodParts.map((q) => h('div', { class: 'row' }, h('span', null, q.name), h('b', { class: q.value < -0.5 ? 'neg' : '' }, `${q.value > 0 ? '+' : q.value < 0 ? '−' : ''}${Math.abs(Math.round(q.value))}`)))))];
}

// ---------- Erfindungen ----------
function inventions(a: App) {
  const s = a.s;
  return [h('p', null, `Wissen am Tag: ${knowledgePerDay(s).toFixed(1).replace('.', ',')}. Angespart: ${Math.floor(s.knowledge)} von ${KNOWLEDGE_CAP}. `, knowledgePerDay(s) === 0 && 'Eine Akademie erzeugt Wissen, du findest sie im Baumenü unter Wohnen.'),
    h('div', { class: 'cols' }, [1, 2, 3].map((l) => h('div', { class: 'col' }, h('h3', null, `Stufe ${l}`), INVENTION_IDS.filter((i) => INVENTIONS[i].level === l).map((i) => {
      const d = INVENTIONS[i], c = canResearch(s, i), done = has(s, i), on = s.research === i, p = s.progress[i] ?? 0;
      return btn([h('b', null, d.name), h('small', null, d.text), done ? h('small', { class: 'met' }, '✓ Erfunden') : [bar(p / d.cost), h('small', null, `${on ? 'In Arbeit: ' : ''}${Math.floor(p)} von ${d.cost} Wissen`)], !done && !c.ok && h('small', { class: 'why' }, c.reason)], () => a.act(setResearch(s, i)), { cls: 'pick' + (done ? ' done' : ''), pressed: on, why: c.ok ? null : c.reason, key: i });
    }))))];
}

// ---------- Diplomatie ----------
export const relWord = (n: number) => (n < -40 ? 'feindselig' : n < -10 ? 'kühl' : n < 15 ? 'neutral' : n < 45 ? 'freundlich' : 'herzlich');
function diplomacy(a: App) {
  const s = a.s;
  return [h('div', { class: 'cols four' }, PARTY_IDS.map((p) => {
    const d = PARTIES[p], r = relation(s, p), rival = (RIVAL_IDS as string[]).includes(p) ? (p as RivalId) : null, w = wish(s, p), q = rival && s.rivals[rival];
    return h('div', { class: 'col party', style: `--c:${d.color}` }, h('h3', null, d.name), h('small', null, d.text),
      h('div', { class: 'need' }, h('span', null, relWord(r)), bar((r + 100) / 200, '', 0.5), h('span', null, `${r > 0 ? '+' : r < 0 ? '−' : ''}${Math.abs(Math.round(r))}`)),
      rival && h('div', { class: 'row' }, h('span', null, 'Parzellen'), h('span', null, s.parcels.filter((x) => x.owner === p).length)),
      h('p', { class: 'quote' }, `Wünscht ${w.drop ? w.drop + ' m' : 'keine'} Senkung. „${w.why}“`),
      btn(`Geschenk (${kr(GIFT_COST)})`, () => a.act(gift(s, p), 'geld'), { why: s.giftsThisYear[p] >= 3 ? 'Dieses Jahr sind es genug Geschenke' : s.treasury < GIFT_COST ? 'Zu wenig Geld' : null, key: 'g' + p }),
      rival && q && (Object.keys(PACTS) as (keyof typeof PACTS)[]).map((k) => { const t = PACTS[k], done = k === 'handel' ? q.tradePact : q.truce; return btn([h('b', null, done ? `✓ ${t.name}` : `${t.name} (${kr(t.cost)})`), h('small', null, t.text), !done && r < t.need && h('small', { class: 'why' }, `Braucht Verhältnis ${t.need}`)], () => a.act(pact(s, rival, k), 'erfolg'), { cls: 'pick', why: done ? 'Schon geschlossen' : r < t.need ? `Braucht ein Verhältnis von ${t.need}, jetzt ${Math.round(r)}` : s.treasury < t.cost ? 'Zu wenig Geld' : null, key: k + p }); }),
      rival && q && h('details', { 'data-key': 'd' + p }, h('summary', null, 'Heimliches'), (Object.keys(PRANKS) as PrankId[]).map((k) => { const t = PRANKS[k]; return btn([h('b', null, `${t.name} (${kr(t.cost)})`), h('small', null, `${t.text} Risiko, ertappt zu werden: ${Math.round(t.risk * 100)} %`)], () => { const z = prank(s, rival, k); if (a.act(z)) a.toast(z.caught ? 'Ertappt! Das wird teuer.' : 'Niemand hat etwas gemerkt.', z.caught ? 'warnung' : 'gut'); }, { cls: 'pick', why: q.truce ? 'Der Vertrag Nichteinmischung verbietet das' : s.treasury < t.cost ? 'Zu wenig Geld' : null, key: k + p }); })));
  }))];
}

// ---------- Meldungen, Hilfe, Menü ----------
export const dateOf = (d: number) => `${SEASONS[Math.floor((d % DAYS_PER_YEAR) / DAYS_PER_SEASON)]} ${START_YEAR + Math.floor(d / DAYS_PER_YEAR)}`;
function messages(a: App) {
  return [h('ul', { class: 'news' }, [...a.s.news].reverse().map((n) => h('li', { class: n.kind }, h('small', null, dateOf(n.day)), h('span', null, n.text), n.x !== undefined && btn('Zeigen', () => { a.open(null); a.jump(n.x!, n.z!); }))))];
}
function help() {
  const k = (a: string, b: string) => h('div', { class: 'row' }, h('b', null, a), h('span', null, b));
  return [h('div', { class: 'cols' }, h('div', { class: 'col wide' },
    h('p', null, 'Ein gewaltiger Damm senkt das Meer. Jedes Jahr taucht neues Land auf, und auf der Dammkonferenz im Herbst entscheidet ihr, wie viel. Du baust eine Siedlung auf und willst ins Präsidentenamt.'),
    h('p', null, 'Häuser füllen sich, wenn die Waren da sind. Kommen neue Waren dazu, steigen sie auf und zahlen mehr Steuern. Betriebe holen und bringen alles über ein gemeinsames Lager.'),
    h('p', null, 'Neues Land ersteigerst du in der Parzellenansicht gegen drei Rivalen. Frischer Meeresboden ist salzig und braucht etwa vier Jahre, bis Felder darauf voll tragen.'),
    h('p', null, 'Vorsicht: Sinkt das Meer, fallen Fischereien und Häfen trocken. Lange Stege oder neue Standorte helfen.'),
    h('p', null, 'Sieg: Präsidentenamt samt Meeresfrieden. Niederlage: zwei Jahre in Folge hohe Schulden oder tiefer Unmut.')),
    h('div', { class: 'col' }, h('h3', null, 'Steuerung'), k('Ziehen', 'Karte bewegen'), k('Rechts ziehen', 'Drehen und neigen'), k('Mausrad', 'Näher und weiter'), k('Zwei Finger', 'Zoomen und drehen'), k('Pfeile, WASD', 'Karte bewegen'), k('Q und E', 'Drehen'), k('+ und −', 'Zoomen'), k('Leertaste', 'Pause'), k('1, 2, 3', 'Tempo'), k('P', 'Parzellen'), k('Eingabe', 'Am Bauplatz bauen'), k('Esc', 'Abbrechen, schließen')))];
}
export function slots(a: App, saving: boolean) {
  return h('div', { class: 'slots' }, SLOTS.map((n: Slot) => { const t = info(n); return h('div', { class: 'row' }, h('span', null, h('b', null, slotName(n)), h('small', null, t ?? 'leer')), h('span', null,
    saving && n !== 'auto' && btn(a.confirm === 'sp' + n ? 'Überschreiben?' : 'Speichern', () => { if (!t || a.ask('sp' + n)) a.saveTo(n); }, { key: 'sp' + n, name: `Auf ${slotName(n)} speichern` }),
    btn('Laden', () => a.loadFrom(n), { why: t ? null : 'Dieser Platz ist leer', key: 'ld' + n, name: `${slotName(n)} laden` }))); }));
}
export function settings(a: App) {
  return h('div', null, h('div', { class: 'row' }, h('span', null, 'Grafik'), h('span', { class: 'seg' }, (['niedrig', 'mittel', 'hoch'] as const).map((q) => btn(q, () => a.setQuality(q), { pressed: a.settings.quality === q, key: 'q' + q })))),
    h('div', { class: 'row' }, h('span', null, 'Klänge'), h('span', { class: 'seg' }, btn('an', () => a.setSound(true), { pressed: a.settings.sound }), btn('aus', () => a.setSound(false), { pressed: !a.settings.sound }))),
    h('div', { class: 'row' }, h('span', null, 'Straßenleben'), h('span', { class: 'seg' }, btn('an', () => a.setLife(true), { pressed: a.settings.life, key: 'le1', name: 'Straßenleben an' }), btn('aus', () => a.setLife(false), { pressed: !a.settings.life, key: 'le0', name: 'Straßenleben aus' }))));
}
function menu(a: App) {
  const s = a.s;
  return [h('div', { class: 'cols' }, h('div', { class: 'col' }, h('h3', null, 'Spielstände'), slots(a, true), h('p', { class: 'info' }, 'Zu jeder Jahreszeit speichert das Spiel selbst. Alles bleibt auf diesem Gerät.')),
    h('div', { class: 'col' }, h('h3', null, 'Einstellungen'), settings(a), h('div', { class: 'row' }, h('span', null, 'Ziele anzeigen'), h('span', { class: 'seg' }, btn('an', () => { s.goalsOn = true; a.paint(); }, { pressed: s.goalsOn }), btn('aus', () => { s.goalsOn = false; a.paint(); }, { pressed: !s.goalsOn }))),
      h('div', { class: 'actions stack' }, btn('So spielst du', () => a.open('hilfe')), btn('Lizenzen', () => a.open('lizenzen')), btn('Zum Startbild', () => a.toTitle()))),
    h('div', { class: 'col' }, h('h3', null, 'Diese Partie'), h('div', { class: 'row' }, h('span', null, 'Welt'), h('span', null, s.seed)), h('div', { class: 'row' }, h('span', null, 'Eigene Parzellen'), h('span', null, ownedParcels(s)))))];
}
