// Misst die Rechenzeit je Bild in der großen Stadt für alle Grafikstufen: node scripts/tempo.mjs
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
const server = await createServer({ server: { port: 0, hmr: false, watch: null }, logLevel: 'error' }); await server.listen();
const b = await chromium.launch({ channel: process.env.E2E_CHANNEL ?? 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
await p.goto(server.resolvedUrls.local[0]); await p.waitForFunction(() => window.app?.view.frames > 5, null, { timeout: 30000 });
console.log(await p.evaluate(async () => {
  const a = window.app, v = a.view; a.start(1931); const { playBot } = await import('/tests/bot.ts'); const g = playBot(7, 8); g.pending = []; a.reset(g); a.speed = 0; v.focus(62, 80, 45); a.paint();
  const gl = v.renderer.getContext(), px = new Uint8Array(4), out = {}; v.renderer.info.autoReset = false;
  const frame = () => { v.render(a.s, 0.016, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
  for (const q of ['niedrig', 'mittel', 'hoch']) {
    v.setQuality(q); for (let i = 0; i < 25; i++) frame();
    const t = []; v.renderer.info.reset(); for (let i = 0; i < 80; i++) { const s = performance.now(); frame(); t.push(performance.now() - s); }
    t.sort((x, y) => x - y); out[q] = `${t[40].toFixed(1)} ms, ${(v.renderer.info.render.triangles / 80 / 1e6).toFixed(1)} Mio. Dreiecke`;
  }
  return out;
}));
await b.close(); await server.close();
