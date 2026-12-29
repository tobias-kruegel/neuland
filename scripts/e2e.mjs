// Spielt das Spiel im echten Browser (installierter Edge) mit Maus und Tastatur durch.
// npm run e2e            alle Teile gleichzeitig
// npm run e2e -- anfang  nur ein Teil; Bilder landen in e2e-bilder/
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
mkdirSync('e2e-bilder', { recursive: true });
const server = await createServer({ server: { port: 0, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch({ channel: process.env.E2E_CHANNEL ?? 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
let bad = 0;

async function open(size = { width: 1280, height: 720 }, extra = {}) {
  const c = await browser.newContext({ viewport: size, ...extra }), p = await c.newPage(), errors = [], outside = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  p.on('request', (r) => { if (!r.url().startsWith(url) && !/^(data|blob):/.test(r.url())) outside.push(r.url()); });
  await p.goto(url);
  await p.waitForFunction(() => window.app?.view.frames > 5, null, { timeout: 30000 });
  return { p, errors, outside, c };
}
const tool = (part, p) => ({
  ok(name, v, info = '') { if (!v) bad++; console.log(`${v ? 'ok    ' : 'FEHLER'} ${part}: ${name}${v ? '' : ' ' + JSON.stringify(info)}`); },
  shot: (n) => p.screenshot({ path: `e2e-bilder/${part}-${n}.png` }),
  s: (f, a) => p.evaluate(f, a),
  b: (name, exact = false) => p.getByRole('button', { name, exact }).first(),
});

const parts = {
  async anfang() {
    const { p, errors, outside } = await open(), { ok, shot, s, b } = tool('anfang', p);
    ok('Titel trägt den Namen', (await p.title()) === 'Neue Ufer');
    await b('Neues Spiel').click();
    await s(() => { window.app.reset(window.app.s); });
    ok('Kopfleiste zeigt Frühling 1931', (await p.locator('#top').innerText()).includes('1931'));
    await b('Wohnhaus').click();
    const n0 = await s(() => window.app.s.buildings.length);
    // Bauplatz suchen, dann mit der Maus darauf klicken
    const at = await s(() => { const a = window.app, q = a.spot, r = a.view.project(q.x + 1, q.z + 1); return { x: r.x, y: r.y }; });
    await p.waitForTimeout(1200);
    const at2 = await s(() => { const a = window.app, q = a.spot, r = a.view.project(q.x + 1, q.z + 1); return { x: r.x, y: r.y }; });
    await p.mouse.move(at2.x, at2.y); await p.waitForTimeout(100); await p.mouse.click(at2.x, at2.y);
    ok('Haus steht nach drei Klicks', (await s(() => window.app.s.buildings.length)) === n0 + 1, { at, at2 });
    await p.keyboard.press('Escape');
    ok('Escape beendet das Bauen', (await s(() => window.app.buildKind)) === null);
    await b('Wohnhaus').click(); await p.keyboard.press('Enter');
    ok('Zweites Haus per Eingabetaste', (await s(() => window.app.s.buildings.length)) === n0 + 2);
    await p.keyboard.press('Escape');
    await p.keyboard.press('3');
    await p.waitForTimeout(3500);
    ok('Zeit läuft vierfach', (await s(() => window.app.s.day)) >= 6, await s(() => window.app.s.day));
    ok('Erstes Ziel erreicht', (await s(() => window.app.s.goal)) >= 1);
    await p.keyboard.press('Space');
    const d = await s(() => window.app.s.day); await p.waitForTimeout(700);
    ok('Leertaste hält die Zeit an', (await s(() => window.app.s.day)) === d);
    const hall = await s(() => { const a = window.app, q = a.s.buildings.find((x) => x.kind === 'rathaus'), r = a.view.project(q.x + 1.5, q.z + 1.5, 1); return { x: r.x, y: r.y }; });
    await p.mouse.click(hall.x, hall.y); await shot('auswahl');
    ok('Klick wählt das Rathaus', (await p.locator('#side').innerText()).includes('Rathaus'));
    const cam = await s(() => ({ ...window.app.view.cam }));
    await p.mouse.move(640, 330); await p.mouse.down(); await p.mouse.move(740, 370, { steps: 5 }); await p.mouse.up(); await p.mouse.wheel(0, 300);
    await p.keyboard.down('q'); await p.waitForTimeout(250); await p.keyboard.up('q');
    const c2 = await s(() => ({ ...window.app.view.cam }));
    ok('Kamera: ziehen, zoomen, drehen', c2.x !== cam.x && c2.dist > cam.dist && c2.yaw !== cam.yaw);
    await b('Menü').click(); await p.getByRole('button', { name: 'Auf Platz 1 speichern' }).click();
    const before = await s(() => JSON.stringify(window.app.s));
    await p.keyboard.press('Escape'); await p.keyboard.press('1'); await p.waitForTimeout(1600);
    await b('Menü').click(); await p.getByRole('button', { name: 'Platz 1 laden' }).click();
    ok('Laden stellt den Stand genau her', (await s(() => JSON.stringify(window.app.s))) === before);
    await p.reload(); await p.waitForFunction(() => window.app?.view.frames > 5);
    ok('Weiterspielen nach Neuladen', await b('Weiterspielen').isVisible());
    await b('Weiterspielen').click(); ok('Stand geladen', (await s(() => window.app.title)) === false);
    ok('Keine Fehler in der Konsole', !errors.length, errors); ok('Keine Verbindung nach außen', !outside.length, outside);
  },
  async fenster() {
    const { p, errors } = await open({ width: 1600, height: 900 }), { ok, shot, s, b } = tool('fenster', p);
    await b('Neues Spiel').click();
    // Ausgangslage mit Geld und Hafen, damit alle Fenster etwas zu tun haben
    await s(async () => { const a = window.app; a.speed = 0; a.s.treasury = 90000; Object.keys(a.s.stock).forEach((g) => (a.s.stock[g] = 120)); const { findSpot, placeRaw } = await import('/src/sim/build.ts'); const q = findSpot(a.s, 'hafen', 60, 80, 60, 'player'); placeRaw(a.s, 'hafen', q.x, q.z, 'player'); a.paint(); });
    await b('Handel').click(); await b('Frachter kaufen').click(); await b('Santa Brisa').click(); await b('Brot: Laderaum füllen, verkaufen').click(); await shot('handel'); await b('Leinen los').click();
    ok('Fahrt in fünf Klicks', (await s(() => window.app.s.ships[0]?.phase)) === 'out'); await shot('unterwegs');
    await p.keyboard.press('Escape');
    ok('Esc schließt das Fenster', !(await p.locator('dialog[open]').count()));
    await b('Amt').click(); await p.locator('input[data-key=steuer]').fill('14'); await shot('amt'); await b('Festlegen').click();
    ok('Steuersatz geändert', Math.abs((await s(() => window.app.s.taxRate)) - 0.14) < 1e-9); await p.keyboard.press('Escape');
    await b('Diplomatie').click(); const r0 = await s(() => window.app.s.rivals.brandt.relation); await b('Geschenk').click(); ok('Geschenk hebt das Verhältnis', (await s(() => window.app.s.rivals.brandt.relation)) > r0);
    await p.locator('summary').first().click(); await p.waitForTimeout(700); ok('Aufgeklapptes bleibt offen', await s(() => document.querySelector('dialog details').open)); await shot('diplomatie'); await b('Karten abzeichnen').click(); ok('Heimliche Aktion ausgeführt', (await s(() => window.app.s.done.streich)) === 1); await p.keyboard.press('Escape');
    await b('Erfindungen').click(); ok('Sperrgrund steht am Knopf', (await p.locator('dialog').innerText()).includes('Braucht eine Akademie')); await shot('erfindungen'); await p.keyboard.press('Escape');
    // Auktion
    await b('Parzellen').click();
    const plot = await s(async () => { const a = window.app, { canAuction } = await import('/src/sim/auction.ts'), { getWorld } = await import('/src/sim/world.ts'); const w = getWorld(a.s.seed); const id = a.s.parcels.findIndex((_, i) => canAuction(a.s, i).ok); a.view.focus(w.parcels[id].cx, w.parcels[id].cz, 60); return id; });
    await p.waitForTimeout(1500);
    await p.mouse.click(800, 450); await p.waitForTimeout(150); await shot('parzelle');
    ok('Klick wählt eine Parzelle', (await s(() => window.app.parcel)) !== null);
    await s((i) => { window.app.parcel = i; window.app.paint(); }, plot);
    await b('Auktion beantragen').click(); ok('Auktion läuft', !!(await s(() => window.app.s.auction)));
    await b(' bieten').click(); ok('Spieler führt', (await s(() => window.app.s.auction.leader)) === 'player'); await p.waitForTimeout(1500); await shot('auktion');
    for (let k = 0; k < 40 && !(await s(() => window.app.s.auction.done)); k++) { await s(() => { window.app.bid = 0; }); await p.waitForTimeout(60); }
    ok('Auktion endet von selbst', await s(() => window.app.s.auction.done)); await b('Weiter').click(); await p.keyboard.press('Escape'); await p.keyboard.press('Escape');
    // Herbst: Konferenz
    const ff = async (type) => { await s((t) => { const a = window.app; for (let k = 0; k < 400 && a.s.pending[0]?.type !== t; k++) { if (a.s.pending.length) { a.s.pending = []; a.s.auction = null; a.s.conference = null; } a.day(); } a.paint(); }, type); await p.waitForTimeout(150); };
    await ff('conference'); await b('Zuwendung').click(); await shot('konferenz');
    const seen = await p.locator('dialog .sum b').innerText(); await b('Abstimmen').click();
    const votes = await s(() => Object.values(window.app.s.conference.result.votes).filter(Boolean).length); ok('Stimmenvorschau stimmt', seen.includes(`${votes} von 5`), { seen, votes }); await b('Konferenz verlassen').click();
    await ff('report'); await shot('bericht'); ok('Bericht zeigt Einnahmen', (await p.locator('dialog').innerText()).includes('Steuern')); await b('Ins neue Jahr').click(); ok('Bericht geschlossen', !(await p.locator('dialog[open]').count()));
    await s(() => { const a = window.app; a.s.ships[0].cargo = { brot: 40 }; a.s.pending.push({ type: 'encounter', ship: a.s.ships[0].id, toll: 400, chance: 0.5 }); a.paint(); }); await shot('begegnung'); await b('Wegzoll zahlen').click(); ok('Begegnung beantwortet', (await s(() => window.app.s.pending.length)) === 0);
    await s(() => { const a = window.app; a.s.pending.push({ type: 'end', won: true, reason: 'Probe' }); a.s.won = true; a.paint(); }); await shot('ende'); await b('Weiterspielen').click(); ok('Nach dem Sieg geht es weiter', !(await p.locator('dialog[open]').count()));
    ok('Keine Fehler in der Konsole', !errors.length, errors);
  },
  async minispiele() {
    const { p, errors } = await open(), { ok, shot, s, b } = tool('minispiele', p);
    await b('Neues Spiel').click();
    await s(async () => { const a = window.app; a.speed = 0; a.s.parcels.forEach((q) => { if (q.owner === 'player') { q.truth.oel = true; q.known.oel = 'sicher'; } }); const { findSpot, placeRaw } = await import('/src/sim/build.ts'); const q = findSpot(a.s, 'bohrturm', 60, 80, 40, 'player'); placeRaw(a.s, 'bohrturm', q.x, q.z, 'player'); a.s.stock.holz = 90; a.selected = a.s.buildings.at(-1).id; a.paint(); });
    await b('Bohrung lenken').click();
    // Mit dem Zeiger dem Echo folgen
    const box = await p.locator('dialog canvas').boundingBox(); const t0 = Date.now();
    for (let k = 0; k < 400; k++) {
      const g = await s(() => { const m = window.app.mini?.game; return m ? { x: m.oil.x, bx: m.x, by: m.y, rocks: m.rocks } : null; });
      if (!g) break;
      const r = g.rocks.find((q) => q.y > g.by && q.y - g.by < 75 && Math.abs(q.x - g.bx) < q.r + 16), aim = r ? (g.bx < r.x ? r.x - r.r - 60 : r.x + r.r + 60) : g.x;
      await p.mouse.move(box.x + (aim / 760) * box.width, box.y + box.height * 0.6);
      if (k === 40) await shot('bohrung');
      await p.waitForTimeout(80);
    }
    const drill = await s(() => window.app.s.buildings.find((q) => q.kind === 'bohrturm')?.drill), sec = (Date.now() - t0) / 1000;
    ok('Bohrung findet Öl', drill > 0.9, { drill, sec }); ok('Bohrung dauert höchstens 60 s', sec < 60, sec);
    const fire = () => s(() => { const a = window.app, q = a.s.buildings.find((x) => x.kind === 'bohrturm'); a.s.pending.push({ type: 'fire', building: q.id }); a.paint(); });
    await fire(); await b('Selbst löschen').click(); const bx = await p.locator('dialog canvas').boundingBox(), t1 = Date.now();
    for (let k = 0; k < 600; k++) { const f = await s(() => { const m = window.app.mini?.game; return m ? m.flames.map((q) => [q.x, q.y - 14 * q.h]).at(0) ?? [380, 200] : null; }); if (!f) break; await p.mouse.move(bx.x + (f[0] / 760) * bx.width, bx.y + (f[1] / 430) * bx.height); if (k === 20) await shot('feuer'); await p.waitForTimeout(80); }
    ok('Feuer lässt sich löschen', await s(() => !window.app.s.buildings.find((q) => q.kind === 'bohrturm').damaged && !window.app.s.pending.length), (Date.now() - t1) / 1000);
    await fire(); await b('Der Feuerwehr überlassen').click(); ok('Feuer lässt sich abgeben', (await s(() => window.app.s.pending.length)) === 0);
    ok('Keine Fehler in der Konsole', !errors.length, errors);
  },
  async spaet() {
    const { p, errors } = await open({ width: 1920, height: 1080 }), { ok, shot, s, b } = tool('spaet', p);
    await b('Neues Spiel').click();
    // Eine vom Testspieler gewachsene Stadt nach acht Jahren
    await s(async () => { const a = window.app, { playBot } = await import('/tests/bot.ts'); const g = playBot(7, 8); g.pending = []; a.reset(g); a.speed = 0; a.group = null; a.view.focus(62, 76, 95); a.paint(); });
    await p.waitForTimeout(2500); await shot('stadt');
    ok('Rivalen haben gebaut', await s(() => window.app.s.buildings.some((q) => q.owner !== 'player')));
    ok('Meer ist gesunken', (await s(() => window.app.s.sea)) < -50, await s(() => window.app.s.sea));
    const jump = (d) => s((x) => { const a = window.app; a.s.day = Math.floor(a.s.day / 96) * 96 + x; a.paint(); }, d);
    await jump(83); await p.waitForTimeout(900); await shot('winter'); await jump(60); await p.waitForTimeout(900); await shot('herbst'); await jump(34);
    await s(() => { const a = window.app; a.view.cam.dist = 20; }); await p.waitForTimeout(1300); await shot('nah');
    await s(() => { const a = window.app; a.toggleParcels(); a.view.cam.dist = 165; }); await p.waitForTimeout(1500); await shot('parzellen');
    await s(() => { const a = window.app; a.toggleParcels(); a.s.treasury = 60000; a.speed = 4; });
    for (const q of ['niedrig', 'mittel']) { await s((x) => window.app.setQuality(x), q); await p.waitForTimeout(700); await shot('stufe-' + q); }
    ok('Keine Fehler in der Konsole', !errors.length, errors);
  },
  async leben() {
    const { p, errors } = await open({ width: 1920, height: 1080 }), { ok, shot, s, b } = tool('leben', p);
    await b('Neues Spiel').click(); await s(() => { window.app.speed = 0; }); await p.waitForTimeout(600);
    const small = await s(() => { const l = window.app.view.life; return { ...l.stats(), langsam: l.cars.filter((c) => ['wagen', 'rad', 'karren'].includes(c.kind)).length }; });
    ok('Auch am Anfang sind Menschen und Wagen unterwegs', small.unterwegs >= 15 && small.fahrzeuge >= 2, small);
    await s(async () => { const a = window.app, { playBot } = await import('/tests/bot.ts'), g = playBot(7, 8); g.pending = []; a.reset(g); a.speed = 0; a.view.focus(62, 80, 24); a.paint(); });
    await p.waitForTimeout(2200); await shot('strasse');
    const big = await s(() => { const l = window.app.view.life; return { ...l.stats(), arten: new Set(l.cars.map((c) => c.kind)).size, folk: new Set(l.walkers.map((w) => w.kind)).size }; });
    ok(`SC-001: ${big.menschen} Menschen und ${big.fahrzeuge} Fahrzeuge in der Stadt`, big.unterwegs >= 300 && big.fahrzeuge >= 40 && big.arten >= 5 && big.folk >= 5 && big.boote > 0 && big.tiere > 0, big);
    const drive = await s(async () => { // eine Minute Verkehr im Zeitraffer
      const a = window.app, v = a.view, l = v.life, { pathPose } = await import('/src/render/roads.ts'), { serialize } = await import('/src/sim/save.ts'), before = serialize(a.s), at = () => l.cars.map((c) => c.t * 100 + c.d), first = at(), ids = l.cars.map((c) => c.id), P = {};
      let off = 0, bump = 0, n = 0; const seen = new Set(), t0 = performance.now(); let used = 0;
      for (let k = 0; k < 1200; k++) {
        const q = performance.now(); l.update(a.s, 0.05, k * 0.05, { x: v.cam.x, z: v.cam.z, dist: 60 }, 0, v.where); used += performance.now() - q;
        for (const c of l.cars) { if (!l.net.road[c.t] || c.off < 0) off++; if (c.now > 0.05) seen.add(c.id); }
        if (k % 20 === 0) { const w = l.cars.map((c) => { pathPose(c.din, c.dout, c.off, c.d, P); return [(c.t % 128) * 2 + P.x, Math.floor(c.t / 128) * 2 + P.z]; }); for (let i = 0; i < w.length; i++) { n++; for (let j = i + 1; j < w.length; j++) if (Math.hypot(w[i][0] - w[j][0], w[i][1] - w[j][1]) < 0.42) bump++; } }
      }
      return { off, bump: bump / n, moved: seen.size / l.cars.length, steht: l.cars.filter((c) => c.wait > 8).length, ms: used / 1200, same: serialize(a.s) === before };
    });
    ok('SC-003: Kein Fahrzeug verlässt das Wegenetz, alle fahren rechts', drive.off === 0, drive);
    ok(`Fahrzeuge fahren und halten Abstand (${(drive.moved * 100).toFixed(0)} % in Bewegung, ${(drive.bump * 100).toFixed(1)} % Berührungen)`, drive.moved > 0.95 && drive.bump < 0.02 && drive.steht < 5, drive);
    ok(`SC-004: Spielstand unverändert (${drive.ms.toFixed(1)} ms je Bild)`, drive.same && drive.ms < 6, drive);
    await s(() => window.app.open('menue')); await p.getByRole('button', { name: 'Straßenleben aus' }).click();
    ok('FR-015: Straßenleben lässt sich ausschalten und bleibt gemerkt', await s(() => !window.app.view.life.enabled && JSON.parse(localStorage.getItem('inselspiel.einstellungen')).life === false));
    await p.getByRole('button', { name: 'Straßenleben an' }).click(); await s(() => { const a = window.app; a.open(null); a.view.cam.dist = 13; }); await p.waitForTimeout(1500); await shot('nah');
    const steps = await s(async () => { const v = window.app.view, r = {}; for (const q of ['niedrig', 'mittel', 'hoch']) { v.setQuality(q); await new Promise((f) => setTimeout(f, 500)); r[q] = v.composer?.passes.some((x) => x.constructor.name.endsWith('AoPass')) ?? false; } return r; });
    ok('009: Raumschatten auf mittel und hoch, niedrig bleibt schlank', !steps.niedrig && steps.mittel && steps.hoch, steps);
    ok('Keine Fehler in der Konsole', !errors.length, errors);
  },
  async texturen() {
    const { p, errors, outside } = await open(), { ok, s } = tool('texturen', p);
    const n = await s(async () => (await import('/src/render/photos.ts')).photoCount());
    ok('010 FR-001/002: alle 18 Texturdateien geladen', n === 18, n); ok('010 FR-005: nichts von fremden Servern', !outside.length, outside); ok('Keine Fehler in der Konsole', !errors.length, errors);
    const c = await browser.newContext({ viewport: { width: 1280, height: 720 } }), q = await c.newPage(), broken = []; q.on('pageerror', (e) => broken.push(e.message));
    await c.route('**/*.webp*', (r) => (r.request().resourceType() === 'image' ? r.abort() : r.continue())); await q.goto(url);
    await q.waitForFunction(() => window.app?.view.frames > 5, null, { timeout: 30000 }); const m = await q.evaluate(async () => (await import('/src/render/photos.ts')).photoCount());
    await q.screenshot({ path: 'e2e-bilder/texturen-ersatz.png' }); ok('010 FR-006: startet auch ohne Texturen', m === 0 && !broken.length, { m, broken });
  },
  // Läuft nach den anderen allein, sonst messen sich die Teile gegenseitig
  async tempo() {
    const { p } = await open({ width: 1920, height: 1080 }), { ok, s, b } = tool('tempo', p); await b('Neues Spiel').click();
    { await p.waitForTimeout(800); const f0 = await s(() => window.app.view.frames); await p.waitForTimeout(4000); const fps = ((await s(() => window.app.view.frames)) - f0) / 4;
    ok(`Full HD flüssig auf hoch (${fps.toFixed(0)} Bilder/s)`, fps >= 45, fps); }
    await s(async () => { const a = window.app, { playBot } = await import('/tests/bot.ts'), g = playBot(7, 8); g.pending = []; a.reset(g); a.s.treasury = 60000; a.view.focus(62, 80, 45); a.speed = 4; a.paint(); }); await p.waitForTimeout(1500);
    const f0 = await s(() => window.app.view.frames); const slow = await s(() => new Promise((r) => { let l = performance.now(), m = 0, n = 0; const f = (t) => { m = Math.max(m, t - l); l = t; ++n < 400 ? requestAnimationFrame(f) : r(m); }; requestAnimationFrame(f); }));
    await p.waitForTimeout(2500); const fps = await s(() => new Promise((r) => { const a = window.app, n = a.view.frames, t = performance.now(); setTimeout(() => r(((a.view.frames - n) / (performance.now() - t)) * 1000), 2500); }));
    ok(`Große Stadt flüssig (${fps.toFixed(0)} Bilder/s, längstes Bild ${slow.toFixed(0)} ms)`, fps >= 45 && f0 > 0, { fps, slow });
  },
  async anordnung() {
    const { p, errors } = await open(), { ok, shot, s, b } = tool('anordnung', p);
    await b('Neues Spiel').click(); await s(() => { const a = window.app; a.speed = 0; for (const t of ['Der Damm meldet Regen.', 'Ein Haus steigt ab: Es fehlt Kerosin.', 'Port Salin meldet flaches Wasser.']) a.s.news.push({ day: 1, kind: 'info', text: t }); a.selected = a.s.buildings.find((q) => q.kind === 'fischerei').id; a.paint(); });
    for (const g of ['Wohnen', 'Versorgung', 'Rohstoffe', 'Industrie', 'Verkehr']) {
      if ((await b(g, true).getAttribute('aria-pressed')) !== 'true') await b(g, true).click();
      const hit = await s(() => { const r = ['#top', '#goods', '#left', '#side .side', '#nav', '#build .cards', '#build .tabs'].map((q) => [q, document.querySelector(q)?.getBoundingClientRect()]).filter(([, x]) => x), out = []; r.forEach(([n, x], i) => { if (x.left < -1 || x.right > innerWidth + 1 || x.bottom > innerHeight + 1) out.push(n + ' ragt hinaus'); r.slice(i + 1).forEach(([m, y]) => { if (x.left < y.right - 1 && y.left < x.right - 1 && x.top < y.bottom - 1 && y.top < x.bottom - 1) out.push(n + ' über ' + m); }); }); return out; });
      ok(`1280 × 720 ohne Überdeckung (${g})`, !hit.length, hit); await shot(g);
    }
    // Kontrast aller sichtbaren Texte gegen die nächste deckende Fläche
    const contrast = () => s(() => {
      const lum = (c) => { const f = c.map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2]; }, rgb = (t) => t.match(/[\d.]+/g).map(Number), low = [];
      const root = document.querySelector('dialog[open]') ?? document.body, w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      while (w.nextNode()) { const e = w.currentNode.parentElement; if (!w.currentNode.nodeValue.trim() || !e.offsetParent || e.closest('#labels .place, .sr')) continue; let q = e, bg = null; while (q && !bg) { const c = rgb(getComputedStyle(q).backgroundColor); if ((c[3] ?? 1) > 0.85) bg = c; q = q.parentElement; } if (!bg) continue; const a = lum(rgb(getComputedStyle(e).color)), z = lum(bg), k = (Math.max(a, z) + 0.05) / (Math.min(a, z) + 0.05); if (k < 4.5) low.push([w.currentNode.nodeValue.slice(0, 24), k.toFixed(2)]); }
      const nameless = [...root.querySelectorAll('button')].filter((x) => !(x.getAttribute('aria-label') || x.textContent.trim())).length;
      return { low, nameless };
    });
    let r = await contrast(); ok('Kontrast und Namen in der Übersicht', !r.low.length && !r.nameless, r);
    for (const w of ['handel', 'amt', 'erfindung', 'diplomatie', 'meldung', 'menue', 'hilfe', 'lizenzen']) { await s((x) => window.app.open(x), w); r = await contrast(); const box = await p.locator('dialog .win').boundingBox(); ok(`Fenster ${w}: Kontrast, Namen, Größe`, !r.low.length && !r.nameless && box.y >= 0 && box.y + box.height <= 720, { ...r, box }); await shot('w-' + w); }
    await s(() => window.app.open(null));
    await p.setViewportSize({ width: 1920, height: 1080 }); await s(() => { const a = window.app; a.speed = 1; });
    ok('Keine Fehler in der Konsole', !errors.length, errors);
  },
};
const want = process.argv.slice(2).filter((a) => a in parts);
const run = (k) => parts[k]().catch((e) => { bad++; console.log(`FEHLER ${k}: Abbruch`, e.message.split('\n').slice(0, 4).join(' ')); }), list = want.length ? want : Object.keys(parts);
await Promise.all(list.filter((k) => k !== 'tempo').map(run));
if (list.includes('tempo')) { for (const c of browser.contexts()) await c.close(); await run('tempo'); }
await browser.close(); await server.close();
console.log(bad ? `${bad} Prüfungen fehlgeschlagen` : 'Alle Prüfungen bestanden');
process.exit(bad ? 1 : 0);
