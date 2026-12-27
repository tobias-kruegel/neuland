import { GOOD_IDS } from './data';
import { SAVE_VERSION } from './game';
import type { GameState } from './types';

export const serialize = (s: GameState): string => JSON.stringify(s);
/** Liest einen Spielstand vollständig oder gar nicht. */
export function deserialize(text: string): { ok: true; state: GameState } | { ok: false; reason: string } {
  let s: GameState;
  try {
    s = JSON.parse(text) as GameState;
  } catch {
    return { ok: false, reason: 'Der Spielstand ist beschädigt.' };
  }
  if (!s || typeof s !== 'object' || typeof s.version !== 'number') return { ok: false, reason: 'Das ist kein Spielstand.' };
  if (s.version !== SAVE_VERSION) return { ok: false, reason: 'Der Spielstand stammt aus einer anderen Spielversion.' };
  const sound = Number.isFinite(s.seed) && Number.isFinite(s.day) && Number.isFinite(s.treasury) && Number.isFinite(s.sea) &&
    Array.isArray(s.buildings) && Array.isArray(s.parcels) && Array.isArray(s.pending) && Array.isArray(s.ships) &&
    !!s.stock && GOOD_IDS.every((g) => Number.isFinite(s.stock[g])) && !!s.rivals && !!s.prices && !!s.ledger;
  return sound ? { ok: true, state: s } : { ok: false, reason: 'Der Spielstand ist unvollständig.' };
}
