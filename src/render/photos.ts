/** Aufbereitete CC0-Fototexturen (Herkunft: THIRD_PARTY.md, Aufbereitung: scripts/texturen.mjs). */
import * as THREE from 'three';

const URLS = import.meta.glob<string>('../assets/texturen/*.webp', { eager: true, query: '?url', import: 'default' });
const loaded = new Map<string, THREE.Texture>();
const prepare = (t: THREE.Texture, srgb: boolean) => {
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
};
/** Vor dem Aufbau der Welt aufrufen. Fehlt eine Datei, springt das selbst erzeugte Muster ein. */
export async function loadPhotos(): Promise<void> {
  const loader = new THREE.TextureLoader();
  await Promise.all(Object.entries(URLS).map(async ([path, url]) => {
    const name = path.slice(path.lastIndexOf('/') + 1, -5);
    try { loaded.set(name, prepare(await loader.loadAsync(url), name.endsWith('-farbe'))); } catch { console.warn(`Textur ${name} fehlt, das Ersatzmuster springt ein.`); }
  }));
}
export const photoCount = () => loaded.size;
export type Surface = { map: THREE.Texture; normalMap: THREE.Texture };
export function photo(name: string, fallback: () => Surface): Surface {
  const map = loaded.get(name + '-farbe'), normalMap = loaded.get(name + '-normal');
  return map && normalMap ? { map, normalMap } : fallback();
}
/** Bodenfoto; mittlere Helligkeit linear GROUND_MEAN, ersatzweise eine gleichmäßige Fläche. */
export function groundPhoto(name: string): THREE.Texture {
  const t = loaded.get(name + '-farbe');
  if (t) return t;
  const flat = prepare(new THREE.DataTexture(new Uint8Array([153, 153, 153, 255]), 1, 1), true);
  flat.needsUpdate = true;
  return flat;
}
/** sRGB 0,6 in linearem Licht, wie in scripts/texturen.mjs festgelegt */
export const GROUND_MEAN = 0.319;
