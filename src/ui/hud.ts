/** Kopfleiste, Warenleiste, Baumenü, Ziele, Meldungen und Seitenfenster. */
import { BUILDINGS, BUILD_KINDS, GOODS, GOOD_IDS, PARTIES, TIERS, type BuildGroup, type BuildingKind, type GoodId } from '../sim/data';
import { fmt, moodWord, ownedParcels, population, seasonName, storageCap, year, workforce, jobs } from '../sim/core';
import { canAuction, canDeal, dealPrice, DRY_SHARE, ownerName, parcelValue, REQUEST_FEE, survey, surveyCost, requestAuction, buyFromRival } from '../sim/auction';
import { checkAfford, demolish, fireStationNear, repair, repairCost, togglePause } from '../sim/build';
import { demand, outputPerDay, staffing } from '../sim/economy';
import { GOALS } from '../sim/game';
import type { Building, Deposit, GameState } from '../sim/types';
import { dryFraction, getWorld } from '../sim/world';
import type { App } from './app';
import { bar, btn, h, icon } from './dom';
import { GOOD_ICON, ICON } from './icons';

export const kr = (n: number) => `${fmt(n)} Kr`;
export const num = (n: number) => (Math.abs(n) < 10 ? n.toFixed(1).replace('.', ',').replace(',0', '') : fmt(n));
export const good = (g: GoodId, n: number | string, cls = '') => h('span', { class: 'gd ' + cls, title: GOODS[g].name }, icon(GOOD_ICON[g]), String(n), h('span', { class: 'sr' }, ' ' + GOODS[g].name));
export const goodsList = (r: Partial<Record<GoodId, number>>, s?: GameState) => (Object.entries(r) as [GoodId, number][]).map(([g, n]) => good(g, num(n), s && s.stock[g] < n ? 'low' : ''));
const GROUPS: BuildGroup[] = ['Wohnen', 'Versorgung', 'Rohstoffe', 'Industrie', 'Verkehr'];
export const DEPOSITS: [Deposit, string, GoodId][] = [['salz', 'Salz', 'salz'], ['oel', 'Öl', 'oel'], ['kupfer', 'Kupfer', 'kupfer']];

export function topBar(a: App) {
  const s = a.s, q = s.ledger, sum = (r: Record<string, number>) => Object.values(r).reduce((x, y) => x + y, 0), net = sum(q.income) - sum(q.expense);
  const stat = (name: string, value: string, sub: string, title: string, cls = '') => h('div', { class: 'stat ' + cls, title }, h('small', null, name), h('b', null, value), h('span', null, sub));
  const pop = population(s), work = workforce(s), need = jobs(s);
  const speeds: [number, string, string][] = [[0, ICON.pause, 'Pause (Leertaste)'], [1, ICON.play1, 'Einfaches Tempo (1)'], [2, ICON.play2, 'Doppeltes Tempo (2)'], [4, ICON.play3, 'Vierfaches Tempo (3)']];
  return [
    h('div', { class: 'date' }, h('small', null, seasonName(s)), h('b', null, year(s)), bar((s.day % 24) / 24, 'thin')),
    stat('Kasse', kr(s.treasury), `${net >= 0 ? '+' : ''}${fmt(net)} dieses Jahr`, 'Einnahmen minus Ausgaben seit Jahresbeginn', s.treasury < 0 ? 'bad' : ''),
    stat('Einwohner', fmt(pop), work >= need ? `${fmt(work - need)} ohne Arbeit` : `${fmt(need - work)} Hände fehlen`, `${fmt(work)} Arbeitskräfte für ${fmt(need)} Stellen`, work < need ? 'warn' : ''),
    stat('Volkslaune', moodWord(s.mood), `${Math.round(s.mood)} von 100`, s.moodParts.map((p) => `${p.name}: ${p.value > 0 ? '+' : ''}${Math.round(p.value)}`).join('\n'), s.mood < 35 ? 'bad' : ''),
    stat('Meeresspiegel', `${s.sea.toFixed(1).replace('.', ',').replace('-', '−')} m`, s.peace ? 'festgeschrieben' : `sinkt ${s.yearDrop} m dieses Jahr`, 'Null ist der Meeresspiegel vor dem Bau des Damms'),
    h('div', { class: 'speed', role: 'group', 'aria-label': 'Spieltempo' }, speeds.map(([v, i, t]) => btn(icon(i), () => a.setSpeed(v), { title: t, name: t, pressed: a.speed === v, key: 'v' + v }))),
  ];
}
export function goodsBar(a: App) {
  const s = a.s, cap = storageCap(s), d = demand(s);
  return GOOD_IDS.map((g) => {
    const t = s.trend[g], full = s.stock[g] >= cap - 1;
    const word = full ? 'Lager voll' : t > 0.08 ? 'steigt' : t < -0.08 ? 'sinkt' : 'gleichbleibend';
    return h('div', { class: 'ware' + (full ? ' full' : '') + (d[g] > 0 && s.stock[g] < 5 ? ' low' : ''), title: `${GOODS[g].name}: ${Math.floor(s.stock[g])} von ${cap} (${word})${d[g] ? `\nVerbrauch der Bewohner: ${num(d[g])} am Tag` : ''}` },
      icon(GOOD_ICON[g]), h('b', null, Math.floor(s.stock[g])), h('i', { class: full ? '' : t > 0.08 ? 'up' : t < -0.08 ? 'down' : '' }, full ? '■' : t > 0.08 ? '▲' : t < -0.08 ? '▼' : '•'), h('span', { class: 'sr' }, `${GOODS[g].name}, ${word}`));
  });
}
export function nav(a: App) {
  const w = (id: App['win'], name: string, svg: string, note = 0) => btn([icon(svg), h('span', null, name), note > 0 && h('em', null, note)], () => a.open(id), { key: id!, cls: 'navb' });
  return [
    btn([icon(ICON.parzellen), h('span', null, 'Parzellen')], () => a.toggleParcels(), { key: 'parzellen', cls: 'navb', pressed: a.parcels, title: 'Parzellenansicht (P)' }),
    w('handel', 'Handel', ICON.handel, a.s.ships.filter((q) => q.phase === 'idle' && !q.repeat).length),
    w('amt', 'Amt', ICON.amt), w('erfindung', 'Erfindungen', ICON.erfindung), w('diplomatie', 'Diplomatie', ICON.diplomatie),
    w('meldung', 'Meldungen', ICON.meldung, a.unread), w('menue', 'Menü', ICON.menue),
  ];
}
export function goalCard(a: App) {
  const s = a.s;
  if (!s.goalsOn || s.goal >= GOALS.length) return null;
  const g = GOALS[s.goal];
  return h('section', { class: 'goal' }, h('small', null, `Ziel ${s.goal + 1} von ${GOALS.length}`), h('b', null, g.text), h('p', null, g.hint));
}
export function ticker(a: App) {
  return a.recent().map((n) => h('div', { class: 'note ' + n.kind }, n.x !== undefined ? btn(n.text, () => a.jump(n.x!, n.z!), { title: 'Zum Ort springen' }) : n.text));
}
export function buildMenu(a: App) {
  return [
    h('div', { class: 'tabs', role: 'group', 'aria-label': 'Baugruppen' }, GROUPS.map((g) => btn([icon(ICON[g]), h('span', null, g)], () => { a.group = a.group === g ? null : g; a.paint(); }, { pressed: a.group === g, key: 'g' + g }))),
    a.group && h('div', { class: 'cards', 'data-key': 'c' + a.group }, BUILD_KINDS.filter((k) => BUILDINGS[k].group === a.group).map((k) => card(a, k))),
  ];
}
function card(a: App, k: BuildingKind) {
  const d = BUILDINGS[k], c = checkAfford(a.s, k), why = c.ok ? null : c.reason;
  return btn([
    h('b', null, d.name),
    h('span', { class: 'cost' }, h('span', { class: a.s.treasury < d.cost ? 'low' : '' }, kr(d.cost)), goodsList(d.mat, a.s)),
    h('span', { class: 'desc' }, d.text),
    d.out && h('span', { class: 'flow' }, d.in && [goodsList(d.in), h('span', null, 'wird zu')], !d.in && h('span', null, 'liefert'), goodsList(d.out)),
    why && h('span', { class: 'why' }, why),
  ], () => a.startBuild(k), { why, cls: 'card', pressed: a.buildKind === k, key: k });
}

// ---------- Seitenfenster ----------
export function sidePanel(a: App) {
  if (a.parcels && a.parcel !== null) return parcelPanel(a, a.parcel);
  const b = a.s.buildings.find((q) => q.id === a.selected);
  return b ? buildingPanel(a, b) : null;
}
const head = (a: App, title: string, sub: string) => h('header', null, h('div', null, h('h2', null, title), h('small', null, sub)), btn(icon(ICON.zu), () => a.deselect(), { name: 'Schließen', cls: 'x' }));
const row = (l: string, ...v: Parameters<typeof h>[2][]) => h('div', { class: 'row' }, h('span', null, l), h('span', null, v));
export const severe = (b: Building) => b.kind !== 'haus' && b.owner === 'player' && !!b.block && !['Zu wenige Arbeitskräfte', 'Boden noch versalzen'].includes(b.block);

function buildingPanel(a: App, b: Building) {
  const s = a.s, d = BUILDINGS[b.kind];
  if (b.owner !== 'player') return h('div', { class: 'side' }, head(a, b.kind === 'haus' ? TIERS[b.tier].name + 'haus' : d.name, `Gehört ${PARTIES[b.owner].name}`), h('p', null, PARTIES[b.owner].text + '.'));
  const out: ReturnType<typeof h>[] = [];
  if (b.kind === 'haus') {
    const t = TIERS[b.tier], next = TIERS[b.tier + 1];
    out.push(row('Bewohner', `${Math.round(b.pop)} von ${t.cap}`), h('h3', null, 'Versorgung'));
    for (const g of Object.keys(t.needs) as GoodId[]) out.push(h('div', { class: 'need' }, good(g, GOODS[g].name), bar(s.supply[g], s.supply[g] < 0.6 ? 'bad' : ''), h('span', null, `${Math.round(s.supply[g] * 100)} %`)));
    if (next) out.push(h('h3', null, `Nächste Stufe: ${next.name}`), h('div', { class: 'goodsrow' }, 'Neu gewünscht: ', (Object.keys(next.needs) as GoodId[]).filter((g) => !(g in t.needs)).map((g) => good(g, GOODS[g].name))));
  } else {
    if (d.workers) out.push(row('Arbeitsplätze', `${Math.round(d.workers * staffing(s))} von ${d.workers} besetzt`));
    if (d.out) {
      out.push(h('div', { class: 'need' }, h('span', null, 'Leistung'), bar(b.eff), h('span', null, `${Math.round(b.eff * 100)} %`)));
      if (d.in) out.push(row('Verbraucht am Tag', goodsList(Object.fromEntries(Object.entries(d.in).map(([g, n]) => [g, n / d.days!])))));
      if (b.kind !== 'bohrturm' || b.drill !== null) out.push(row('Liefert am Tag', goodsList(outputPerDay(s, b))));
    }
    if (d.soil && b.soil < 0.99) out.push(row('Bodengüte', `${Math.round(b.soil * 100)} %`));
    if (b.kind === 'rathaus') out.push(row('Lagerplatz je Ware', fmt(storageCap(s))), row('Eigene Parzellen', ownedParcels(s)));
    if (d.fire) out.push(row('Feuerwache in der Nähe', fireStationNear(s, b) ? 'ja' : 'nein'));
    out.push(row('Unterhalt im Jahr', kr(d.upkeep * (b.paused ? 0.5 : 1))));
  }
  return h('div', { class: 'side', 'data-key': 'b' + b.id }, head(a, d.name, b.kind === 'haus' ? TIERS[b.tier].plural : d.text),
    b.block && h('p', { class: severe(b) ? 'alert' : 'info' }, b.block + '.'), out,
    h('div', { class: 'actions' },
      b.kind === 'bohrturm' && b.drill === null && btn('Bohrung lenken', () => a.startDrill(b.id), { cls: 'main', key: 'bohren' }),
      b.damaged && btn(`Reparieren (${kr(repairCost(b))})`, () => a.act(repair(s, b.id), 'bau'), { cls: 'main', why: s.treasury < repairCost(b) ? 'Zu wenig Geld' : null, key: 'rep' }),
      d.workers > 0 && btn(b.paused ? 'Wieder öffnen' : 'Pausieren', () => a.act(togglePause(s, b.id)), { key: 'pause', title: 'Pausierte Betriebe kosten den halben Unterhalt' }),
      b.kind !== 'rathaus' && btn(a.confirm === 'ab' + b.id ? 'Wirklich abreißen?' : 'Abreißen', () => { if (a.ask('ab' + b.id)) { a.act(demolish(s, b.id), 'bau'); a.deselect(); } }, { cls: a.confirm === 'ab' + b.id ? 'danger' : '', key: 'ab', title: 'Du erhältst die Hälfte des Materials zurück' })));
}
function parcelPanel(a: App, p: number) {
  const s = a.s, q = s.parcels[p], w = getWorld(s.seed), dry = dryFraction(w, p, s.sea), unsure = DEPOSITS.some(([d]) => q.known[d] === 'vermutet');
  const auction = canAuction(s, p), wait = 10 - (s.day - s.lastRequest), deal = canDeal(s, p), rival = q.owner && q.owner !== 'player' ? q.owner : null;
  return h('div', { class: 'side', 'data-key': 'p' + p }, head(a, `Parzelle ${p + 1}`, q.owner ? (q.owner === 'player' ? 'Gehört dir' : `Gehört ${ownerName(q.owner)}`) : 'Noch frei'),
    h('div', { class: 'need' }, h('span', null, 'Trocken'), bar(dry, '', q.owner ? undefined : DRY_SHARE), h('span', null, `${Math.round(dry * 100)} %`)),
    h('h3', null, 'Vorkommen'), DEPOSITS.map(([d, n, g]) => row(n, h('span', { class: 'k-' + q.known[d] }, q.known[d] !== 'keine' && icon(GOOD_ICON[g]), q.known[d]))),
    !q.owner && row('Geschätzter Wert', kr(parcelValue(s, p))),
    h('div', { class: 'actions' },
      unsure && btn(`Gutachten (${surveyCost(s) ? kr(surveyCost(s)) : 'kostenlos'})`, () => a.act(survey(s, p), 'geld'), { why: s.treasury < surveyCost(s) ? 'Zu wenig Geld' : null, key: 'gut', title: 'Schafft Gewissheit über vermutete Vorkommen' }),
      !q.owner && btn(`Auktion beantragen (${kr(REQUEST_FEE)})`, () => a.act(requestAuction(s, p)), { cls: 'main', why: !auction.ok ? auction.reason : wait > 0 && s.lastRequest > -50 ? `Das Amt braucht noch ${wait} Tage` : s.treasury < REQUEST_FEE ? 'Zu wenig Geld für die Gebühr' : null, key: 'auk' }),
      rival && btn(`Abkaufen (${kr(dealPrice(s, p))})`, () => a.act(buyFromRival(s, p), 'geld'), { cls: 'main', why: deal.ok ? null : deal.reason, key: 'kauf' })),
    !q.owner && !auction.ok && h('p', { class: 'info' }, auction.reason + '.'), rival && !deal.ok && h('p', { class: 'info' }, deal.reason + '.'));
}
