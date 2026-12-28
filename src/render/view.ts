import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { BUILDINGS, DAYS_PER_SEASON, DAYS_PER_YEAR, type BuildingKind } from '../sim/data';
import { dryYears, meanHeight, occupancy, soilQuality } from '../sim/core';
import { hash2 } from '../sim/rng';
import type { Building, GameState } from '../sim/types';
import { getWorld, N, noise, OLD_HARBOR } from '../sim/world';
import { Builder, hex, materials, WIND, type Mat } from './builder';
import { Life } from './life';
import { buildDam, DAM_ARC, DAM_Z } from './dam';
import { AoPass } from './ao';
import { boat, buildingModel, conifer, freighter, leafTree, VARIANTS, zeppelin, type Model } from './models';
import { doorTile, Terrain } from './terrain';
import { softSprite } from './textures';
import { M, TILE, tx, wx } from './units';
import { Water } from './water';

export type Quality = 'niedrig' | 'mittel' | 'hoch';
export interface Hit { x: number; z: number; tx: number; tz: number; building: number | null }
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);

interface Proto { mats: { mat: Mat; mesh: THREE.InstancedMesh }[]; cap: number; model: Model }
/** Bildabstimmung nach der Filmkurve: Kontrast, kühle Schatten, warme Lichter, sanfter Rand */
const GRADE = {
  uniforms: { tDiffuse: { value: null } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec4 t = texture2D(tDiffuse, vUv); vec3 c = t.rgb; float l = dot(c, vec3(0.299, 0.587, 0.114)), s = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b));
    c = mix(vec3(l), c, 1.30 - 0.15 * smoothstep(0.30, 0.05, l) - 0.25 * s); c = clamp(c, 0.0, 1.0); c = mix(c, c * c * (3.0 - 2.0 * c), 0.80); c *= mix(vec3(1.0, 1.0, 1.0), vec3(1.035, 1.005, 0.955), smoothstep(0.10, 0.75, l));
    vec2 q = vUv - 0.5; c *= 1.0 - dot(q, q) * 0.28; gl_FragColor = vec4(c, t.a); }`,
};
const SMOKE_MAX = 420, PUFFS = 12;

export class View {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(38, 1, 0.5, 2600);
  terrain!: Terrain;
  private water!: Water;
  private sky = new Sky();
  private sun = new THREE.DirectionalLight(0xffffff, 4);
  private hemi = new THREE.HemisphereLight(0xcdd3d6, 0x7a6a50, 0.5);
  private composer: EffectComposer | null = null;
  private bloom: UnrealBloomPass | null = null;
  private dam = buildDam();
  readonly life = new Life();
  private winter = 0;
  private where!: ReturnType<View['placeOf']>;
  private protos = new Map<string, Proto>();
  private city = new THREE.Group();
  private trees: { mats: { mat: Mat; mesh: THREE.InstancedMesh }[] }[] = [];
  private treeSpots: { x: number; z: number; tile: number; h: number; k: number; s: number; r: number }[] = [];
  private smoke!: THREE.InstancedMesh;
  private smokeGeo!: THREE.InstancedBufferGeometry;
  private ships = new Map<number, THREE.Group>();
  private wrecks = new THREE.Group();
  private gulls: THREE.InstancedMesh;
  private ghost = new THREE.Group();
  private ghostKey = '';
  private marker: THREE.Mesh;
  private seenRev = -1;
  private seenTreeDay = -99;
  private envSeason = -1;
  private cubeRT = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  private pmrem: THREE.PMREMGenerator;
  private envRT: THREE.WebGLRenderTarget | null = null;
  private time = 0;
  private seaShown = -38;
  quality: Quality = 'hoch';
  // Kamera
  cam = { x: wx(66), z: wx(80), yaw: -0.62, dist: 62, tilt: 0 };
  private now = { ...this.cam };
  sunDir = V(0.5, 0.6, 0.4).normalize();
  frames = 0;

  constructor(readonly canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.62;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.sky.scale.setScalar(2400);
    const sm = this.sky.material;
    sm.fragmentShader = sm.fragmentShader.replace(/gl_FragColor = vec4\((.+?), 1\.0 \);/, 'gl_FragColor = vec4( ($1) * 0.3, 1.0 );');
    this.scene.add(this.sky, this.sun, this.sun.target, this.hemi, this.city, this.dam.group, this.wrecks, this.ghost, this.life.group);
    this.sun.castShadow = true;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.06;
    this.scene.fog = new THREE.FogExp2(0xb8c8d2, 0.0014);
    this.marker = new THREE.Mesh(new THREE.RingGeometry(0.92, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.95, depthTest: false }));
    this.marker.renderOrder = 9; this.marker.visible = false;
    this.scene.add(this.marker);
    this.gulls = this.makeGulls();
    this.scene.add(this.gulls);
    this.makeSmoke();
    this.setQuality('hoch');
  }

  /** Neue Welt aufbauen (Spielbeginn oder Laden). */
  load(s: GameState) {
    if (this.terrain) { this.scene.remove(this.terrain.group); this.terrain.dispose(); }
    this.terrain = new Terrain(s.seed);
    this.scene.add(this.terrain.group);
    if (!this.water) { this.water = new Water(this.terrain, DAM_Z, DAM_ARC); this.scene.add(this.water.group); }
    else this.water.setTerrain(this.terrain);
    this.life.load(this.terrain);
    this.placeWrecks(s);
    this.seedTrees(s);
    this.seenRev = -1; this.seenTreeDay = -99; this.envSeason = -1;
    this.seaShown = s.sea;
    for (const g of this.ships.values()) this.scene.remove(g);
    this.ships.clear();
    const hall = s.buildings.find((b) => b.kind === 'rathaus');
    if (hall) { this.cam = { x: wx(hall.x + 2), z: wx(hall.z + 3), yaw: -0.62, dist: 62, tilt: 0 }; this.now = { ...this.cam, dist: 130, yaw: -0.2 }; }
  }

  setQuality(q: Quality) {
    this.quality = q; this.life.setQuality(q);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, q === 'hoch' ? 2 : q === 'mittel' ? 1.25 : 1) * (q === 'niedrig' ? 0.8 : 1));
    const size = q === 'hoch' ? 4096 : q === 'mittel' ? 2048 : 1024;
    this.sun.shadow.mapSize.set(size, size);
    this.sun.shadow.map?.dispose();
    this.sun.shadow.map = null;
    for (const p of this.composer?.passes ?? []) p.dispose();
    this.composer?.dispose();
    this.composer = null;
    if (q !== 'niedrig') {
      const rt = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: q === 'hoch' ? 4 : 2, depthTexture: new THREE.DepthTexture(2, 2, THREE.UnsignedIntType) });
      this.composer = new EffectComposer(this.renderer, rt);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.composer.addPass(new AoPass(this.camera, q === 'hoch' ? 16 : 10, q === 'hoch' ? 1 / Math.max(1, this.renderer.getPixelRatio()) : 0.6));
      this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.16, 0.7, 1.6);
      this.composer.addPass(this.bloom);
      this.composer.addPass(new OutputPass());
      this.composer.addPass(new ShaderPass(GRADE));
    }
    // Mit Nachbearbeitung eine weiche Filmkurve, ohne sie die kräftigere
    this.renderer.toneMapping = q === 'niedrig' ? THREE.ACESFilmicToneMapping : THREE.AgXToneMapping;
    this.renderer.toneMappingExposure = q === 'niedrig' ? 0.62 : 0.80;
    this.sun.shadow.radius = q === 'hoch' ? 2.2 : 1.4;
    this.seenTreeDay = -99;
    this.resize();
  }
  resize() {
    const w = this.canvas.clientWidth || window.innerWidth, h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.composer?.setPixelRatio(this.renderer.getPixelRatio());
    this.composer?.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  // ---------- Jahreszeit, Himmel, Licht ----------
  private seasonLight(s: GameState) {
    const t = (s.day % DAYS_PER_YEAR) / DAYS_PER_YEAR; // 0 Frühlingsbeginn
    const bump = (c: number, w: number) => Math.max(0, 1 - Math.abs(((t - c + 1.5) % 1) - 0.5) / w);
    const summer = bump(0.37, 0.4), winter = bump(0.86, 0.135), autumn = bump(0.63, 0.24);
    const el = THREE.MathUtils.degToRad(31 + summer * 12 - winter * 7), az = THREE.MathUtils.degToRad(138);
    this.winter = Math.min(1, winter * 1.5);
    this.sunDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
    const u = this.sky.material.uniforms;
    u.rayleigh.value = 1.35 - winter * 0.3; u.mieCoefficient.value = 0.006 + autumn * 0.004; u.mieDirectionalG.value = 0.8;
    u.sunPosition.value.copy(this.sunDir);
    u.cloudCoverage.value = 0.36 + winter * 0.2 + autumn * 0.1; u.cloudDensity.value = 0.42; u.cloudElevation.value = 0.5;
    this.sun.color.setRGB(1, 0.93 - autumn * 0.04 - winter * 0.02, 0.82 - autumn * 0.09 + winter * 0.05);
    this.sun.intensity = 4.6 - winter * 1.5 - autumn * 0.4;
    this.hemi.intensity = 0.55;
    const fog = (this.scene.fog as THREE.FogExp2).color.setRGB(0.50 + autumn * 0.05 + winter * 0.03, 0.61 + winter * 0.02, 0.70);
    this.water.u.uFog.value.copy(fog); this.water.u.uSun.value.copy(this.sunDir);
    this.water.u.uSunColor.value.copy(this.sun.color); this.water.u.uLight.value = 1.25 - winter * 0.3;
    const g = this.terrain.uniforms;
    g.uSnow.value = Math.min(1, winter * 1.5); g.uAutumn.value = Math.max(autumn, winter * 0.5);
    const leaf = materials();
    (leaf.laub as THREE.MeshStandardMaterial).color.setRGB(1 + autumn * 1.0 + winter * 0.35, 1 - autumn * 0.18 - winter * 0.1, 1 - autumn * 0.45 + winter * 0.5);
    WIND.snow.value = Math.min(1, winter * 1.6);
    const spring = Math.max(0, 1 - t / 0.27);
    (leaf.korn as THREE.MeshStandardMaterial).color.setRGB(0.92 - spring * 0.40 - winter * 0.30, 0.95 - winter * 0.36, 1.15 - spring * 0.5 - winter * 0.4);
    (leaf.gras as THREE.MeshStandardMaterial).color.setRGB(1.25 + autumn * 0.5, 1.3 + autumn * 0.05, 1.15 - autumn * 0.15);
    const key = Math.floor(t * 12);
    if (key !== this.envSeason) {
      this.envSeason = key;
      u.showSunDisc.value = false;
      const env = new THREE.Scene(), keep = this.sky.parent;
      env.add(this.sky);
      const cc = new THREE.CubeCamera(1, 3000, this.cubeRT), tm = this.renderer.toneMapping;
      this.renderer.toneMapping = THREE.NoToneMapping;
      cc.update(this.renderer, env);
      const next = this.pmrem.fromCubemap(this.cubeRT.texture);
      this.renderer.toneMapping = tm;
      this.envRT?.dispose();
      this.envRT = next;
      this.scene.environment = next.texture;
      this.scene.environmentIntensity = 0.5;
      this.water.u.uSky.value = this.cubeRT.texture;
      keep?.add(this.sky);
      u.showSunDisc.value = true;
    }
  }

  // ---------- Gebäude ----------
  private proto(key: string, model: Model, need: number): Proto {
    let p = this.protos.get(key);
    if (p && p.cap >= need) return p;
    const cap = Math.max(4, need * 2), m = materials();
    if (p) for (const q of p.mats) { this.city.remove(q.mesh); q.mesh.dispose(); }
    p = {
      cap, model, mats: model.b.parts().map(({ mat, geo }) => {
        const mesh = new THREE.InstancedMesh(geo, m[mat], cap);
        mesh.castShadow = mat !== 'wasser' && mat !== 'salz'; mesh.receiveShadow = true; mesh.frustumCulled = false;
        if (mat === 'putz' || mat === 'stoff') mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3);
        this.city.add(mesh);
        return { mat, mesh };
      }),
    };
    this.protos.set(key, p);
    return p;
  }
  static rotationFor(s: GameState, b: { x: number; z: number; kind: BuildingKind; id?: number }, roads?: Set<number>): number {
    if (BUILDINGS[b.kind].needsWater) return waterSide(s, b.x, b.z, BUILDINGS[b.kind].size);
    const d = doorTile(s, b.x, b.z, BUILDINGS[b.kind].size, roads);
    return ((d ? d.side : (b.id ?? 0) % 4) * Math.PI) / 2;
  }
  /** Standort und Modell eines Gebäudes */
  private placeOf(s: GameState, roads = new Set(s.roads)) {
    const q = new THREE.Quaternion();
    return (b: Building) => { const n = BUILDINGS[b.kind].size; q.setFromAxisAngle(UP, View.rotationFor(s, b, roads)); return { m: new THREE.Matrix4().compose(V(wx(b.x + n / 2), meanHeight(s, b.x, b.z, n) * M, wx(b.z + n / 2)), q, V(1, 1, 1)), model: buildingModel(b.kind, b.tier, Math.floor(hash2(b.x, b.z, 3) * VARIANTS)) }; };
  }
  private syncCity(s: GameState) {
    this.terrain.applyBuildings(s);
    // Wracks weichen, sobald dort gebaut wird
    const occ = occupancy(s);
    for (const g of this.wrecks.children) {
      const x = Math.floor(tx(g.position.x)), z = Math.floor(tx(g.position.z));
      let free = true;
      for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if ((occ[(z + j) * N + x + i] ?? 0) > 0) free = false;
      g.visible = free;
    }
    const groups = new Map<string, { model: Model; list: Building[] }>();
    for (const b of s.buildings) {
      const v = Math.floor(hash2(b.x, b.z, 3) * VARIANTS), key = b.kind === 'haus' ? `haus:${b.tier}:${v}` : b.kind;
      let g = groups.get(key);
      if (!g) groups.set(key, (g = { model: buildingModel(b.kind, b.tier, v), list: [] }));
      g.list.push(b);
    }
    for (const p of this.protos.values()) for (const q of p.mats) q.mesh.count = 0;
    const roads = new Set(s.roads), mt = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color();
    const TINTS = [0xfff6e4, 0xf3e0bd, 0xe9cfae, 0xd9dccf, 0xe8c9b4, 0xcfd8d6, 0xf0d79a];
    for (const [key, g] of groups) {
      const p = this.proto(key, g.model, g.list.length);
      g.list.forEach((b, i) => {
        const n = BUILDINGS[b.kind].size, y = meanHeight(s, b.x, b.z, n) * M;
        q.setFromAxisAngle(UP, View.rotationFor(s, b, roads));
        mt.compose(V(wx(b.x + n / 2), y, wx(b.z + n / 2)), q, V(1, 1, 1));
        col.setHex(TINTS[Math.floor(hash2(b.x, b.z, 9) * TINTS.length)]);
        for (const m of p.mats) { m.mesh.setMatrixAt(i, mt); if (m.mat === 'putz' && b.kind === 'haus') m.mesh.setColorAt(i, col); }
      });
      for (const m of p.mats) { m.mesh.count = g.list.length; m.mesh.instanceMatrix.needsUpdate = true; if (m.mesh.instanceColor) m.mesh.instanceColor.needsUpdate = true; }
    }
  }

  // ---------- Bäume ----------
  private seedTrees(s: GameState) {
    const w = getWorld(s.seed);
    this.treeSpots = [];
    for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
      const t = z * N + x, h = w.tile[t];
      if (h > 60 || h < -72) continue;
      const wood = noise(x / 8, z / 8, s.seed + 500) * 0.6 + noise(x / 3, z / 3, s.seed + 501) * 0.4;
      const wild = w.parcelOf[t] < 0;
      const p = Math.max(0, wood * 1.5 - (wild ? -0.25 : 0.02));
      for (let k = 0; k < 3; k++) {
        const r = hash2(x * 3 + k, z, s.seed + 77);
        if (r > p) continue;
        this.treeSpots.push({ x: wx(x + hash2(x, z * 3 + k, 1)), z: wx(z + hash2(x, z * 3 + k, 2)), tile: t, h, k: hash2(x, z * 3 + k, 5) < (h > 4 || wild ? 0.85 : 0.32) ? 1 : 0, s: 0.75 + hash2(x, z * 3 + k, 3) * 0.75, r: hash2(x, z * 3 + k, 4) * 6.28 });
      }
    }
    if (!this.trees.length)
      for (const kind of [0, 1]) for (let v = 0; v < 2; v++) {
        const b = new Builder();
        if (kind) conifer(b, 0, 0, 1, 11 + v); else leafTree(b, 0, 0, 1, 21 + v);
        this.trees.push({ mats: b.parts().map(({ mat, geo }) => { const mesh = new THREE.InstancedMesh(geo, materials()[mat], 5000); mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false; if (mat === 'laub' || mat === 'nadel') mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(15000).fill(1), 3); this.scene.add(mesh); return { mat, mesh }; }) });
      }
  }
  private syncTrees(s: GameState) {
    const occ = occupancy(s), n = [0, 0, 0, 0], mt = new THREE.Matrix4(), q = new THREE.Quaternion(), max = this.quality === 'hoch' ? 5000 : this.quality === 'mittel' ? 2200 : 900;
    const tint = new THREE.Color(), forests = s.buildings.filter((b) => b.kind === 'forst');
    this.treeSpots.forEach((t, i) => {
      const x = t.tile % N, z = (t.tile - x) / N;
      if (occ[t.tile] !== 0) return;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const o = occ[(z + b) * N + x + a]; if (o > 0 || (o < 0 && i % 3)) return; }
      const age = t.h > -20 ? 9 : dryYears(s, t.h) - 1.5;
      if (age <= 0 || t.h - s.sea < 7) return;
      if (t.h <= -20 && hash2(i, 1, 8) > soilQuality(s, t.h) * 0.75) return;
      const grow = Math.min(1, 0.25 + age / 6), near = forests.some((f) => Math.hypot(f.x - x, f.z - z) < 7);
      if (near && i % 5 === 0) return;
      const slot = t.k * 2 + (i % 2);
      if (n[slot] >= max) return;
      q.setFromAxisAngle(UP, t.r);
      const k = t.s * grow;
      mt.compose(V(t.x, this.terrain.y(t.x, t.z) - 0.05, t.z), q, V(k, k * (0.9 + (i % 7) * 0.04), k));
      const a = hash2(i, 2, 61), c = hash2(i, 3, 61); tint.setRGB(0.82 + a * 0.42, 0.86 + c * 0.26, 0.85 + a * 0.15);
      for (const m of this.trees[slot].mats) { m.mesh.setMatrixAt(n[slot], mt); if (m.mesh.instanceColor) m.mesh.setColorAt(n[slot], tint); }
      n[slot]++;
    });
    this.trees.forEach((t, k) => t.mats.forEach((m) => { m.mesh.count = n[k]; m.mesh.instanceMatrix.needsUpdate = true; if (m.mesh.instanceColor) m.mesh.instanceColor.needsUpdate = true; }));
  }

  // ---------- Alter Hafen ----------
  private placeWrecks(s: GameState) {
    this.wrecks.clear();
    const cx = wx(OLD_HARBOR.x), cz = wx(OLD_HARBOR.z), y = (x: number, z: number) => this.terrain.y(x, z);
    const put = (b: Builder, x: number, z: number, yaw: number, roll: number, lift: number) => { const g = b.group(); g.position.set(x, y(x, z) + lift, z); g.rotation.set(roll, yaw, 0.03, 'YXZ'); this.wrecks.add(g); };
    put(freighter(true), cx + 2.5, cz + 1.5, 0.7, 0.32, 0.28);
    put(freighter(true), cx - 6, cz + 5, 2.3, -0.26, 0.22);
    for (const [dx, dz, a, r] of [[-2.5, -3, 0.4, 0.5], [5.5, -3.5, 1.9, -0.6], [-5, 0.5, 2.8, 0.45], [1, 6.5, 4.2, 0.6]]) { const b = new Builder(); boat(b, 1.2, hex([0x9a4a34, 0x47697a, 0x6f7a4c, 0x8b7a5a][Math.floor(a) % 4])); put(b, cx + dx, cz + dz, a, r, 0.05); }
    const q = new Builder();
    // Kaimauer mit Pollern und totem Kran
    q.box('beton', 0, -1.5, 0, 13, 2.4, 1.6, [0.72, 0.68, 0.6]).box('pflaster', 0, 0.9, 0, 12.8, 0.05, 1.5, [0.8, 0.76, 0.7]);
    for (let i = 0; i < 6; i++) q.cyl('metall', -5.5 + i * 2.2, 0.9, 0.55, 0.11, 0.25, [0.4, 0.3, 0.25], 9);
    const R = hex(0x7a4a34);
    for (const [x, z] of [[2, -0.5], [3.2, -0.5], [2, 0.5], [3.2, 0.5]]) q.bar('metall', V(x, 0.9, z), V(2.6 + (x - 2.6) * 0.4, 3, z * 0.4), 0.1, R);
    q.box('metall', 2.6, 3, 0, 0.8, 0.6, 0.8, R).bar('metall', V(2.6, 3.4, 0), V(3.6, 4.6, 3), 0.1, R).bar('metall', V(3.6, 4.6, 3), V(3.6, 2.6, 3), 0.02, R);
    put(q, cx - 1, cz - 6, 0.12, 0, 0);
  }

  // ---------- Rauch, Möwen ----------
  private makeSmoke() {
    const g = new THREE.InstancedBufferGeometry(), p = new THREE.PlaneGeometry(1, 1);
    g.index = p.index; g.setAttribute('position', p.getAttribute('position')); g.setAttribute('uv', p.getAttribute('uv'));
    g.setAttribute('aPos', new THREE.InstancedBufferAttribute(new Float32Array(SMOKE_MAX * PUFFS * 4), 4));
    g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(SMOKE_MAX * PUFFS * 3), 3));
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uT: { value: 0 }, uS: { value: softSprite() }, uL: { value: V(1, 1, 1) } },
      vertexShader: /* glsl */ `attribute vec4 aPos; attribute vec3 aSeed; uniform float uT; varying vec2 vUv; varying float vA; varying float vK;
        void main(){ float life = fract(uT * (aSeed.z > 2.5 ? 0.9 : aSeed.z > 1.5 ? 0.30 : 0.085) + aSeed.x); vUv = uv; vK = aSeed.z;
        vec3 c = aPos.xyz; float s = aPos.w;
        if (aSeed.z > 2.5) { float an = aSeed.y * 40.0; c += vec3(cos(an) * life * 0.42, 0.35 * life - 1.15 * life * life, sin(an) * life * 0.42); vA = 0.75 * (1.0 - life * 0.6); }
        else if (aSeed.z > 1.5) { c += vec3(sin(aSeed.y * 40.0) * 2.4, life * 2.6, cos(aSeed.y * 31.0) * 1.6 + life * 1.5); vA = (1.0 - life) * life * 1.5; }
        else { c += vec3(life * life * 5.0 + sin(aSeed.y * 20.0 + life * 5.0) * 0.18, life * 4.2 - life * life * 1.2, life * life * -2.4) * (0.5 + s * 0.5); vA = smoothstep(0.0, 0.06, life) * pow(1.0 - life, 1.7) * 0.62; }
        float size = (aSeed.z > 2.5 ? 0.12 + life * 0.14 : aSeed.z > 1.5 ? 2.2 + life * 3.5 : 0.22 + life * 2.5) * s; float a = aSeed.y * 6.28 + life * (aSeed.y - 0.5) * 3.0;
        vec2 q = mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy * size;
        vec4 mv = modelViewMatrix * vec4(c, 1.0); mv.xy += q; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: /* glsl */ `uniform sampler2D uS; varying vec2 vUv; varying float vA; varying float vK; void main(){ float a = texture2D(uS, vUv).a * vA; vec3 c = vK > 1.5 ? vec3(1.15,1.2,1.22) : mix(vec3(0.34,0.32,0.31), vec3(0.95,0.94,0.92), clamp(vK, 0.0, 1.0)); gl_FragColor = vec4(c * 0.9, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    });
    this.smokeGeo = g;
    this.smoke = new THREE.Mesh(g, m) as unknown as THREE.InstancedMesh;
    this.smoke.frustumCulled = false; this.smoke.renderOrder = 5;
    this.scene.add(this.smoke);
  }
  private emit(s: GameState) {
    const pos = this.smokeGeo.getAttribute('aPos') as THREE.InstancedBufferAttribute, seed = this.smokeGeo.getAttribute('aSeed') as THREE.InstancedBufferAttribute;
    let n = 0;
    const add = (x: number, y: number, z: number, k: number, kind: number) => { if (n >= SMOKE_MAX * PUFFS) return; for (let i = 0; i < PUFFS && n < SMOKE_MAX * PUFFS; i++) { pos.setXYZW(n, x, y, z, k); seed.setXYZ(n, i / PUFFS + hash2(Math.round(x * 9), Math.round(z * 9), 1), hash2(i, Math.round(x * 7 + z * 3), 2), kind); n++; } };
    const roads = new Set(s.roads), v = V(0, 0, 0), light: Partial<Record<BuildingKind, number>> = { haus: 0.8, baeckerei: 0.85, raeucherei: 0.65, forst: 0.8, hof: 0.8, rathaus: 0.8, hafen: 0.8 };
    for (const b of s.buildings) {
      const n2 = BUILDINGS[b.kind].size;
      if (b.kind === 'park') { const y = meanHeight(s, b.x, b.z, n2) * M; add(wx(b.x + 1), y + 1.12, wx(b.z + 1), 1, 3); add(wx(b.x + 1) + 0.02, y + 1.12, wx(b.z + 1), 1, 3); continue; }
      const on = b.owner !== 'player' || (b.kind === 'haus' ? b.pop > 15 && b.id % 3 !== 1 : b.kind === 'rathaus' || b.eff > 0.05);
      if (!on && !b.damaged) continue;
      const m = buildingModel(b.kind, b.tier, Math.floor(hash2(b.x, b.z, 3) * VARIANTS)), y = meanHeight(s, b.x, b.z, n2) * M, r = View.rotationFor(s, b, roads);
      if (b.damaged) { add(wx(b.x + n2 / 2), y + 0.8, wx(b.z + n2 / 2), 1.7, 0); continue; }
      for (const q of m.smoke) { v.set(q[0], q[1], q[2]).applyAxisAngle(UP, r); add(wx(b.x + n2 / 2) + v.x, y + v.y, wx(b.z + n2 / 2) + v.z, q[3], light[b.kind] ?? 0.25); }
    }
    for (const m of this.dam.mist) for (let k = 0; k < 2; k++) add(m.x + (k - 0.5) * 2.5, s.sea * M + 0.3, m.z + 4 + k, 1.3, 2);
    this.smokeGeo.instanceCount = n;
    pos.needsUpdate = true; seed.needsUpdate = true;
  }
  private makeGulls(): THREE.InstancedMesh {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.12, 0, 0, -0.14, 0.42, 0.06, -0.02, 0, 0, 0.12, -0.42, 0.06, -0.02, 0, 0, -0.14, 0, 0.02, 0.22, 0.045, 0, -0.2, -0.045, 0, -0.2], 3));
    g.computeVertexNormals();
    const m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: 0xf4f6f6, side: THREE.DoubleSide, roughness: 0.8 }), 26);
    m.frustumCulled = false;
    return m;
  }

  // ---------- Schiffe ----------
  private syncShips(s: GameState, day: number) {
    const alive = new Set<number>();
    const ports = s.buildings.filter((b) => b.owner === 'player' && (b.kind === 'hafen' || b.kind === 'luftschiffhafen'));
    let berth = 0, mast = 0;
    for (const q of s.ships) {
      const homes = ports.filter((p) => p.kind === (q.kind === 'frachter' ? 'hafen' : 'luftschiffhafen'));
      if (!homes.length) continue;
      alive.add(q.id);
      let g = this.ships.get(q.id);
      if (!g) { g = (q.kind === 'frachter' ? freighter() : zeppelin()).group(); this.ships.set(q.id, g); this.scene.add(g); }
      const idx = q.kind === 'frachter' ? berth++ : mast++, home = homes[Math.floor(idx / (q.kind === 'frachter' ? 3 : 2)) % homes.length], n = BUILDINGS[home.kind].size;
      const air = q.kind === 'zeppelin', hx = wx(home.x + n / 2), hz = wx(home.z + n / 2), y0 = meanHeight(s, home.x, home.z, n) * M;
      const t = q.phase === 'idle' ? 0 : Math.min(1, (q.t + day) / q.total), away = q.phase === 'out' ? t : q.phase === 'back' ? 1 - t : 0;
      if (air) {
        const k = Math.min(1, away * 2.6), e = k * k * (3 - 2 * k), a = q.id * 1.9;
        const p = V(hx + 5.5 + idx * 1.5, y0 + 5.6, hz + 5.2 - idx * 4).lerp(V(hx + Math.sin(a) * 330, 38, hz + Math.cos(a) * 330 + 60), e);
        p.y += Math.sin(this.time * 0.5 + q.id) * 0.18;
        g.visible = k < 0.99;
        g.position.copy(p); g.rotation.y = q.phase === 'back' ? a + Math.PI / 2 : k > 0.02 ? a - Math.PI / 2 : 0;
      } else {
        const lane = this.lane(s, home, idx), k = Math.min(1, away * 2.2), at = lane.at(k), ahead = lane.at(Math.min(1, k + 0.01));
        g.visible = k < 0.995 && (home.wet || q.phase !== 'idle');
        g.position.set(at.x, s.sea * M + 0.12 + Math.sin(this.time * 0.9 + q.id) * 0.05, at.y);
        const yaw = Math.atan2(-(ahead.y - at.y), ahead.x - at.x) + (q.phase === 'back' ? Math.PI : 0);
        g.rotation.set(Math.sin(this.time * 0.7 + q.id) * 0.025, yaw, Math.sin(this.time * 0.55 + q.id * 2) * 0.012, 'YXZ');
      }
    }
    for (const [id, g] of this.ships) if (!alive.has(id)) { this.scene.remove(g); this.ships.delete(id); }
  }
  private lanes = new Map<string, { at: (t: number) => { x: number; y: number } }>();
  /** Fahrrinne: vom Hafen durch tiefes Wasser bis an den Rand. */
  private lane(s: GameState, b: Building, idx: number) {
    const key = `${s.seed}:${b.id}:${idx}:${Math.round(s.sea)}`;
    const c = this.lanes.get(key);
    if (c) return c;
    if (this.lanes.size > 40) this.lanes.clear();
    const w = getWorld(s.seed), n = 3, start = (b.z + 1) * N + b.x + 1, prev = new Map<number, number>([[start, -1]]);
    let queue = [start], end = start;
    const deep = (t: number) => w.tile[t] < s.sea - 1.2;
    outer: while (queue.length) {
      const next: number[] = [];
      for (const t of queue) {
        const x = t % N, z = (t - x) / N;
        for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
          const X = x + i, Z = z + j, u = Z * N + X;
          if (X < 0 || Z < 24 || X >= N || Z >= N || prev.has(u)) continue;
          const close = Math.max(Math.abs(X - b.x - 1), Math.abs(Z - b.z - 1)) <= 11;
          if (!deep(u) && !close) continue;
          prev.set(u, t);
          if (deep(u) && (X < 2 || X > N - 3 || Z > N - 3)) { end = u; break outer; }
          next.push(u);
        }
      }
      queue = next;
    }
    let pts: THREE.Vector2[] = [];
    for (let t = end; t !== -1; t = prev.get(t)!) pts.push(new THREE.Vector2(wx((t % N) + 0.5), wx(Math.floor(t / N) + 0.5)));
    pts.reverse();
    // Liegeplatz: erstes tiefes Feld neben dem Hafen
    let k = pts.findIndex((p) => this.terrain.y(p.x, p.y) < s.sea * M - 0.45);
    if (k < 0) k = Math.min(3, pts.length - 1);
    pts = pts.slice(k);
    if (pts.length < 2) pts = [new THREE.Vector2(wx(b.x + n + 2), wx(b.z + 1)), new THREE.Vector2(wx(b.x + n + 2), 200)];
    const a = pts[0], o = pts[pts.length - 1].clone();
    pts[0] = new THREE.Vector2(a.x + (idx % 3) * 0.4, a.y + ((idx % 3) - 1) * 1.9);
    pts.push(o.clone().multiplyScalar(2.6));
    const curve = new THREE.SplineCurve(pts.filter((_, i) => i % 3 === 0 || i > pts.length - 3));
    const lane = { at: (t: number) => { const p = curve.getPointAt(Math.min(1, Math.max(0, t))); return { x: p.x, y: p.y }; } };
    this.lanes.set(key, lane);
    return lane;
  }

  // ---------- Vorschau und Markierung ----------
  setGhost(s: GameState, kind: BuildingKind | null, x = 0, z = 0, good = false) {
    const key = kind ? `${kind}` : '';
    if (key !== this.ghostKey) {
      this.ghost.clear(); this.ghostKey = key;
      if (kind) {
        const m = new THREE.MeshStandardMaterial({ color: 0x9cff9c, transparent: true, opacity: 0.55, roughness: 0.8, emissive: 0x2a6a2a });
        for (const p of buildingModel(kind).b.parts()) if (p.mat !== 'nadel' && p.mat !== 'laub') this.ghost.add(new THREE.Mesh(p.geo, m));
        const n = BUILDINGS[kind].size * TILE, plate = new THREE.Mesh(new THREE.PlaneGeometry(n, n).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.35, depthTest: false }));
        plate.renderOrder = 8; plate.name = 'platte'; this.ghost.add(plate);
      }
    }
    this.ghost.visible = !!kind;
    if (!kind) return;
    const n = BUILDINGS[kind].size, cx = wx(x + n / 2), cz = wx(z + n / 2);
    this.ghost.position.set(cx, Math.max(meanHeight(s, Math.max(0, Math.min(N - n, x)), Math.max(0, Math.min(N - n, z)), n) * M, s.sea * M) + 0.06, cz);
    this.ghost.rotation.y = View.rotationFor(s, { x, z, kind });
    this.ghost.children.forEach((c) => { const m = (c as THREE.Mesh).material as THREE.MeshStandardMaterial; m.color.setHex(good ? 0x8dff9a : 0xff6a55); if (m.emissive) m.emissive.setHex(good ? 0x1f5a28 : 0x7a1c10); });
  }
  setMarker(s: GameState, b: Building | null) {
    this.marker.visible = !!b;
    if (!b) return;
    const n = BUILDINGS[b.kind].size;
    this.marker.position.set(wx(b.x + n / 2), meanHeight(s, b.x, b.z, n) * M + 0.12, wx(b.z + n / 2));
    this.marker.scale.setScalar(n * TILE * 0.68);
  }
  readonly damZ = DAM_Z;
  overlay = 0;
  selectedParcel: number | null = null;
  private overlayKey = '';

  // ---------- Kamera ----------
  pan(dx: number, dy: number) {
    const k = (this.cam.dist * 2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2))) / this.canvas.clientHeight, c = Math.cos(this.cam.yaw), s = Math.sin(this.cam.yaw), fy = dy * 1.35;
    this.cam.x -= (dx * c + fy * s) * k; this.cam.z -= (-dx * s + fy * c) * k;
    this.clamp();
  }
  zoom(f: number) { this.cam.dist = Math.min(185, Math.max(11, this.cam.dist * f)); }
  rotate(dx: number, dy = 0) { this.cam.yaw -= dx; this.cam.tilt = Math.max(-0.25, Math.min(0.55, this.cam.tilt + dy)); }
  focus(tileX: number, tileZ: number, dist?: number) { this.cam.x = wx(tileX); this.cam.z = wx(tileZ); if (dist) this.cam.dist = dist; this.clamp(); }
  private clamp() { this.cam.x = Math.max(-118, Math.min(118, this.cam.x)); this.cam.z = Math.max(-92, Math.min(118, this.cam.z)); }
  private place(dt: number, s: GameState) {
    const k = 1 - Math.exp(-dt * 7), n = this.now, c = this.cam;
    n.x += (c.x - n.x) * k; n.z += (c.z - n.z) * k; n.dist += (c.dist - n.dist) * k; n.yaw += (c.yaw - n.yaw) * k; n.tilt += (c.tilt - n.tilt) * k;
    const pitch = Math.max(0.14, Math.min(1.35, 0.42 + 0.34 * Math.min(1, Math.max(0, (n.dist - 14) / 120)) + n.tilt));
    const gy = Math.max(this.terrain.y(n.x, n.z), s.sea * M) + 0.8;
    const p = V(n.x + Math.sin(n.yaw) * Math.cos(pitch) * n.dist, gy + Math.sin(pitch) * n.dist, n.z + Math.cos(n.yaw) * Math.cos(pitch) * n.dist);
    p.y = Math.max(p.y, Math.max(this.terrain.y(p.x, p.z), s.sea * M) + 1.4);
    this.camera.position.copy(p);
    this.camera.lookAt(n.x, gy, n.z);
    // Schatten folgen dem Blick
    const r = Math.min(120, Math.max(18, n.dist * 0.95)), sc = this.sun.shadow.camera;
    if (Math.abs(sc.right - r) > r * 0.08) { sc.left = -r; sc.right = r; sc.top = r; sc.bottom = -r; sc.near = 10; sc.far = 420; sc.updateProjectionMatrix(); }
    const snap = (r * 2) / 256, f = V(n.x - Math.sin(n.yaw) * r * 0.25, gy, n.z - Math.cos(n.yaw) * r * 0.25);
    f.x = Math.round(f.x / snap) * snap; f.z = Math.round(f.z / snap) * snap; f.y = -6;
    this.sun.target.position.copy(f);
    this.sun.position.copy(f).addScaledVector(this.sunDir, 200);
  }

  /** Weltpunkt unter dem Zeiger; Gebäude zählen mit ihrer Höhe. */
  pick(px: number, py: number, s: GameState): Hit | null {
    const r = this.canvas.getBoundingClientRect(), v = new THREE.Vector2(((px - r.left) / r.width) * 2 - 1, -((py - r.top) / r.height) * 2 + 1), ray = new THREE.Raycaster();
    ray.setFromCamera(v, this.camera);
    const o = ray.ray.origin, d = ray.ray.direction, occ = occupancy(s), sea = s.sea * M;
    let ground: Hit | null = null, building: number | null = null;
    for (let t = 1; t < 600; t += Math.max(0.12, t * 0.004)) {
      const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t, ix = Math.floor(tx(x)), iz = Math.floor(tx(z)), g = Math.max(this.terrain.y(x, z), sea);
      const inside = ix >= 0 && iz >= 0 && ix < N && iz < N;
      if (building === null && inside) { const id = occ[iz * N + ix]; if (id > 0) { const b = s.buildings.find((q) => q.id === id); if (b && y < g + buildingModel(b.kind, b.tier, Math.floor(hash2(b.x, b.z, 3) * VARIANTS)).height * 0.75) building = id; } }
      if (y <= g) { if (!inside) return null; ground = { x, z, tx: tx(x), tz: tx(z), building }; break; }
    }
    return ground;
  }
  /** Bildschirmpunkt eines Feldes, für Beschriftungen. */
  project(tileX: number, tileZ: number, lift = 0): { x: number; y: number; visible: boolean } {
    const x = wx(tileX), z = wx(tileZ), p = V(x, Math.max(this.terrain.y(x, z), this.seaShown * M) + lift, z).project(this.camera), w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    return { x: (p.x * 0.5 + 0.5) * w, y: (-p.y * 0.5 + 0.5) * h, visible: p.z < 1 && Math.abs(p.x) < 1.05 && Math.abs(p.y) < 1.05 };
  }
  projectPoint(x: number, y: number, z: number) { const p = V(x, y, z).project(this.camera); return { x: (p.x * 0.5 + 0.5) * this.canvas.clientWidth, y: (-p.y * 0.5 + 0.5) * this.canvas.clientHeight, visible: p.z < 1 && Math.abs(p.x) < 1 && Math.abs(p.y) < 1 }; }

  /** Ein Bild zeichnen. dayPart: Bruchteil des laufenden Tages. */
  render(s: GameState, dt: number, dayPart: number) {
    this.time += dt; this.frames++;
    this.seaShown += (s.sea - this.seaShown) * Math.min(1, dt * 1.5);
    const y = this.seaShown * M;
    this.water.inner.position.y = y; this.water.outer.position.y = 0;
    this.water.u.uTime.value = this.time; this.dam.time.value = this.time;
    this.terrain.uniforms.uSea.value = this.seaShown;
    this.sky.material.uniforms.time.value = this.time * 60;
    if (this.frames % 20 === 1 || this.envSeason < 0) this.seasonLight(s);
    if (s.rev !== this.seenRev) { this.syncCity(s); this.where = this.placeOf(s); this.life.sync(s, this.where); this.seenRev = s.rev; this.seenTreeDay = -99; this.emit(s); }
    if (Math.abs(s.day - this.seenTreeDay) >= DAYS_PER_SEASON / 2) { this.syncTrees(s); this.seenTreeDay = s.day; }
    if (this.frames % 90 === 0) this.emit(s);
    this.syncShips(s, dayPart);
    WIND.time.value = this.time; this.terrain.uniforms.uClock.value = this.time;
    this.life.update(s, dt, this.time, this.now, this.winter, this.where);
    const ov = this.terrain.uniforms.uOverlay;
    ov.value += (this.overlay - ov.value) * Math.min(1, dt * 8);
    if (this.overlay > 0) { const key = `${s.rev}:${Math.floor(s.sea)}:${this.selectedParcel}:${s.parcels.filter((p) => p.owner).length}`; if (key !== this.overlayKey) { this.overlayKey = key; this.terrain.paintParcels(s, this.selectedParcel); } }
    const mt = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    for (let i = 0; i < 26; i++) { const a = this.time * (0.12 + (i % 5) * 0.02) + i * 1.7, R = 8 + (i % 7) * 3.2, c = i % 3; const cx = [wx(OLD_HARBOR.x), wx(48), wx(66)][c], cz = [wx(OLD_HARBOR.z + 10), wx(92), wx(44)][c]; e.set(0, -a, Math.sin(this.time * 5 + i) * 0.35); q.setFromEuler(e); mt.compose(V(cx + Math.cos(a) * R, y + 6 + (i % 6) * 1.3 + Math.sin(a * 2) * 0.8, cz + Math.sin(a) * R), q, V(1, 1, 1)); this.gulls.setMatrixAt(i, mt); }
    this.gulls.instanceMatrix.needsUpdate = true;
    ((this.smoke.material as unknown as THREE.ShaderMaterial).uniforms.uT as THREE.IUniform).value = this.time;
    this.place(dt, s);
    if (this.composer) this.composer.render(dt); else this.renderer.render(this.scene, this.camera);
  }
}

/** Drehung, bei der die Vorderseite zum nächsten Wasser zeigt. */
function waterSide(s: GameState, x: number, z: number, n: number): number {
  const w = getWorld(s.seed);
  let best = 0, bd = 1e9;
  [[0, 1], [1, 0], [0, -1], [-1, 0]].forEach(([i, j], k) => {
    for (let d = 1; d < 14; d++) {
      const X = Math.floor(x + n / 2 + i * (n / 2 + d)), Z = Math.floor(z + n / 2 + j * (n / 2 + d));
      if (X < 0 || Z < 0 || X >= N || Z >= N) break;
      if (w.tile[Z * N + X] < s.sea - 0.5) { if (d < bd) { bd = d; best = k; } break; }
    }
  });
  return (best * Math.PI) / 2;
}
