import type { GoodId, BuildingKind, InventionId, HarborId, RivalId, PartyId } from './data';

export type Owner = 'player' | RivalId;
export type Certainty = 'keine' | 'vermutet' | 'sicher';
export type Deposit = 'salz' | 'oel' | 'kupfer';

export interface Building {
  id: number;
  kind: BuildingKind;
  x: number;
  z: number;
  owner: Owner;
  day: number;
  paused: boolean;
  /** Fortschritt des laufenden Arbeitsgangs, 0..1 */
  progress: number;
  /** aktueller Grund für Stillstand oder Minderleistung */
  block: string | null;
  /** zuletzt erreichte Leistung, 0..1+ */
  eff: number;
  wet: boolean;
  soil: number;
  tier: number;
  pop: number;
  up: number;
  down: number;
  /** null: noch nicht gebohrt */
  drill: number | null;
  damaged: boolean;
}
export interface ParcelState {
  owner: Owner | null;
  truth: Record<Deposit, boolean>;
  known: Record<Deposit, Certainty>;
}
export interface Rival {
  money: number;
  relation: number;
  tradePact: boolean;
  truce: boolean;
  rumorUntil: number;
  jamUntil: number;
}
export interface CargoLine { good: GoodId; n: number }
export interface Ship {
  id: number;
  kind: 'frachter' | 'zeppelin';
  name: string;
  phase: 'idle' | 'out' | 'back';
  harbor: HarborId | null;
  /** vergangene und gesamte Reisetage der aktuellen Teilstrecke */
  t: number;
  total: number;
  sell: CargoLine[];
  buy: CargoLine[];
  cargo: Partial<Record<GoodId, number>>;
  proceeds: number;
  repeat: boolean;
  meetAt: number;
}
export interface Auction {
  parcel: number;
  price: number;
  leader: Owner | null;
  strikes: number;
  limits: Record<RivalId, number>;
  playerOut: boolean;
  rounds: number;
  done: boolean;
  log: string[];
}
export interface Conference {
  proposal: number;
  peace: boolean;
  favors: Record<PartyId, number>;
  gifts: Record<PartyId, number>;
  delivered: Record<PartyId, boolean>;
  result: null | { accepted: boolean; peace: boolean; drop: number; votes: Record<string, boolean> };
}
export type Pending =
  | { type: 'report' }
  | { type: 'conference' }
  | { type: 'auction' }
  | { type: 'encounter'; ship: number; toll: number; chance: number }
  | { type: 'fire'; building: number }
  | { type: 'end'; won: boolean; reason: string };

export interface Report {
  year: number;
  income: Record<string, number>;
  expense: Record<string, number>;
  treasury: number;
  pop: number;
  mood: number;
  sea: number;
  parcels: number;
  promoted: number | null;
}
export interface NewsItem { day: number; kind: 'gut' | 'info' | 'warnung'; text: string; x?: number; z?: number }

export interface GameState {
  version: number;
  seed: number;
  rng: number;
  day: number;
  sea: number;
  yearDrop: number;
  nextDrop: number;
  peace: boolean;
  /** Meeresspiegel zu Beginn jedes Spieljahres */
  seaLog: number[];
  treasury: number;
  taxRate: number;
  grainPrice: number;
  stock: Record<GoodId, number>;
  trend: Record<GoodId, number>;
  supply: Record<GoodId, number>;
  buildings: Building[];
  roads: number[];
  /** steigt bei jeder Änderung an Gebäuden oder Wegen */
  rev: number;
  nextId: number;
  parcels: ParcelState[];
  rivals: Record<RivalId, Rival>;
  fisherRelation: number;
  mood: number;
  moodParts: { name: string; value: number }[];
  scandal: number;
  rank: number;
  ships: Ship[];
  prices: Record<HarborId, Record<GoodId, { drift: number; pressure: number }>>;
  warned: string[];
  inventions: InventionId[];
  research: InventionId | null;
  knowledge: number;
  progress: Partial<Record<InventionId, number>>;
  auction: Auction | null;
  lastRequest: number;
  conference: Conference | null;
  giftsThisYear: Record<PartyId, number>;
  ledger: { income: Record<string, number>; expense: Record<string, number> };
  reports: Report[];
  debtYears: number;
  angryYears: number;
  pending: Pending[];
  news: NewsItem[];
  goal: number;
  goalsOn: boolean;
  done: Record<string, number>;
  over: boolean;
  won: boolean;
}
export type Result = { ok: true } | { ok: false; reason: string };
