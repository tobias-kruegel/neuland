/** Entscheidungen, bei denen die Zeit steht: Bericht, Konferenz, Auktion, Begegnung, Feuer, Ende. */
import { GOODS, HARBORS, PARTIES, PARTY_IDS, RANKS, type GoodId } from '../sim/data';
import { fmt, moodWord } from '../sim/core';
import { canRaise, dismissAuction, leaveAuction, nextBid, ownerName, parcelValue, raise } from '../sim/auction';
import { allowedDrops, approval, canPeace, closeConference, favor, FAVOR_COST, GOODS_NEED, propose, relation, vote, VOTE_AT, wish } from '../sim/diplomacy';
import { closeEnd, closeReport } from '../sim/game';
import { answerEncounter, type EncounterChoice } from '../sim/trade';
import type { Pending, Report } from '../sim/types';
import type { App } from './app';
import { bar, btn, h, icon } from './dom';
import { DEPOSITS, good, kr } from './hud';
import { GOOD_ICON } from './icons';
import { policy, ranks } from './windows';

type Body = Parameters<typeof h>[2];
const page = (title: string, sub: string, ...body: Body[]) => [h('header', null, h('div', null, h('h2', { tabindex: -1 }, title), h('small', null, sub))), h('div', { class: 'body' }, body)];
export function decision(a: App, p: Pending): Body {
  switch (p.type) {
    case 'report': return report(a);
    case 'conference': return conference(a);
    case 'auction': return auction(a);
    case 'encounter': return encounter(a, p);
    case 'fire': return page('Feuer im Ölbetrieb!', 'Jetzt zählt jede Minute.', h('p', null, 'Flammen schlagen aus dem Betrieb. Willst du den Löschzug selbst führen? Ohne dich entscheidet das Glück, und eine Feuerwache in der Nähe hilft sehr.'),
      h('div', { class: 'actions' }, btn('Der Feuerwehr überlassen', () => a.endFire(null)), btn('Selbst löschen', () => a.startFire(), { cls: 'main', key: 'los' })));
    case 'end': return ending(a, p);
  }
}
function report(a: App) {
  const s = a.s, r = s.reports[s.reports.length - 1], v = s.reports[s.reports.length - 2] as Report | undefined, p = policy(a);
  const sum = (x?: Record<string, number>) => Object.values(x ?? {}).reduce((q, n) => q + n, 0);
  const table = (title: string, k: 'income' | 'expense') => h('table', null, h('thead', null, h('tr', null, h('th', null, title), h('th', null, r.year), h('th', null, v ? v.year : ''))),
    h('tbody', null, [...new Set([...Object.keys(r[k]), ...Object.keys(v?.[k] ?? {})])].map((n) => h('tr', null, h('td', null, n), h('td', null, fmt(r[k][n] ?? 0)), h('td', { class: 'dim' }, v ? fmt(v[k][n] ?? 0) : ''))), h('tr', { class: 'total' }, h('td', null, 'Summe'), h('td', null, fmt(sum(r[k]))), h('td', { class: 'dim' }, v ? fmt(sum(v[k])) : ''))));
  const cmp = (l: string, x: number, y: number | undefined, show: (n: number) => string = fmt) => h('div', { class: 'row' }, h('span', null, l), h('span', null, h('b', null, show(x)), v && y !== undefined ? h('small', null, ` zuvor ${show(y)}`) : ''));
  const net = sum(r.income) - sum(r.expense);
  return page(`Jahresbericht ${r.year}`, 'Der Kämmerer legt die Bücher vor.',
    r.promoted !== null && h('p', { class: 'cheer' }, `Glückwunsch! Dein neues Amt: ${RANKS[r.promoted].name}. Prämie ${kr(RANKS[r.promoted].bonus)}.`),
    h('div', { class: 'cols' }, h('div', { class: 'col' }, table('Einnahmen', 'income'), table('Ausgaben', 'expense'), h('div', { class: 'row sumrow' }, h('span', null, net >= 0 ? 'Überschuss' : 'Fehlbetrag'), h('b', { class: net < 0 ? 'neg' : '' }, kr(Math.abs(net))))),
      h('div', { class: 'col' }, h('h3', null, 'Die Insel'), cmp('Kasse', r.treasury, v?.treasury, kr), cmp('Einwohner', r.pop, v?.pop), cmp('Volkslaune', r.mood, v?.mood, (n) => `${moodWord(n)} (${Math.round(n)})`), cmp('Meeresspiegel', r.sea, v?.sea, (n) => `${fmt(n)} m`), cmp('Parzellen', r.parcels, v?.parcels), ranks(a)),
      h('div', { class: 'col' }, h('h3', null, 'Fürs neue Jahr'), p.view, h('div', { class: 'actions' }, btn('Ins neue Jahr', () => { if (a.act(closeReport(s, p.d.tax, p.d.grain))) { a.draft = null; a.paint(); } }, { cls: 'main', key: 'los' })))));
}
function conference(a: App) {
  const s = a.s, c = s.conference!, res = c.result, peace = canPeace(s), allowed = allowedDrops(s);
  const yes = 1 + PARTY_IDS.filter((p) => approval(s, c, p) >= VOTE_AT).length, need = c.peace ? 4 : 3;
  return page('Dammkonferenz', 'Fünf Stimmen entscheiden, wie weit das Meer im nächsten Jahr sinkt.',
    !res && h('div', { class: 'seg big', role: 'group', 'aria-label': 'Dein Vorschlag' }, [0, 2, 4, 6].map((d) => btn([h('b', null, d ? `${d} m` : 'Keine'), h('small', null, 'Senkung')], () => a.act(propose(s, d, false)), { pressed: !c.peace && c.proposal === d, why: allowed.includes(d) ? null : 'So tief darf das Meer nicht sinken', key: 'd' + d })),
      btn([h('b', null, 'Meeresfrieden'), h('small', null, peace.ok ? 'für immer, braucht 4 Stimmen' : peace.reason)], () => a.act(propose(s, 0, true)), { pressed: c.peace, why: peace.ok ? null : peace.reason, key: 'frieden' })),
    h('div', { class: 'cols four' }, PARTY_IDS.map((p) => {
      const d = PARTIES[p], v = approval(s, c, p), w = wish(s, p), ok = res ? res.votes[p] : v >= VOTE_AT;
      return h('div', { class: 'col party', style: `--c:${d.color}` }, h('h3', null, d.name), h('p', { class: 'quote' }, `Wünscht ${w.drop ? w.drop + ' m' : 'keine'} Senkung. „${w.why}“`),
        !res && h('div', { class: 'need' }, h('span', null, 'Zustimmung'), bar((v + 40) / 120, ok ? '' : 'bad', (VOTE_AT + 40) / 120), h('span', null, fmt(v))),
        h('p', { class: ok ? 'met' : 'why' }, ok ? (res ? '✓ Dafür' : '✓ stimmt dafür') : res ? '✕ Dagegen' : '✕ stimmt dagegen'),
        !res && [btn(`Zuwendung (${kr(FAVOR_COST)})`, () => a.act(favor(s, p, 'geld'), 'geld'), { why: c.gifts[p] >= 3 ? 'Mehr nimmt diese Partei nicht an' : s.treasury < FAVOR_COST ? 'Zu wenig Geld' : null, key: 'z' + p }),
          btn(c.delivered[p] ? 'Geliefert' : ['Liefern: ', good(d.wants, `${GOODS_NEED} ${GOODS[d.wants].name}`)], () => a.act(favor(s, p, 'ware'), 'geld'), { why: c.delivered[p] ? 'Schon geliefert' : s.stock[d.wants] < GOODS_NEED ? `Es fehlt ${GOODS[d.wants].name} (${Math.floor(s.stock[d.wants])} von ${GOODS_NEED})` : null, key: 'w' + p })],
        h('small', null, `Verhältnis ${Math.round(relation(s, p))}`));
    })),
    res ? h('p', { class: 'cheer' }, res.peace ? 'Der Meeresfrieden ist geschlossen. Das Meer bleibt, wo es ist.' : `${res.accepted ? 'Dein Vorschlag ist angenommen.' : 'Dein Vorschlag fällt durch, es gilt der mittlere Wunsch.'} Im nächsten Jahr sinkt das Meer um ${res.drop} m.`) : h('p', { class: 'sum' }, h('b', null, `Voraussichtlich ${yes} von 5 Stimmen`), h('span', null, `nötig sind ${need}`)),
    h('div', { class: 'actions' }, res ? btn('Konferenz verlassen', () => a.act(closeConference(s)), { cls: 'main', key: 'los' }) : btn('Abstimmen', () => a.act(vote(s), 'hammer'), { cls: 'main', key: 'los' })));
}
function auction(a: App) {
  const s = a.s, q = s.auction!, k = s.parcels[q.parcel].known, c = canRaise(s);
  return page(`Auktion: Parzelle ${q.parcel + 1}`, 'Nach drei Hammerschlägen ohne neues Gebot ist Schluss.',
    h('div', { class: 'cols' }, h('div', { class: 'col' }, h('h3', null, 'Vorkommen'), DEPOSITS.map(([d, n, g]) => h('div', { class: 'row' }, h('span', null, icon(GOOD_ICON[g]), ' ', n), h('span', { class: 'k-' + k[d] }, k[d]))), h('div', { class: 'row' }, h('span', null, 'Geschätzter Wert'), h('b', null, kr(parcelValue(s, q.parcel)))), h('div', { class: 'row' }, h('span', null, 'Deine Kasse'), h('b', null, kr(s.treasury)))),
      h('div', { class: 'col bid' }, h('small', null, q.leader ? 'Höchstgebot' : 'Startgebot'), h('strong', null, kr(q.price)), h('p', { class: q.leader === 'player' ? 'met' : '' }, q.leader ? (q.leader === 'player' ? 'Du führst' : `${ownerName(q.leader)} führt`) : 'Noch kein Gebot'), h('div', { class: 'hammer', 'aria-label': `${q.strikes} von 3 Hammerschlägen` }, [0, 1, 2].map((i) => h('i', { class: i < q.strikes ? 'on' : '' })))),
      h('div', { class: 'col' }, h('h3', null, 'Verlauf'), h('ul', { class: 'log', 'aria-live': 'polite' }, q.log.slice(-7).reverse().map((t) => h('li', null, t))))),
    q.done ? [h('p', { class: 'cheer' }, q.leader === 'player' ? `Zuschlag! Parzelle ${q.parcel + 1} gehört dir.` : q.leader ? `Zuschlag für ${ownerName(q.leader)}.` : 'Kein Käufer gefunden.'), h('div', { class: 'actions' }, btn('Weiter', () => a.act(dismissAuction(s)), { cls: 'main', key: 'los' }))]
      : h('div', { class: 'actions' }, btn('Aussteigen', () => a.act(leaveAuction(s), 'hammer'), { why: q.leader === 'player' ? 'Du führst: Dein Gebot gilt' : null, key: 'raus' }), btn(`${kr(nextBid(s))} bieten`, () => a.act(raise(s), 'klick'), { cls: 'main', why: c.ok ? null : c.reason, key: 'los' })));
}
function encounter(a: App, p: Extract<Pending, { type: 'encounter' }>) {
  const s = a.s, q = s.ships.find((x) => x.id === p.ship);
  const go = (c: EncounterChoice) => { const r = answerEncounter(s, c); if (a.act(r) && r.text) a.toast(r.text); };
  return page('Schmuggler voraus!', q ? `Die ${q.name}, unterwegs ${q.phase === 'out' ? 'nach' : 'aus'} ${HARBORS[q.harbor!].name}` : 'Auf hoher See',
    h('p', null, 'Drei schnelle Boote ohne Flagge kreuzen den Kurs. Der Wortführer lüftet den Hut und bittet um einen Beitrag.'), q && h('p', null, 'An Bord: ', (Object.entries(q.cargo) as [GoodId, number][]).filter(([, n]) => n > 0).map(([g, n]) => good(g, `${n} ${GOODS[g].name}`))),
    h('div', { class: 'picks' }, btn([h('b', null, `Wegzoll zahlen (${kr(p.toll)})`), h('small', null, 'Die Ladung bleibt vollständig.')], () => go('zahlen'), { cls: 'pick', why: s.treasury < p.toll ? 'Zu wenig Geld' : null, key: 'z' }),
      btn([h('b', null, 'In den Nebel ausweichen'), h('small', null, `Gelingt zu ${Math.round(p.chance * 100)} %. Sonst sind 60 % der Ladung weg.`)], () => go('ausweichen'), { cls: 'pick', key: 'a' }),
      btn([h('b', null, 'Etwas Ladung abgeben'), h('small', null, 'Ein gutes Drittel wechselt das Boot.')], () => go('abgeben'), { cls: 'pick', key: 'l' })));
}
function ending(a: App, p: Extract<Pending, { type: 'end' }>) {
  const s = a.s;
  return page(p.won ? 'Das neue Land hat gewählt' : 'Deine Zeit auf der Insel endet', p.won ? 'Du bist im Präsidentenamt.' : 'Es war trotzdem schönes Land.', h('p', { class: 'cheer' }, p.reason),
    h('h3', null, 'Rückblick'), h('div', { class: 'tablewrap' }, h('table', null, h('thead', null, h('tr', null, ['Jahr', 'Einwohner', 'Volkslaune', 'Kasse', 'Meeresspiegel', 'Parzellen', 'Amt'].map((t) => h('th', null, t)))), h('tbody', null, s.reports.map((r, i) => h('tr', null, h('td', null, r.year), h('td', null, fmt(r.pop)), h('td', null, moodWord(r.mood)), h('td', null, kr(r.treasury)), h('td', null, `${fmt(r.sea)} m`), h('td', null, r.parcels), h('td', null, RANKS[Math.max(0, ...s.reports.slice(0, i + 1).map((x) => x.promoted ?? 0))].name)))))),
    h('div', { class: 'actions' }, btn('Zum Startbild', () => a.toTitle()), p.won && btn('Weiterspielen', () => a.act(closeEnd(s)), { cls: 'main', key: 'los' })));
}
