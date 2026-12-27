/** Bohrung und Löscheinsatz. Beide dauern höchstens 60 Sekunden (Spec 005, SC-003). */
export interface Input { dir: number; vert: number; px: number | null; py: number | null }
export interface Mini<T> { title: string; text: string; skip: string; result: T | null; frame(c: CanvasRenderingContext2D, dt: number, i: Input): void; status(): string }
export const MW = 760, MH = 430;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

// ---------- Bohrung ----------
export class Drill implements Mini<number> {
  title = 'Bohrung lenken';
  text = 'Führe den Bohrkopf mit den Pfeiltasten, A und D oder dem Zeiger zum Ölfeld. Weiche den Felsen aus: Jeder Treffer kostet Gestänge.';
  skip = 'Vorarbeiter bohren lassen';
  result: number | null = null;
  private x = MW / 2; private y = 62; private a = 0; private t = 0; private wait = 0;
  private path: [number, number][] = [[MW / 2, 62]];
  private rods: number; private max: number;
  private rocks: { x: number; y: number; r: number; s: number }[] = [];
  private oil: { x: number; y: number; w: number };
  private shake = 0; private msg = '';
  constructor(readonly hasOil: boolean, longRods: boolean, rnd: () => number = Math.random) {
    this.max = this.rods = longRods ? 640 : 500;
    this.oil = { x: 130 + rnd() * (MW - 260), y: 372, w: 78 };
    for (let k = 0; k < 400 && this.rocks.length < 17; k++) {
      const r = 14 + rnd() * 21, x = rnd() * MW, y = 125 + rnd() * 195;
      if (this.rocks.every((o) => Math.hypot(o.x - x, o.y - y) > o.r + r + 30)) this.rocks.push({ x, y, r, s: rnd() * 9 });
    }
  }
  status() { return this.msg || `Gestänge ${Math.max(0, Math.round(this.rods / 5))} m`; }
  frame(c: CanvasRenderingContext2D, dt: number, i: Input) {
    this.t += dt;
    if (this.wait > 0) { this.wait -= dt; if (this.wait <= 0) this.result = this.end; }
    else this.move(dt, i);
    this.draw(c);
  }
  private end = 0;
  private finish(q: number, msg: string) { this.end = q; this.msg = msg; this.wait = 1.8; }
  private move(dt: number, i: Input) {
    const want = i.dir ? i.dir : i.px !== null ? clamp((i.px - this.x) / 60, -1, 1) : 0;
    const turn = i.dir || i.px !== null ? want * 1.05 : this.a * 0.6;
    this.a += (turn - this.a) * Math.min(1, dt * 3.2);
    const v = 27, dx = Math.sin(this.a) * v * dt, dy = Math.cos(this.a) * v * dt;
    this.x = clamp(this.x + dx, 10, MW - 10); this.y += dy;
    this.rods -= Math.hypot(dx, dy);
    this.shake = Math.max(0, this.shake - dt * 3);
    for (const r of this.rocks) {
      const d = Math.hypot(this.x - r.x, this.y - r.y);
      if (d < r.r + 6) {
        const nx = (this.x - r.x) / d || 1;
        this.x = clamp(r.x + ((this.x - r.x) / d) * (r.r + 8), 10, MW - 10); this.y = r.y + ((this.y - r.y) / d) * (r.r + 8);
        this.x = clamp(this.x + Math.sign(nx) * 5, 10, MW - 10); this.a = Math.sign(nx) * 0.95;
        if (this.shake <= 0) this.rods -= 26;
        this.shake = 1;
      }
    }
    const last = this.path[this.path.length - 1];
    if (Math.hypot(last[0] - this.x, last[1] - this.y) > 5) this.path.push([this.x, this.y]);
    const off = Math.abs(this.x - this.oil.x) / this.oil.w;
    if (this.y > this.oil.y - 14 && off < 1 && this.hasOil) this.finish(clamp(0.45 + 0.35 * (1 - off) + 0.35 * (this.rods / (this.max - 310)), 0.3, 1), off < 0.35 ? 'Volltreffer! Das Öl steigt.' : 'Öl gefunden!');
    else if (this.y > MH - 16) this.finish(0.12, this.hasOil ? 'Knapp vorbei. Es sickert nur ein wenig.' : 'Nichts als Sand.');
    else if (this.rods <= 0) this.finish(0.12, this.hasOil ? 'Gestänge zu Ende. Ein kleiner Zufluss bleibt.' : 'Gestänge zu Ende, kein Öl.');
  }
  private draw(c: CanvasRenderingContext2D) {
    const j = this.shake > 0 ? Math.sin(this.t * 60) * this.shake * 2.5 : 0;
    c.save(); c.translate(j, 0);
    const sky = c.createLinearGradient(0, 0, 0, 62); sky.addColorStop(0, '#5f9dbb'); sky.addColorStop(1, '#d8e3df');
    c.fillStyle = sky; c.fillRect(-9, 0, MW + 18, 62);
    ['#a98d5e', '#8d7048', '#76583a', '#5f4530', '#4b3728', '#3a2c22'].forEach((f, k) => {
      c.fillStyle = f; c.beginPath(); c.moveTo(-9, MH);
      for (let x = -9; x <= MW + 18; x += 18) c.lineTo(x, (k ? 62 + k * 62 : 58) + Math.sin(x * 0.012 + k * 2.1) * (k ? 11 : 2) + Math.sin(x * 0.041 + k) * (k ? 4 : 1));
      c.lineTo(MW + 18, MH); c.fill();
    });
    c.fillStyle = 'rgba(255,240,210,.07)';
    for (let k = 0; k < 220; k++) c.fillRect((k * 97.3) % MW, 68 + ((k * 53.7) % (MH - 70)), 2 + (k % 3), 1.5);
    // Echo: zeigt die Lagerstätte schwach und pulsierend
    const near = clamp(1 - Math.abs(this.y - this.oil.y) / 330, 0.25, 1), pulse = 0.55 + Math.sin(this.t * 2.6) * 0.3;
    const show = this.hasOil ? near * pulse : clamp(near * pulse * (1 - (this.y - 62) / 250), 0, 1);
    c.save(); c.globalAlpha = show; c.strokeStyle = '#f2c867'; c.setLineDash([7, 6]); c.lineWidth = 2; c.beginPath(); c.ellipse(this.oil.x, this.oil.y + 12, this.oil.w, 25, 0, 0, 7); c.stroke();
    c.fillStyle = 'rgba(12,12,14,.75)'; c.fill(); c.restore();
    for (const r of this.rocks) {
      c.beginPath();
      for (let k = 0; k < 11; k++) { const a = (k / 11) * 6.283, q = r.r * (0.88 + 0.16 * Math.sin(r.s * 7 + k * 2.3)); c.lineTo(r.x + Math.cos(a) * q, r.y + Math.sin(a) * q); }
      c.closePath(); const g = c.createRadialGradient(r.x - r.r * 0.4, r.y - r.r * 0.5, 2, r.x, r.y, r.r * 1.1); g.addColorStop(0, '#b9b3a6'); g.addColorStop(1, '#5e5a54'); c.fillStyle = g; c.fill(); c.strokeStyle = 'rgba(20,16,12,.5)'; c.lineWidth = 1.5; c.stroke();
    }
    c.lineCap = 'round'; c.lineJoin = 'round';
    for (const [w, f] of [[8, '#1b1712'], [3.5, '#d2b06a']] as const) { c.strokeStyle = f; c.lineWidth = w; c.beginPath(); this.path.forEach(([x, y], k) => (k ? c.lineTo(x, y) : c.moveTo(x, y))); c.lineTo(this.x, this.y); c.stroke(); }
    c.save(); c.translate(this.x, this.y); c.rotate(-this.a); c.fillStyle = '#e8edf0'; c.beginPath(); c.moveTo(-8, -7); c.lineTo(8, -7); c.lineTo(5 + Math.sin(this.t * 30) * 2, 4); c.lineTo(0, 12); c.lineTo(-5 - Math.sin(this.t * 30) * 2, 4); c.fill(); c.restore();
    c.strokeStyle = '#4d3826'; c.lineWidth = 3; c.beginPath(); for (const q of [-1, 1]) { c.moveTo(MW / 2 + q * 17, 60); c.lineTo(MW / 2 + q * 4, 6); } for (let k = 0; k < 4; k++) { const w = 17 - k * 3.3, y = 60 - k * 13.5; c.moveTo(MW / 2 - w, y); c.lineTo(MW / 2 + w - 3, y - 13); c.moveTo(MW / 2 + w, y); c.lineTo(MW / 2 - w + 3, y - 13); } c.lineWidth = 2; c.stroke();
    c.restore();
    c.fillStyle = 'rgba(10,32,40,.85)'; c.fillRect(14, 14, 190, 16); c.fillStyle = this.rods < this.max * 0.25 ? '#e8745a' : '#d2b06a'; c.fillRect(16, 16, 186 * clamp(this.rods / this.max, 0, 1), 12);
    if (this.msg) banner(c, this.msg);
  }
}

// ---------- Löscheinsatz ----------
export class Fire implements Mini<boolean> {
  title = 'Feuer!';
  text = 'Richte den Wasserstrahl mit dem Zeiger oder den Pfeiltasten auf die Flammen, bis alle erloschen sind.';
  skip = 'Der Feuerwehr überlassen';
  result: boolean | null = null;
  private ax = MW / 2; private ay = 190; private t = 0; private wait = 0; private msg = ''; private end = false; private left = 40;
  private flames: { x: number; y: number; h: number; p: number }[] = [];
  private drops: { x: number; y: number; vx: number; vy: number; l: number }[] = [];
  private spots: [number, number][] = [[210, 330], [265, 262], [318, 330], [372, 205], [372, 300], [432, 330], [490, 255], [548, 330], [590, 285]];
  constructor(private strong: boolean, private rnd: () => number = Math.random) {
    for (const k of [1, 3, 4, 6, 7]) this.flames.push({ x: this.spots[k][0], y: this.spots[k][1], h: 0.55 + rnd() * 0.35, p: rnd() * 9 });
  }
  status() { return this.msg || `Noch ${Math.ceil(this.left)} Sekunden, ${this.flames.length} Brandherde`; }
  get spraying() { return !this.wait; }
  frame(c: CanvasRenderingContext2D, dt: number, i: Input) {
    this.t += dt;
    if (this.wait > 0) { this.wait -= dt; if (this.wait <= 0) this.result = this.end; }
    else this.step(dt, i);
    this.draw(c);
  }
  private step(dt: number, i: Input) {
    if (i.dir || i.vert) { this.ax += i.dir * 330 * dt; this.ay += i.vert * 260 * dt; }
    else if (i.px !== null && i.py !== null) { this.ax += (i.px - this.ax) * Math.min(1, dt * 9); this.ay += (i.py - this.ay) * Math.min(1, dt * 9); }
    this.ax = clamp(this.ax, 120, MW - 60); this.ay = clamp(this.ay, 90, 370);
    this.left -= dt;
    const T = 0.62, sx = 70, sy = 372;
    for (let k = 0; k < 5; k++) this.drops.push({ x: sx, y: sy, vx: (this.ax - sx) / T + (this.rnd() - 0.5) * 46, vy: (this.ay - sy) / T - 260 * T + (this.rnd() - 0.5) * 46, l: T * (1.02 + this.rnd() * 0.1) });
    for (const f of this.flames) {
      const d = Math.hypot(f.x - this.ax, f.y - 16 * f.h - this.ay);
      f.h += (d < 48 ? -(this.strong ? 0.98 : 0.72) * (1 - (d / 48) * 0.5) : 0.045) * dt;
      f.h = Math.min(1.35, f.h);
    }
    this.flames = this.flames.filter((f) => f.h > 0.08);
    if (this.flames.length && this.flames.length < 8 && this.rnd() < dt * 0.1 * this.flames.reduce((a, f) => a + f.h, 0) * 0.5) {
      const free = this.spots.filter(([x, y]) => !this.flames.some((f) => f.x === x && f.y === y));
      if (free.length) { const [x, y] = free[Math.floor(this.rnd() * free.length)]; this.flames.push({ x, y, h: 0.3, p: this.rnd() * 9 }); }
    }
    if (!this.flames.length) { this.end = true; this.msg = 'Gelöscht! Der Betrieb ist gerettet.'; this.wait = 1.8; }
    else if (this.left <= 0) { this.end = false; this.msg = 'Zu spät, das Feuer war schneller.'; this.wait = 1.8; }
  }
  private draw(c: CanvasRenderingContext2D) {
    const g = c.createLinearGradient(0, 0, 0, MH); g.addColorStop(0, '#17303c'); g.addColorStop(0.6, '#7a4b3a'); g.addColorStop(0.86, '#c98a52'); c.fillStyle = g; c.fillRect(0, 0, MW, MH);
    c.fillStyle = '#3b2f25'; c.fillRect(0, 372, MW, 58); c.fillStyle = 'rgba(255,200,120,.10)'; c.fillRect(0, 372, MW, 5);
    c.fillStyle = '#2a2320'; c.fillRect(180, 262, 100, 112); c.fillStyle = '#5e3527'; c.fillRect(186, 268, 88, 106); c.fillStyle = '#3a3331'; c.beginPath(); c.moveTo(172, 268); c.lineTo(230, 226); c.lineTo(288, 268); c.fill();
    c.fillStyle = '#e9b765'; for (const x of [200, 236]) c.fillRect(x, 296, 20, 26);
    c.strokeStyle = '#8b6a45'; c.lineWidth = 7; c.beginPath(); c.moveTo(305, 374); c.lineTo(357, 96); c.moveTo(440, 374); c.lineTo(388, 96); c.stroke(); c.lineWidth = 4;
    for (let k = 0; k < 5; k++) { const a = k / 5, b = (k + 1) / 5, y = 374 - a * 278, z = 374 - b * 278, l = 305 + a * 52, r = 440 - a * 52, m = 305 + b * 52, n = 440 - b * 52; c.beginPath(); c.moveTo(l, y); c.lineTo(n, z); c.moveTo(r, y); c.lineTo(m, z); c.moveTo(l, y); c.lineTo(r, y); c.stroke(); }
    c.fillStyle = '#6f5338'; c.fillRect(346, 82, 54, 16);
    for (const [x, w, t] of [[462, 62, 268], [532, 90, 292]]) { const m = c.createLinearGradient(x, 0, x + w, 0); m.addColorStop(0, '#5d6a70'); m.addColorStop(0.35, '#b7c2c4'); m.addColorStop(1, '#434e54'); c.fillStyle = m; c.fillRect(x, t, w, 374 - t); c.beginPath(); c.ellipse(x + w / 2, t, w / 2, 9, 0, 0, 7); c.fill(); }
    c.save(); c.globalCompositeOperation = 'lighter';
    for (const f of this.flames) for (let k = 0; k < 7; k++) {
      const w = Math.sin(this.t * (7 + k) + f.p + k), s = f.h * (30 - k * 3), y = f.y - k * 13 * f.h, x = f.x + w * 5 * f.h + Math.sin(k * 2.4 + f.p) * 7;
      const r = c.createRadialGradient(x, y, 1, x, y, s); r.addColorStop(0, `rgba(255,${220 - k * 22},${130 - k * 16},.62)`); r.addColorStop(0.5, `rgba(255,${130 - k * 10},30,.3)`); r.addColorStop(1, 'rgba(180,30,0,0)'); c.fillStyle = r; c.beginPath(); c.arc(x, y, s, 0, 7); c.fill();
    }
    c.restore();
    c.fillStyle = 'rgba(190,228,240,.8)';
    this.drops = this.drops.filter((d) => { const dt = 1 / 60; d.l -= dt; d.vy += 520 * dt; d.x += d.vx * dt; d.y += d.vy * dt; if (d.l > 0) { c.beginPath(); c.arc(d.x, d.y, 2.6, 0, 7); c.fill(); } return d.l > 0; });
    c.fillStyle = '#a8322a'; c.fillRect(14, 352, 58, 30); c.fillStyle = '#d9b05c'; c.fillRect(14, 362, 58, 4); c.fillStyle = '#1c1a18'; for (const x of [28, 58]) { c.beginPath(); c.arc(x, 384, 9, 0, 7); c.fill(); }
    c.strokeStyle = '#fff6de'; c.lineWidth = 2; c.beginPath(); c.arc(this.ax, this.ay, 20, 0, 7); c.moveTo(this.ax - 27, this.ay); c.lineTo(this.ax - 13, this.ay); c.moveTo(this.ax + 13, this.ay); c.lineTo(this.ax + 27, this.ay); c.stroke();
    c.fillStyle = 'rgba(10,32,40,.85)'; c.fillRect(14, 14, 190, 16); c.fillStyle = this.left < 10 ? '#e8745a' : '#d2b06a'; c.fillRect(16, 16, 186 * clamp(this.left / 40, 0, 1), 12);
    if (this.msg) banner(c, this.msg);
  }
}
function banner(c: CanvasRenderingContext2D, t: string) {
  c.fillStyle = 'rgba(10,32,40,.92)'; c.fillRect(0, 170, MW, 66); c.fillStyle = '#d2b06a'; c.fillRect(0, 170, MW, 2); c.fillRect(0, 234, MW, 2);
  c.fillStyle = '#f7eed9'; c.font = '26px "Josefin Sans", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, MW / 2, 205);
}
