// Vergleichsbilder einer gewachsenen Stadt: node scripts/bild.mjs [Name=x,z,Abstand,Drehung,Tag ...]; Bilder in e2e-bilder/
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
const server = await createServer({ server: { port: 0, hmr: false, watch: null }, logLevel: 'error' }); await server.listen();
const b = await chromium.launch({ channel: process.env.E2E_CHANNEL ?? 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) console.log(m.type(), m.text().slice(0, 1800)); }); p.on('pageerror', (e) => console.log('FEHLER', e.message, e.stack?.slice(0, 600)));
await p.goto(server.resolvedUrls.local[0]); await p.waitForFunction(() => window.app?.view.frames > 5, null, { timeout: 30000 });
const args = process.argv.slice(2), years = Number(process.env.JAHRE ?? 8);
await p.evaluate(async ([y, q]) => { const a = window.app; a.start(1931); if (y) { const { playBot } = await import('/tests/bot.ts'); const g = playBot(7, y); g.pending = []; a.reset(g); } a.speed = 0; a.group = null; if (q) a.view.setQuality(q); a.paint(); }, [years, process.env.STUFE]);
for (const e of args) { const [n, v] = e.split('='), [x, z, dist, yaw = -0.62, day = 34] = v.split(',').map(Number); await p.evaluate(([x, z, dist, yaw, day]) => { const a = window.app; a.s.day = Math.floor(a.s.day / 96) * 96 + day; a.view.focus(x, z, dist); a.view.cam.yaw = yaw; a.paint(); }, [x, z, dist, yaw, day]); await p.waitForTimeout(2600); await p.screenshot({ path: `e2e-bilder/bild-${n}.png` }); }
console.log(JSON.stringify(await p.evaluate(() => { const v = window.app.view; return { ...v.life.stats(), dreiecke: v.renderer.info.render.triangles }; })));
await b.close(); await server.close();
