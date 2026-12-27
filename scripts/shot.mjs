// Bildschirmfotos über den installierten Edge: node scripts/shot.mjs <ausgabe.png> <js-vorher> [url]
import { chromium } from 'playwright-core';
const [out, js = '', url = 'http://localhost:5199/'] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) console.log(m.type(), m.text().slice(0, 1500)); });
p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
await p.goto(url);
await p.waitForFunction(() => window.app && window.app.view.frames > 60, null, { timeout: 30000 });
for (const [i, step] of js.split('||').entries()) {
  if (step.trim()) { const r = await p.evaluate(step); if (r !== undefined) console.log(JSON.stringify(r)); }
  await p.waitForTimeout(1600);
  await p.screenshot({ path: out.replace('.png', `-${i}.png`) });
}
await b.close();
