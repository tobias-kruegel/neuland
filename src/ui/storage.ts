import { deserialize, serialize } from '../sim/save';
import { population, seasonName, year } from '../sim/core';
import type { GameState } from '../sim/types';
import type { Quality } from '../render/view';
/** Spielstände und Einstellungen liegen nur im Browser dieses Geräts. */
const KEY = 'inselspiel';
export const SLOTS = ['auto', '1', '2', '3'] as const;
export type Slot = (typeof SLOTS)[number];
const read = (k: string) => { try { return localStorage.getItem(`${KEY}.${k}`); } catch { return null; } };
const write = (k: string, v: string) => { try { localStorage.setItem(`${KEY}.${k}`, v); return true; } catch { return false; } };

export const slotName = (n: Slot) => (n === 'auto' ? 'Automatisch' : `Platz ${n}`);
export function save(n: Slot, s: GameState): boolean {
  return write('stand.' + n, serialize(s)) && write('info.' + n, `${seasonName(s)} ${year(s)}, ${population(s)} Einwohner`);
}
export const info = (n: Slot) => (read('stand.' + n) ? read('info.' + n) ?? 'Spielstand' : null);
export function load(n: Slot) {
  const t = read('stand.' + n);
  return t ? deserialize(t) : { ok: false as const, reason: 'Dieser Platz ist leer.' };
}
export interface Settings { quality: Quality; sound: boolean; life: boolean }
export function loadSettings(): Settings {
  const d: Settings = { quality: 'hoch', sound: true, life: true };
  try {
    const p = JSON.parse(read('einstellungen') ?? '{}') as Partial<Settings>;
    if (p.quality === 'niedrig' || p.quality === 'mittel' || p.quality === 'hoch') d.quality = p.quality;
    if (typeof p.sound === 'boolean') d.sound = p.sound;
    if (typeof p.life === 'boolean') d.life = p.life;
  } catch { /* unlesbar: Voreinstellung */ }
  return d;
}
export const saveSettings = (s: Settings) => write('einstellungen', JSON.stringify(s));
