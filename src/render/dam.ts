import * as THREE from 'three';
import { DAM } from '../sim/world';
import { Builder, hex, type Col } from './builder';
import { M, wx } from './units';
import { tfbm } from './textures';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export const DAM_Z = wx(DAM.z);
/** Bogen der Mauer: Anfang, Länge, Stich. */
export const DAM_ARC = new THREE.Vector3(wx(DAM.x0 - 9), wx(DAM.x1 + 9) - wx(DAM.x0 - 9), 7);
/** Bogengewichtsmauer mit Krone, Türmen und Überläufen. Das Außenmeer steht auf 0 m. */
export function buildDam(): { group: THREE.Group; time: THREE.IUniform; mist: THREE.Vector3[] } {
  const b = new Builder(); b.ao = false;
  const x0 = wx(DAM.x0 - 9), x1 = wx(DAM.x1 + 9), top = 2.6, foot = -98 * M, n = 56, L = x1 - x0;
  const arc = (x: number) => DAM_Z - 7 * (1 - ((2 * (x - x0)) / L - 1) ** 2); // wölbt sich zum Außenmeer
  const wall: Col = [0.98, 0.96, 0.9];
  const levels = [[top, 1.3], [top - 2.4, 1.5], [-8, 3.4], [-16, 6.6], [foot, 11]] as const;
  for (let i = 0; i < n; i++) {
    const a = x0 + (L * i) / n, c = x0 + (L * (i + 1)) / n;
    for (let k = 0; k < levels.length - 1; k++) {
      const [ya, da] = levels[k], [yb, db] = levels[k + 1], u = (x: number) => (x - x0) / 7;
      b.quad('beton', V(a, yb, arc(a) + db), V(c, yb, arc(c) + db), V(c, ya, arc(c) + da), V(a, ya, arc(a) + da), wall, [u(a), yb / 7, u(c), yb / 7, u(c), ya / 7, u(a), ya / 7]);
    }
    b.quad('beton', V(c, foot, arc(c) - 1.3), V(a, foot, arc(a) - 1.3), V(a, top, arc(a) - 1.3), V(c, top, arc(c) - 1.3), wall);
    b.quad('pflaster', V(a, top, arc(a) + 1.3), V(c, top, arc(c) + 1.3), V(c, top, arc(c) - 1.3), V(a, top, arc(a) - 1.3), [0.8, 0.78, 0.74]);
    for (const s of [1.25, -1.25]) { b.bar('beton', V(a, top + 0.24, arc(a) + s), V(c, top + 0.24, arc(c) + s), 0.12, wall); b.box('beton', a, top, arc(a) + s, 0.16, 0.24, 0.12, wall); }
    if (i % 7 === 3) b.bar('metall', V(a, top, arc(a) - 1.1), V(a, top + 1.3, arc(a) - 1.1), 0.05, hex(0x3d3f40)).lathe('farbe', a, top + 1.3, arc(a) - 1.1, [[0.04, 0], [0.12, 0.07], [0.12, 0.2], [0, 0.26]], 8, [1, 0.95, 0.78]);
  }
  // Pfeiler
  const piers = 14;
  for (let i = 0; i <= piers; i++) {
    const x = x0 + (L * (i + 0.5)) / (piers + 1), z = arc(x), w = 0.85;
    const f = levels.map(([y, d]) => [y, d + 0.8] as const);
    for (let k = 0; k < f.length - 1; k++) {
      const [ya, da] = f[k], [yb, db] = f[k + 1];
      b.quad('beton', V(x - w, yb, z + db), V(x + w, yb, z + db), V(x + w, ya, z + da), V(x - w, ya, z + da), [1, 0.985, 0.94]);
      for (const s of [1, -1]) { const p = [V(x + s * w, yb, z + db), V(x + s * w, yb, z), V(x + s * w, ya, z), V(x + s * w, ya, z + da)]; if (s < 0) p.reverse(); b.quad('beton', p[0], p[1], p[2], p[3], [0.9, 0.88, 0.83]); }
    }
    b.box('beton', x, top, z + 1.6, 1.9, 0.35, 1.2, [1, 0.99, 0.95]);
  }
  // Schieberhäuser mit gestuften Kronen
  for (const t of [0.17, 0.39, 0.61, 0.83]) {
    const x = x0 + L * t, z = arc(x);
    b.box('beton', x, top, z, 3.4, 3.2, 2.9, [1, 0.98, 0.93]).box('beton', x, top + 3.2, z, 2.6, 1.1, 2.3, [1, 0.98, 0.93]).box('beton', x, top + 4.3, z, 1.7, 0.7, 1.6, [1, 0.98, 0.93]);
    b.lathe('metall', x, top + 5, z, [[0.75, 0], [0.62, 0.35], [0.3, 0.6], [0.05, 1.8], [0, 1.9]], 10, hex(0x6fa18c));
    for (let i = -1; i <= 1; i++) for (const d of [0, 2]) b.win(x + i * 0.85, top + 0.9, z + (d ? -1.45 : 1.45), d, 0.36, 1.7, hex(0x5a6a66), false);
    for (let i = -2; i <= 2; i++) b.box('beton', x + i * 0.75, top, z + 1.5, 0.18, 3.35, 0.14, [1, 0.99, 0.95]);
  }
  const group = b.group();
  // Überläufe: fallendes Wasser
  const time: THREE.IUniform = { value: 0 }, mist: THREE.Vector3[] = [];
  const S = 256, d = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const v = tfbm((x / S) * 24, (y / S) * 3, 24, 7, 3) * 0.7 + tfbm((x / S) * 48, (y / S) * 9, 48, 9, 3) * 0.45, i = (y * S + x) * 4; d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = Math.max(0, Math.min(255, (v - 0.22) * 420)); }
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  const mat = new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: 0.4, color: 0xf3f8fa, side: THREE.DoubleSide });
  mat.onBeforeCompile = (s) => { s.uniforms.uT = time; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <map_fragment>', 'vec2 q = vMapUv; float a1 = texture2D(map, vec2(q.x, q.y + uT * 0.42)).a, a2 = texture2D(map, vec2(q.x * 1.7 + 0.3, q.y * 0.8 + uT * 0.6)).a; float side = smoothstep(0.0, 0.12, fract(q.x)) * smoothstep(1.0, 0.88, fract(q.x)); diffuseColor.a *= clamp(a1 * 0.7 + a2 * 0.6 + 0.12, 0.0, 1.0) * side;'); };
  for (let i = 0; i < piers; i++) {
    if (i % 3 !== 1) continue;
    const x = x0 + (L * (i + 1)) / (piers + 1), z = arc(x), w = (L / (piers + 1)) * 0.5 - 0.95, g = new THREE.BufferGeometry(), pos: number[] = [], uv: number[] = [], idx: number[] = [];
    for (let k = 0; k <= 16; k++) { const q = k / 16, y = 0.4 + (foot - 0.4) * q; const lv = levels.findIndex(([yy], j) => j > 0 && y >= yy), [ya, da] = levels[lv - 1], [yb, db] = levels[lv], zz = z + da + ((db - da) * (ya - y)) / (ya - yb) + 0.25 + Math.sin(q * 3) * 0.3; pos.push(x - w, y, zz, x + w, y, zz); uv.push(0, -y / 9, 1, -y / 9); if (k) { const o = k * 2; idx.push(o - 2, o, o - 1, o - 1, o, o + 1); } }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv.map((v, k) => (k % 2 ? -v : v)), 2)); g.setIndex(idx); g.computeVertexNormals();
    const q = new THREE.Mesh(g, mat); q.renderOrder = 1; group.add(q);
    mist.push(V(x, 0, z + 6));
  }
  return { group, time, mist };
}
