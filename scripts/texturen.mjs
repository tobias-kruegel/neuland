// Holt die CC0-Fototexturen von Poly Haven und bereitet sie auf: node scripts/texturen.mjs [Name ...]
// Flecken über größere Strecken werden ausgeglichen (sonst sieht man die Wiederholung), die mittlere Farbe wird festgelegt,
// damit die Färbung der Bauteile weiter stimmt. Ergebnis: src/assets/texturen/. Herkunft und Lizenz: THIRD_PARTY.md.
import { chromium } from 'playwright-core';
import { writeFileSync } from 'node:fs';
/** id: Name bei Poly Haven, ziel: mittlere Farbe (sRGB), kraft: Kontrast, bunt: Anteil der Farbunterschiede, normal: auch Oberflächenneigung */
const LIST = {
  putz: { id: 'white_stucco_02', px: 512, ziel: [0.9, 0.89, 0.86], kraft: 1.5, bunt: 0.3, normal: true },
  ziegel: { id: 'brick_wall_006', px: 1024, ziel: [0.53, 0.33, 0.26], kraft: 1, bunt: 0.9, normal: true },
  dach: { id: 'ceramic_roof_01', px: 1024, ziel: [0.74, 0.72, 0.69], kraft: 1, bunt: 0.25, normal: true },
  holz: { id: 'old_planks_02', px: 512, ziel: [0.76, 0.72, 0.66], kraft: 1.2, bunt: 0.6, normal: true },
  beton: { id: 'concrete_wall_008', px: 1024, ziel: [0.74, 0.73, 0.70], kraft: 1.3, bunt: 0.5, normal: true },
  metall: { id: 'corrugated_iron_02', px: 512, ziel: [0.75, 0.73, 0.70], kraft: 1, bunt: 0.6, normal: true },
  pflaster: { id: 'cobblestone_floor_08', px: 1024, ziel: [0.62, 0.60, 0.56], kraft: 1, bunt: 0.7, normal: true },
  gras: { id: 'leafy_grass', px: 1024, ziel: [0.6, 0.6, 0.6], kraft: 1, bunt: 0.5 },
  sand: { id: 'coast_sand_04', px: 1024, ziel: [0.6, 0.6, 0.6], kraft: 1, bunt: 0.6 },
  fels: { id: 'rock_face_03', px: 1024, ziel: [0.6, 0.6, 0.6], kraft: 1.2, bunt: 0.5 },
  erde: { id: 'brown_mud_dry', px: 1024, ziel: [0.6, 0.6, 0.6], kraft: 0.9, bunt: 0.6 },
};
const get = async (id, map) => {
  const r = await fetch(`https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/${id}/${id}_${map}_1k.jpg`);
  if (!r.ok) throw new Error(`${id} ${map}: ${r.status}`);
  return Buffer.from(await r.arrayBuffer()).toString('base64');
};
const b = await chromium.launch({ channel: process.env.E2E_CHANNEL ?? 'msedge' }), p = await b.newPage();
const only = process.argv.slice(2);
for (const [name, o] of Object.entries(LIST)) {
  if (only.length && !only.includes(name)) continue;
  const [diff, nor] = await Promise.all([get(o.id, 'diff'), o.normal ? get(o.id, 'nor_gl') : null]);
  const out = await p.evaluate(async ({ diff, nor, o }) => {
    const S = o.px, load = async (d) => { const i = new Image(); i.src = 'data:image/jpeg;base64,' + d; await i.decode(); const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, S, S); return [c, g, g.getImageData(0, 0, S, S)]; };
    const save = async (c, q) => { const f = await new Promise((r) => c.toBlob(r, 'image/webp', q)); const u = new Uint8Array(await f.arrayBuffer()); let s = ''; for (const x of u) s += String.fromCharCode(x); return btoa(s); };
    const lin = (x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4), srgb = (x) => (x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055);
    const [c, g, im] = await load(diff), n = S * S, ch = [0, 1, 2].map((k) => Float32Array.from({ length: n }, (_, i) => lin(im.data[i * 4 + k] / 255)));
    // Weichzeichnung über den Rand hinweg, damit die Kachel nahtlos bleibt
    const blur = (a) => { let s = a; const R = Math.round(S / 9); for (let pass = 0; pass < 4; pass++) { const d = new Float32Array(n), st = pass % 2 ? S : 1, ln = pass % 2 ? 1 : S; for (let l = 0; l < S; l++) { let sum = 0; for (let k = -R; k <= R; k++) sum += s[l * ln + ((k + S) % S) * st]; for (let k = 0; k < S; k++) { d[l * ln + k * st] = sum / (2 * R + 1); sum += s[l * ln + ((k + R + 1) % S) * st] - s[l * ln + ((k - R + S) % S) * st]; } } s = d; } return s; };
    const low = ch.map(blur), lum = (a, i) => a[0][i] * 0.2126 + a[1][i] * 0.7152 + a[2][i] * 0.0722;
    const res = ch.map(() => new Float32Array(n)), mean = [0, 0, 0];
    for (let i = 0; i < n; i++) { const L = lum(ch, i) / Math.max(1e-4, lum(low, i)); for (let k = 0; k < 3; k++) { const q = ch[k][i] / Math.max(1e-4, low[k][i]), v = Math.max(0, L + (q - L) * o.bunt) ** o.kraft; res[k][i] = v; mean[k] += v / n; } }
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) im.data[i * 4 + k] = Math.min(1, srgb((res[k][i] / mean[k]) * lin(o.ziel[k]))) * 255 + 0.5;
    g.putImageData(im, 0, 0);
    return { farbe: await save(c, 0.86), normal: nor ? await save((await load(nor))[0], 0.88) : null };
  }, { diff, nor, o });
  for (const k of ['farbe', 'normal']) if (out[k]) { const d = Buffer.from(out[k], 'base64'); writeFileSync(`src/assets/texturen/${name}-${k}.webp`, d); console.log(name, k, Math.round(d.length / 1024) + ' KB'); }
}
await b.close();
