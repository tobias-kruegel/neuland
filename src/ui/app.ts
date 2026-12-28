import { GAME_NAME, GAME_TAGLINE } from '../config/identity';
import { Sound } from '../audio/sound';
import { View, type Hit, type Quality } from '../render/view';
import { BUILDINGS, DAYS_PER_SEASON, type BuildGroup, type BuildingKind } from '../sim/data';
import { has } from '../sim/core';
import { auctionStep } from '../sim/auction';
import { build, checkAfford, checkSite, finishDrill, findSpot, hasOil } from '../sim/build';
import { finishFire, newGame, tick } from '../sim/game';
import type { GameState, NewsItem, Result } from '../sim/types';
import { dryFraction, getWorld, N, OLD_HARBOR } from '../sim/world';
import { btn, h, icon, setLocked, swap } from './dom';
import { buildMenu, DEPOSITS, goalCard, goodsBar, nav, severe, sidePanel, ticker, topBar } from './hud';
import { GOOD_ICON, ICON } from './icons';
import { Drill, Fire, MH, MW, type Input, type Mini } from './minigames';
import { decision } from './decisions';
import { emptyOrder, settings as settingsView, slots, windowContent, type Order, type Win } from './windows';
import { info, load, loadSettings, save, saveSettings, SLOTS, type Settings, type Slot } from './storage';

export const DAY_SECONDS = 1.25;
type Cue = Parameters<Sound['play']>[0];
interface Label { el: HTMLElement; x: number; z: number; lift: number; w?: [number, number, number] }

export class App {
  s!: GameState;
  view: View;
  sound = new Sound();
  settings: Settings = loadSettings();
  title = true;
  speed = 1; private lastSpeed = 1; private acc = 0;
  win: Win | null = null; group: BuildGroup | null = 'Wohnen';
  buildKind: BuildingKind | null = null; private spot: { x: number; z: number } | null = null;
  selected: number | null = null; parcels = false; parcel: number | null = null;
  order: Order = emptyOrder(); draft: { tax: number; grain: number } | null = null; confirm = '';
  unread = 0; private newsSeen: NewsItem | null = null; private fresh: { n: NewsItem; until: number }[] = [];
  private mini: { game: Mini<unknown>; end: (r: never) => void } | null = null;
  private keys = new Set<string>(); private pointer: { x: number; y: number } | null = null;
  private labels: Label[] = []; private labelKey = '';
  private el: Record<string, HTMLElement> = {}; private dialog: HTMLDialogElement; private shown = '';
  private bid = 0; private lastPaint = 0; private last = 0;
  private calm = matchMedia('(prefers-reduced-motion: reduce)');

  constructor(root: HTMLElement) {
    document.title = GAME_NAME;
    const canvas = h('canvas', { id: 'map', tabindex: 0, 'aria-label': 'Karte der Insel. Pfeiltasten bewegen, Q und E drehen.' });
    root.append(canvas);
    this.view = new View(canvas);
    for (const [id, tag, label] of [['labels', 'div', ''], ['top', 'header', 'Lage'], ['goods', 'section', 'Vorräte'], ['left', 'aside', 'Ziele und Neuigkeiten'], ['nav', 'nav', 'Fenster'], ['side', 'section', 'Auswahl'], ['build', 'section', 'Baumenü'], ['hint', 'div', ''], ['toast', 'div', ''], ['title', 'main', '']] as const) {
      const e = document.createElement(tag); e.id = id; if (label) e.setAttribute('aria-label', label); this.el[id] = e; root.append(e);
    }
    this.el.toast.setAttribute('role', 'status');
    this.dialog = h('dialog', null); root.append(this.dialog);
    this.dialog.addEventListener('cancel', (e) => { e.preventDefault(); if (this.win) this.open(null); });
    setLocked((why) => this.toast(why + '.', 'warnung'));
    this.view.setQuality(this.settings.quality); this.view.life.setEnabled(this.settings.life);
    this.sound.set(this.settings.sound);
    this.toTitle();
    this.input(canvas);
    addEventListener('resize', () => this.view.resize());
    addEventListener('pagehide', () => { if (!this.title && !this.s.over) save('auto', this.s); });
    requestAnimationFrame((t) => { this.last = t; this.loop(t); });
  }

  // ---------- Partie ----------
  toTitle() {
    if (!this.title && this.s && !this.s.over) save('auto', this.s);
    this.title = true; this.reset(newGame(1931)); this.speed = 1;
    this.view.cam.dist = 74; this.paint();
  }
  start(seed = Math.floor(Math.random() * 90000) + 10000) { this.title = false; this.reset(newGame(seed)); this.speed = 1; this.sound.start(); save('auto', this.s); this.paint(); this.view.canvas.focus(); }
  loadFrom(n: Slot) {
    const r = load(n);
    if (!r.ok) { this.toast(r.reason, 'warnung'); return; }
    this.title = false; this.reset(r.state); this.speed = 0; this.sound.start(); this.paint(); this.toast('Geladen. Die Zeit steht, Leertaste lässt sie laufen.');
  }
  saveTo(n: Slot) { this.confirm = ''; this.toast(save(n, this.s) ? 'Gespeichert.' : 'Speichern ist nicht möglich: Der Browser erlaubt es nicht.', 'gut'); this.paint(); }
  private reset(s: GameState) {
    this.s = s; this.win = null; this.buildKind = null; this.selected = null; this.parcels = false; this.parcel = null; this.order = emptyOrder(); this.draft = null; this.mini = null;
    this.confirm = ''; this.fresh = []; this.unread = 0; this.newsSeen = s.news[s.news.length - 1] ?? null; this.acc = 0; this.labelKey = '';
    this.view.setGhost(s, null); this.view.setMarker(s, null); this.view.selectedParcel = null; this.view.overlay = 0;
    this.view.load(s); this.view.resize();
  }
  setLife(v: boolean) { this.settings.life = v; saveSettings(this.settings); this.view.life.setEnabled(v); this.paint(); }
  setQuality(q: Quality) { this.settings.quality = q; saveSettings(this.settings); this.view.setQuality(q); this.paint(); }
  setSound(on: boolean) { this.settings.sound = on; saveSettings(this.settings); this.sound.set(on); this.paint(); }
  setSpeed(v: number) { if (this.speed) this.lastSpeed = this.speed; this.speed = v; this.paint(); }

  // ---------- Handeln ----------
  act(r: Result, cue: Cue = 'klick'): boolean {
    if (!r.ok) { this.toast(r.reason + '.', 'warnung'); return false; }
    this.sound.play(cue); this.confirm = ''; this.paint(); return true;
  }
  ask(key: string): boolean { if (this.confirm === key) { this.confirm = ''; return true; } this.confirm = key; this.paint(); return false; }
  toast(text: string, kind = 'info') {
    const e = h('div', { class: 'toast ' + kind }, text);
    // Über einem offenen Dialog muss die Meldung im Dialog liegen, sonst verdeckt er sie
    (this.dialog.open ? this.dialog : this.el.toast).append(e);
    e.classList.add('toast'); setTimeout(() => e.remove(), 3800);
  }
  open(w: Win | null) { this.win = w; this.confirm = ''; this.draft = null; if (w) { this.stopBuild(); if (w === 'meldung') this.unread = 0; if (w === 'handel') this.order = emptyOrder(); } this.sound.play('klick'); this.paint(); }
  toggleParcels() { this.parcels = !this.parcels; this.parcel = null; this.selected = null; this.stopBuild(); this.sound.play('klick'); this.paint(); }
  deselect() { this.selected = null; this.parcel = null; this.confirm = ''; this.paint(); }
  jump(x: number, z: number) { this.view.focus(x, z, Math.min(this.view.cam.dist, 46)); }
  recent() { const now = performance.now(); return this.fresh.filter((f) => f.until > now).slice(-4).map((f) => f.n); }
  startBuild(k: BuildingKind) {
    if (this.buildKind === k) { this.stopBuild(); this.paint(); return; }
    this.buildKind = k; this.selected = null; this.parcel = null; this.parcels = !!BUILDINGS[k].deposit;
    // Startvorschlag nahe der Bildmitte, damit Bauen auch ohne Zeiger geht
    const n = BUILDINGS[k].size, cx = this.view.cam.x / 2 + N / 2, cz = this.view.cam.z / 2 + N / 2;
    this.spot = findSpot(this.s, k, cx - n / 2, cz - n / 2, 40, 'player') ?? { x: Math.round(cx), z: Math.round(cz) };
    this.sound.play('klick'); this.paint();
  }
  stopBuild() { if (this.buildKind) { if (BUILDINGS[this.buildKind].deposit) this.parcels = false; this.buildKind = null; this.view.setGhost(this.s, null); } }
  private place() {
    const k = this.buildKind, p = this.spot;
    if (!k || !p) return;
    if (this.act(build(this.s, k, p.x, p.z), 'bau')) {
      if (k === 'bohrturm') { this.stopBuild(); this.selected = this.s.buildings[this.s.buildings.length - 1].id; }
      else if (!checkAfford(this.s, k).ok) this.stopBuild();
      this.paint();
    }
  }
  startDrill(id: number) {
    const b = this.s.buildings.find((q) => q.id === id);
    if (!b) return;
    this.mini = { game: new Drill(hasOil(this.s, b), has(this.s, 'rotation')), end: (q: number | null) => {
      const r = finishDrill(this.s, id, q);
      if (this.act(r, r.dry ? 'warnung' : 'erfolg')) this.toast(r.dry ? 'Trocken! Der Turm wird abgebaut, die Hälfte der Kosten kommt zurück.' : `Das Öl fließt. Fördermenge ${Math.round((this.s.buildings.find((x) => x.id === id)?.drill ?? 1) * 100)} %.`, r.dry ? 'warnung' : 'gut');
    } };
    this.paint();
  }
  startFire() { this.mini = { game: new Fire(has(this.s, 'loeschschaum')), end: (r: boolean | null) => this.endFire(r) }; this.paint(); }
  endFire(saved: boolean | null) { const r = finishFire(this.s, saved); if (this.act(r, r.saved ? 'erfolg' : 'warnung')) this.toast(r.saved ? 'Der Betrieb ist gerettet.' : 'Der Betrieb hat Schaden genommen.', r.saved ? 'gut' : 'warnung'); }
  private endMini(r: unknown) { const m = this.mini; this.mini = null; if (m) m.end(r as never); this.paint(); }

  // ---------- Zeit ----------
  private loop(t: number) {
    requestAnimationFrame((n) => this.loop(n));
    const dt = Math.min(0.1, (t - this.last) / 1000); this.last = t;
    const s = this.s, halted = this.title || !!this.win || !!this.mini || s.pending.length > 0 || (s.over && !s.won);
    if (!halted && this.speed) {
      this.acc += (dt * this.speed) / DAY_SECONDS;
      while (this.acc >= 1) { this.acc--; this.day(); if (s.pending.length) { this.acc = 0; break; } }
    }
    if (this.title && !this.calm.matches) this.view.cam.yaw += dt * 0.025;
    this.auctionClock(dt);
    this.moveKeys(dt);
    this.view.overlay = this.parcels ? 1 : 0; this.view.selectedParcel = this.parcel;
    this.ghost();
    this.view.render(s, dt, halted || !this.speed ? this.acc : this.acc);
    this.placeLabels();
    if (this.mini) this.miniFrame(dt);
    else if (t - this.lastPaint > 220) this.paint();
  }
  private day() {
    const s = this.s;
    if (!tick(s)) return;
    if (s.day % DAYS_PER_SEASON === 0 && !s.over) save('auto', s);
    if (s.pending.length) { this.stopBuild(); this.win = null; this.bid = 1.6; this.sound.play(s.pending[0].type === 'fire' || s.pending[0].type === 'encounter' ? 'warnung' : s.pending[0].type === 'end' && s.won ? 'erfolg' : 'hammer'); }
  }
  private collectNews() {
    const list = this.s.news, i = this.newsSeen ? list.lastIndexOf(this.newsSeen) : -1, neu = list.slice(i + 1);
    if (!neu.length) return;
    this.newsSeen = list[list.length - 1];
    const until = performance.now() + 9000;
    for (const n of neu) this.fresh.push({ n, until });
    this.fresh = this.fresh.slice(-8);
    if (this.win !== 'meldung') this.unread += neu.length;
    if (!this.title && neu.some((n) => n.kind === 'warnung')) this.sound.play('warnung');
  }
  private auctionClock(dt: number) {
    const a = this.s.auction;
    if (this.title || this.s.pending[0]?.type !== 'auction' || !a || a.done || this.win) return;
    this.bid -= dt;
    if (this.bid > 0) return;
    this.bid = 1.25;
    const n = a.strikes; auctionStep(this.s); this.sound.play(a.strikes > n ? 'hammer' : 'klick'); this.paint();
  }

  // ---------- Zeichnen der Oberfläche ----------
  paint() {
    this.lastPaint = performance.now();
    const e = this.el, s = this.s, off = this.title;
    document.body.classList.toggle('title', off);
    if (!off) this.collectNews();
    swap(e.title, off && this.titleView());
    swap(e.top, !off && topBar(this)); swap(e.goods, !off && goodsBar(this)); swap(e.nav, !off && nav(this)); swap(e.build, !off && buildMenu(this));
    swap(e.left, !off && [goalCard(this), h('div', { class: 'ticker', 'aria-live': 'polite', 'data-key': 'ticker' }, ticker(this))]);
    swap(e.side, !off && !this.buildKind && sidePanel(this));
    this.hint();
    const b = this.selected !== null && !this.parcels ? s.buildings.find((q) => q.id === this.selected) ?? null : null;
    if (this.selected !== null && !b && !this.parcels) this.selected = null;
    this.view.setMarker(s, b);
    this.paintDialog();
    this.makeLabels();
  }
  private paintDialog() {
    const p = this.title ? undefined : this.s.pending[0];
    const key = this.mini ? 'mini' : p ? p.type : this.win ? 'w:' + this.win : '';
    const d = this.dialog;
    if (!key) { if (d.open) { d.close(); this.view.canvas.focus({ preventScroll: true }); } this.shown = ''; d.replaceChildren(); return; }
    const fresh = key !== this.shown;
    if (fresh) { d.replaceChildren(); d.append(h('div', { class: 'win' })); this.shown = key; d.className = key.replace(':', '-'); if (p) this.draft = null; }
    const host = d.firstElementChild as HTMLElement;
    swap(host, this.mini ? this.miniView() : p ? decision(this, p) : windowContent(this, this.win!));
    if (!d.open) d.showModal();
    if (fresh) (d.querySelector<HTMLElement>('.main:not([aria-disabled])') ?? d.querySelector<HTMLElement>('h2'))?.focus({ preventScroll: true });
  }
  private miniView() {
    const g = this.mini!.game;
    return [h('header', null, h('div', null, h('h2', { tabindex: -1 }, g.title), h('small', null, g.text))),
      h('div', { class: 'body mini' }, h('canvas', { width: MW * 2, height: MH * 2, role: 'img', 'aria-label': g.title }), h('p', { class: 'sum' }, h('b', { id: 'ministatus' }, g.status()), btn(g.skip, () => this.endMini(null), { key: 'skip' })),
        h('div', { class: 'pads' }, [['◀', 'left', 'Links'], ['▲', 'up', 'Hoch'], ['▼', 'down', 'Runter'], ['▶', 'right', 'Rechts']].filter(([, k]) => g instanceof Fire || k === 'left' || k === 'right').map(([t, k, n]) => h('button', { type: 'button', 'data-hold': k, 'aria-label': n }, t))))];
  }
  private hold = ''; private miniPointer: { x: number; y: number } | null = null;
  private miniFrame(dt: number) {
    const c = this.dialog.querySelector('canvas'), g = this.mini!.game;
    if (!c) return;
    const k = this.keys, on = (...n: string[]) => n.some((x) => k.has(x));
    const i: Input = { dir: (on('arrowright', 'd') || this.hold === 'right' ? 1 : 0) - (on('arrowleft', 'a') || this.hold === 'left' ? 1 : 0), vert: (on('arrowdown', 's') || this.hold === 'down' ? 1 : 0) - (on('arrowup', 'w') || this.hold === 'up' ? 1 : 0), px: null, py: null };
    if (i.dir || i.vert) this.miniPointer = null;
    if (this.miniPointer) { const r = c.getBoundingClientRect(); i.px = ((this.miniPointer.x - r.left) / r.width) * MW; i.py = ((this.miniPointer.y - r.top) / r.height) * MH; }
    const x = c.getContext('2d')!; x.setTransform(2, 0, 0, 2, 0, 0);
    g.frame(x, dt, i);
    if (g instanceof Fire && Math.random() < dt * 5) this.sound.play('wasser');
    const st = this.dialog.querySelector('#ministatus'); if (st && st.textContent !== g.status()) st.textContent = g.status();
    if (g.result !== null) { this.miniPointer = null; this.endMini(g.result); }
  }
  private hint() {
    const k = this.buildKind, p = this.spot;
    if (this.title || !k) { swap(this.el.hint); return; }
    const c = p ? checkSite(this.s, k, p.x, p.z) : null;
    swap(this.el.hint, h('div', { class: 'hint' }, h('b', null, BUILDINGS[k].name), h('span', { class: c?.ok ? 'met' : 'why' }, c ? (c.ok ? 'Hier passt es.' : c.reason + '.') : 'Zeige auf einen Bauplatz.'), btn('Hier bauen', () => this.place(), { cls: 'main', why: c && !c.ok ? c.reason : null }), btn('Fertig', () => { this.stopBuild(); this.paint(); })));
  }
  private ghost() { const k = this.buildKind, p = this.spot; if (k && p && !this.title) this.view.setGhost(this.s, k, p.x, p.z, checkSite(this.s, k, p.x, p.z).ok); }
  private titleView() {
    const auto = info('auto'), any = SLOTS.some((n) => n !== 'auto' && info(n));
    return h('div', { class: 'start' }, h('h1', null, GAME_NAME), h('p', { class: 'tag' }, GAME_TAGLINE), h('div', { class: 'stackb' },
      auto && btn(['Weiterspielen', h('small', null, auto)], () => this.loadFrom('auto'), { cls: 'main', key: 'weiter' }), btn('Neues Spiel', () => { if (!auto || this.ask('neu')) this.start(); }, { cls: auto ? '' : 'main', key: 'neu' }), this.confirm === 'neu' && h('p', { class: 'info' }, 'Das überschreibt den automatischen Stand. Nochmals klicken zum Bestätigen.'), any && h('details', { 'data-key': 'laden' }, h('summary', null, 'Spielstand laden'), slots(this, false)),
      h('details', { 'data-key': 'einst' }, h('summary', null, 'Einstellungen'), settingsView(this)), btn('So spielst du', () => this.open('hilfe'), { cls: 'quiet' }), btn('Lizenzen', () => this.open('lizenzen'), { cls: 'quiet' })));
  }

  // ---------- Beschriftungen auf der Karte ----------
  private makeLabels() {
    const s = this.s, w = getWorld(s.seed);
    const bad = this.title ? [] : s.buildings.filter(severe);
    const key = this.title ? 't' : [this.parcels, this.parcel, s.rev, Math.floor(s.sea * 2), bad.map((b) => b.id + b.block!).join(), this.parcels && s.parcels.map((p) => (p.owner ?? '-') + Object.values(p.known).join('')).join()].join('|');
    if (key === this.labelKey) return;
    this.labelKey = key; this.labels = [];
    const add = (el: HTMLElement, x: number, z: number, lift: number, p?: [number, number, number]) => this.labels.push({ el, x, z, lift, w: p });
    if (!this.title) {
      add(h('div', { class: 'lb place' }, 'Alter Hafen', h('small', null, 'seit 1928 trocken')), OLD_HARBOR.x, OLD_HARBOR.z, 5);
      add(h('div', { class: 'lb place' }, 'Der Große Damm'), 0, 0, 0, [0, 12, this.view.damZ]);
      for (const b of bad) { const n = BUILDINGS[b.kind].size; add(btn(icon(b.block === 'Bohrung steht aus' ? GOOD_ICON.oel : ICON.warn), () => { this.stopBuild(); this.parcels = false; this.parcel = null; this.selected = b.id; this.paint(); }, { cls: 'lb badge', name: `${BUILDINGS[b.kind].name}: ${b.block}`, title: `${BUILDINGS[b.kind].name}: ${b.block}` }), b.x + n / 2, b.z + n / 2, 4.2); }
      if (this.parcels) w.parcels.forEach((p) => {
        const q = s.parcels[p.id], dry = dryFraction(w, p.id, s.sea);
        add(h('div', { class: `lb plot o-${q.owner ?? 'frei'}${dry < 0.45 && !q.owner ? ' wet' : ''}${this.parcel === p.id ? ' on' : ''}` }, h('b', null, p.id + 1), DEPOSITS.filter(([d]) => q.known[d] !== 'keine').map(([d, , g]) => h('span', null, icon(GOOD_ICON[g]), q.known[d] === 'vermutet' && '?'))), p.cx, p.cz, 0.6);
      });
    }
    this.el.labels.replaceChildren(...this.labels.map((l) => l.el));
  }
  private placeLabels() {
    for (const l of this.labels) {
      const p = l.w ? this.view.projectPoint(...l.w) : this.view.project(l.x, l.z, l.lift);
      l.el.style.display = p.visible ? '' : 'none';
      if (p.visible) l.el.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) translate(-50%,-50%)`;
    }
  }

  // ---------- Eingabe ----------
  private aim(hit: Hit | null) { if (hit && this.buildKind) { const n = BUILDINGS[this.buildKind].size; this.spot = { x: Math.round(hit.tx - n / 2), z: Math.round(hit.tz - n / 2) }; } }
  private click(x: number, y: number, touch: boolean) {
    if (this.title) return;
    const hit = this.view.pick(x, y, this.s);
    if (this.buildKind) { this.aim(hit); this.hint(); if (!touch && hit) this.place(); return; }
    this.confirm = '';
    if (this.parcels) { const p = hit && hit.tx >= 0 && hit.tz >= 0 && hit.tx < N && hit.tz < N ? getWorld(this.s.seed).parcelOf[Math.floor(hit.tz) * N + Math.floor(hit.tx)] : -1; this.parcel = p >= 0 ? p : null; this.selected = null; }
    else this.selected = hit?.building ?? null;
    this.sound.play('klick'); this.paint();
  }
  private input(c: HTMLCanvasElement) {
    const down = new Map<number, { x: number; y: number }>(); let moved = 0, button = 0;
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    c.addEventListener('pointerdown', (e) => { c.setPointerCapture(e.pointerId); if (!down.size) { moved = 0; button = e.button; } else moved = 99; down.set(e.pointerId, { x: e.clientX, y: e.clientY }); });
    c.addEventListener('pointermove', (e) => {
      this.pointer = { x: e.clientX, y: e.clientY };
      const p = down.get(e.pointerId);
      if (!p) { if (this.buildKind && e.pointerType !== 'touch') { this.aim(this.view.pick(e.clientX, e.clientY, this.s)); this.hint(); } return; }
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      if (down.size === 1) { moved += Math.abs(dx) + Math.abs(dy); if (moved > 6 && !this.title) { if (button === 0 && !e.shiftKey) this.view.pan(dx, dy); else this.view.rotate(dx * 0.006, dy * 0.004); } }
      else if (down.size === 2 && !this.title) {
        const o = [...down.entries()].find(([id]) => id !== e.pointerId)![1], a = Math.hypot(p.x - o.x, p.y - o.y), b = Math.hypot(e.clientX - o.x, e.clientY - o.y);
        if (a > 8 && b > 8) this.view.zoom(a / b);
        let t = Math.atan2(e.clientY - o.y, e.clientX - o.x) - Math.atan2(p.y - o.y, p.x - o.x); if (t > Math.PI) t -= 6.2832; if (t < -Math.PI) t += 6.2832;
        this.view.rotate(-t); this.view.pan(dx / 2, dy / 2);
      }
      down.set(e.pointerId, { x: e.clientX, y: e.clientY });
    });
    const up = (e: PointerEvent) => { if (!down.delete(e.pointerId) || down.size || e.type === 'pointercancel' || moved > 6) return; if (button === 0) this.click(e.clientX, e.clientY, e.pointerType === 'touch'); else if (button === 2 && this.buildKind) { this.stopBuild(); this.paint(); } };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    c.addEventListener('wheel', (e) => { e.preventDefault(); if (!this.title) this.view.zoom(Math.exp(Math.max(-90, Math.min(90, e.deltaY * (e.deltaMode ? 30 : 1))) * 0.0016)); }, { passive: false });
    this.dialog.addEventListener('pointermove', (e) => { if (this.mini) this.miniPointer = { x: e.clientX, y: e.clientY }; });
    this.dialog.addEventListener('pointerdown', (e) => { const k = (e.target as HTMLElement).dataset?.hold; if (k) { this.hold = k; this.miniPointer = null; } else if (this.mini) this.miniPointer = { x: e.clientX, y: e.clientY }; });
    addEventListener('pointerup', () => { this.hold = ''; });
    // Nach einem Mausklick soll die Leertaste wieder die Pause steuern
    document.addEventListener('click', (e) => { this.sound.start(); if (e.detail > 0 && !this.dialog.open && document.activeElement instanceof HTMLButtonElement) this.view.canvas.focus({ preventScroll: true }); });
    addEventListener('blur', () => this.keys.clear());
    addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    addEventListener('keydown', (e) => this.key(e));
  }
  private key(e: KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase(), t = e.target as HTMLElement, field = t instanceof HTMLInputElement || t instanceof HTMLSelectElement;
    if (!field) this.keys.add(k);
    if (this.mini) { if (k.startsWith('arrow')) e.preventDefault(); return; }
    if (this.dialog.open || this.title || field) return;
    const onButton = t instanceof HTMLButtonElement || t.tagName === 'SUMMARY';
    if (k === ' ' && !onButton) { e.preventDefault(); this.setSpeed(this.speed ? 0 : this.lastSpeed); }
    else if (k === '1' || k === '2' || k === '3') this.setSpeed([1, 2, 4][+k - 1]);
    else if (k === 'p') this.toggleParcels();
    else if (k === 'enter' && !onButton && this.buildKind) this.place();
    else if (k === 'escape') { if (this.buildKind) { this.stopBuild(); this.paint(); } else if (this.selected !== null || this.parcel !== null) this.deselect(); else if (this.parcels) this.toggleParcels(); else this.open('menue'); }
    else if (k.startsWith('arrow')) e.preventDefault();
  }
  private moveKeys(dt: number) {
    if (this.dialog.open || this.title) return;
    const k = this.keys, v = 620 * dt, on = (...n: string[]) => (n.some((x) => k.has(x)) ? 1 : 0);
    const dx = on('arrowleft', 'a') - on('arrowright', 'd'), dy = on('arrowup', 'w') - on('arrowdown', 's');
    if (dx || dy) {
      this.view.pan(dx * v, dy * v);
      // Der Bauplatz wandert mit der Karte, wenn kein Zeiger im Spiel ist
      if (this.buildKind) { const r = this.view.canvas.getBoundingClientRect(); this.aim(this.view.pick(this.pointer?.x ?? r.width / 2, this.pointer?.y ?? r.height / 2, this.s)); this.hint(); }
    }
    const q = on('q') - on('e'); if (q) this.view.rotate(q * dt * 1.3);
    const z = on('-') - on('+', '='); if (z) this.view.zoom(Math.exp(z * dt * 1.2));
  }
}
