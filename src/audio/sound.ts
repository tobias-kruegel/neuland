/** Alle Klänge werden zur Laufzeit erzeugt (Spec 007, FR-010). */
type Cue = 'klick' | 'bau' | 'geld' | 'warnung' | 'hammer' | 'erfolg' | 'wasser';
export class Sound {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private noise!: AudioBuffer;
  on = true;
  start() {
    if (this.ctx || typeof AudioContext === 'undefined') return;
    const c = (this.ctx = new AudioContext());
    this.master = c.createGain(); this.master.gain.value = this.on ? 0.5 : 0; this.master.connect(c.destination);
    this.noise = c.createBuffer(1, c.sampleRate * 4, c.sampleRate);
    const d = this.noise.getChannelData(0);
    let b = 0;
    for (let i = 0; i < d.length; i++) { b = b * 0.97 + (Math.random() * 2 - 1) * 0.12; d[i] = b; }
    // Brandung: gefiltertes Rauschen, das langsam an- und abschwillt
    for (const [f, rate, vol] of [[420, 0.09, 0.16], [900, 0.061, 0.07]]) {
      const n = c.createBufferSource(), lp = c.createBiquadFilter(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
      n.buffer = this.noise; n.loop = true; lp.type = 'lowpass'; lp.frequency.value = f; g.gain.value = vol; lfo.frequency.value = rate; lg.gain.value = vol * 0.7;
      lfo.connect(lg).connect(g.gain); n.connect(lp).connect(g).connect(this.master); n.start(); lfo.start();
    }
    const gull = () => { if (this.on && !document.hidden) this.gull(); setTimeout(gull, 9000 + Math.random() * 16000); };
    setTimeout(gull, 5000);
  }
  set(on: boolean) { this.on = on; if (this.ctx) this.master.gain.setTargetAtTime(on ? 0.5 : 0, this.ctx.currentTime, 0.1); }
  private tone(f: number, t: number, len: number, vol: number, type: OscillatorType = 'sine', to = f) {
    const c = this.ctx!, o = c.createOscillator(), g = c.createGain(), a = c.currentTime + t;
    o.type = type; o.frequency.setValueAtTime(f, a); o.frequency.exponentialRampToValueAtTime(to, a + len);
    g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(vol, a + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, a + len);
    o.connect(g).connect(this.master); o.start(a); o.stop(a + len + 0.05);
  }
  private burst(t: number, len: number, vol: number, f: number) {
    const c = this.ctx!, n = c.createBufferSource(), g = c.createGain(), b = c.createBiquadFilter(), a = c.currentTime + t;
    n.buffer = this.noise; b.type = 'bandpass'; b.frequency.value = f; g.gain.setValueAtTime(vol, a); g.gain.exponentialRampToValueAtTime(0.0001, a + len);
    n.connect(b).connect(g).connect(this.master); n.start(a, Math.random() * 3, len + 0.05);
  }
  private gull() { const f = 1100 + Math.random() * 300; for (let i = 0; i < 3; i++) this.tone(f, i * 0.28, 0.24, 0.014, 'triangle', f * 0.66); }
  play(q: Cue) {
    if (!this.ctx || !this.on) return;
    if (q === 'klick') this.tone(620, 0, 0.05, 0.05, 'triangle', 480);
    if (q === 'bau') { this.burst(0, 0.18, 1.2, 260); this.burst(0.16, 0.14, 0.9, 420); this.tone(120, 0, 0.16, 0.18, 'sine', 70); }
    if (q === 'geld') [880, 1320, 1760].forEach((f, i) => this.tone(f, i * 0.06, 0.22, 0.05, 'triangle'));
    if (q === 'hammer') { this.burst(0, 0.09, 1.4, 900); this.tone(210, 0, 0.12, 0.2, 'square', 120); }
    if (q === 'warnung') [440, 349].forEach((f, i) => this.tone(f, i * 0.17, 0.3, 0.09, 'triangle'));
    if (q === 'erfolg') [523, 659, 784, 1047].forEach((f, i) => this.tone(f, i * 0.11, 0.42, 0.07, 'triangle'));
    if (q === 'wasser') this.burst(0, 0.2, 0.4, 1500);
  }
}
