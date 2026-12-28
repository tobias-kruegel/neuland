import { describe, expect, it } from 'vitest';
import { buildNet, DX, DZ, nextDir, pathLength, pathPose, STEP } from '../src/render/roads';
import { newGame } from '../src/sim/game';
import { serialize } from '../src/sim/save';
import { playBot } from './bot';

const P = () => ({ x: 0, z: 0, dx: 0, dz: 0 });
describe('008 Wegenetz', () => {
  it('FR-006: Jede Kurve beginnt und endet auf der eigenen Spur, ohne Sprung', () => {
    for (const off of [0.3, 0.78, -0.78]) for (let din = 0; din < 4; din++) for (let dout = 0; dout < 4; dout++) {
      const L = pathLength(din, dout, off), a = pathPose(din, dout, off, 0, P()), b = pathPose(din, dout, off, L, P()), r = (din + 1) % 4, q = (dout + 1) % 4;
      expect(a.x).toBeCloseTo(-DX[din] + DX[r] * off); expect(a.z).toBeCloseTo(-DZ[din] + DZ[r] * off);
      expect(b.x).toBeCloseTo(DX[dout] + DX[q] * off); expect(b.z).toBeCloseTo(DZ[dout] + DZ[q] * off);
      expect(b.dx).toBeCloseTo(DX[dout]); expect(b.dz).toBeCloseTo(DZ[dout]);
      let o = a;
      for (let k = 1; k <= 200; k++) { const p = pathPose(din, dout, off, (L * k) / 200, P()); expect(Math.hypot(p.x - o.x, p.z - o.z)).toBeLessThan((L / 200) * 1.01 + 1e-9); expect(Math.hypot(p.dx, p.dz)).toBeCloseTo(1); expect(Math.max(Math.abs(p.x), Math.abs(p.z))).toBeLessThanOrEqual(1.0001); o = p; }
    }
  });
  it('SC-003: Wer dem Netz folgt, verlässt es nie', () => {
    const s = playBot(7, 3), net = buildNet(s); let k = 1; const rnd = () => (k = (k * 16807) % 2147483647) / 2147483647;
    for (const start of net.tiles.slice(0, 40)) {
      if (!net.conn[start]) continue;
      let t = start, din = [0, 1, 2, 3].find((d) => net.conn[t] & (1 << ((d + 2) % 4)))!;
      for (let i = 0; i < 300; i++) { const d = nextDir(net.conn[t], din, rnd()); expect(net.conn[t] & (1 << d)).toBeTruthy(); t += STEP[d]; din = d; expect(net.road[t]).toBe(1); }
    }
  });
  it('FR-010, FR-014: Pflaster liegt nur auf Wegen, und die Rechnung ändert den Spielstand nicht', () => {
    const s = newGame(5), before = serialize(s), net = buildNet(s);
    net.paved.forEach((p, t) => { if (p) expect(net.road[t]).toBe(1); });
    expect(net.paved.some((p) => p)).toBe(true); expect(serialize(s)).toBe(before);
  });
});
