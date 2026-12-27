import { N } from '../sim/world';
/** Ein Feld misst zwei Einheiten, ein Höhenmeter 0,26 Einheiten. */
export const TILE = 2;
export const M = 0.26;
export const HALF = N / 2;
export const wx = (tx: number) => (tx - HALF) * TILE;
export const tx = (x: number) => x / TILE + HALF;
