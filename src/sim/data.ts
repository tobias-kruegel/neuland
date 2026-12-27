export const DAYS_PER_SEASON = 24;
export const DAYS_PER_YEAR = DAYS_PER_SEASON * 4;
export const START_YEAR = 1931;
export const SEASONS = ['Frühling', 'Sommer', 'Herbst', 'Winter'] as const;

// ---------- Waren ----------
export const GOODS = {
  holz: { name: 'Holz', price: 12 },
  ziegel: { name: 'Ziegel', price: 22 },
  fisch: { name: 'Fisch', price: 14 },
  getreide: { name: 'Getreide', price: 10 },
  salz: { name: 'Salz', price: 12 },
  brot: { name: 'Brot', price: 30 },
  salzfisch: { name: 'Salzfisch', price: 34 },
  oel: { name: 'Rohöl', price: 26 },
  kerosin: { name: 'Kerosin', price: 48 },
  kupfer: { name: 'Kupfer', price: 40 },
  glas: { name: 'Glas', price: 58 },
  radio: { name: 'Radio', price: 190 },
} as const;
export type GoodId = keyof typeof GOODS;
export const GOOD_IDS = Object.keys(GOODS) as GoodId[];

// ---------- Bewohner ----------
export interface Tier { name: string; plural: string; cap: number; taxBase: number; needs: Partial<Record<GoodId, number>> }
/** Bedarf je 100 Bewohner und Tag. */
export const TIERS: Tier[] = [
  { name: 'Siedler', plural: 'Siedler', cap: 60, taxBase: 60, needs: { fisch: 0.5 } },
  { name: 'Handwerker', plural: 'Handwerker', cap: 100, taxBase: 100, needs: { fisch: 0.5, brot: 0.4 } },
  { name: 'Bürger', plural: 'Bürger', cap: 150, taxBase: 165, needs: { fisch: 0.45, brot: 0.4, salzfisch: 0.2, kerosin: 0.25 } },
  { name: 'Städter', plural: 'Städter', cap: 220, taxBase: 260, needs: { fisch: 0.4, brot: 0.4, salzfisch: 0.2, kerosin: 0.25, glas: 0.08, radio: 0.04 } },
];

// ---------- Gebäude ----------
export type BuildingKind =
  | 'rathaus' | 'haus' | 'lager' | 'park' | 'akademie' | 'feuerwache'
  | 'forst' | 'ziegelei' | 'fischerei' | 'hof' | 'baeckerei' | 'saline' | 'raeucherei'
  | 'bohrturm' | 'raffinerie' | 'mine' | 'glashuette' | 'radiowerk' | 'hafen' | 'luftschiffhafen';
export type BuildGroup = 'Wohnen' | 'Versorgung' | 'Rohstoffe' | 'Industrie' | 'Verkehr';
export interface BuildingDef {
  name: string;
  size: number;
  group: BuildGroup;
  cost: number;
  mat: Partial<Record<GoodId, number>>;
  workers: number;
  /** Unterhalt je Jahr */
  upkeep: number;
  /** Tage je Arbeitsgang */
  days?: number;
  in?: Partial<Record<GoodId, number>>;
  out?: Partial<Record<GoodId, number>>;
  needsWater?: boolean;
  soil?: boolean;
  deposit?: 'salz' | 'oel' | 'kupfer';
  fire?: boolean;
  text: string;
}
export const BUILDINGS: Record<BuildingKind, BuildingDef> = {
  rathaus: { name: 'Rathaus', size: 3, group: 'Wohnen', cost: 0, mat: {}, workers: 0, upkeep: 400, text: 'Sitz der Verwaltung und erstes Lager.' },
  haus: { name: 'Wohnhaus', size: 2, group: 'Wohnen', cost: 350, mat: { holz: 4 }, workers: 0, upkeep: 0, text: 'Hier ziehen Menschen ein. Gut versorgte Häuser steigen auf.' },
  park: { name: 'Promenade', size: 2, group: 'Wohnen', cost: 700, mat: { holz: 4, ziegel: 2 }, workers: 4, upkeep: 220, text: 'Grün und Brunnen heben die Volkslaune.' },
  akademie: { name: 'Akademie', size: 3, group: 'Wohnen', cost: 2600, mat: { holz: 10, ziegel: 16 }, workers: 30, upkeep: 900, text: 'Erzeugt Wissen für Erfindungen.' },
  feuerwache: { name: 'Feuerwache', size: 2, group: 'Wohnen', cost: 1100, mat: { holz: 6, ziegel: 8 }, workers: 10, upkeep: 380, text: 'Senkt Brandgefahr und Schaden im Umkreis.' },
  fischerei: { name: 'Fischerei', size: 2, group: 'Versorgung', cost: 600, mat: { holz: 5 }, workers: 22, upkeep: 260, days: 2, out: { fisch: 6 }, needsWater: true, text: 'Fängt Fisch. Braucht Wasser in der Nähe.' },
  hof: { name: 'Getreidehof', size: 3, group: 'Versorgung', cost: 800, mat: { holz: 6 }, workers: 18, upkeep: 240, days: 4, out: { getreide: 11 }, soil: true, text: 'Baut Getreide an. Frischer Meeresboden ist anfangs versalzen.' },
  baeckerei: { name: 'Bäckerei', size: 2, group: 'Versorgung', cost: 900, mat: { holz: 5, ziegel: 4 }, workers: 16, upkeep: 300, days: 2, in: { getreide: 5, salz: 1 }, out: { brot: 5 }, text: 'Backt Brot aus Getreide und Salz.' },
  raeucherei: { name: 'Räucherei', size: 2, group: 'Versorgung', cost: 1000, mat: { holz: 6, ziegel: 5 }, workers: 18, upkeep: 320, days: 2, in: { fisch: 3, salz: 2 }, out: { salzfisch: 3 }, text: 'Macht Fisch mit Salz haltbar.' },
  forst: { name: 'Forsthaus', size: 2, group: 'Rohstoffe', cost: 450, mat: {}, workers: 14, upkeep: 180, days: 2, out: { holz: 5 }, soil: true, text: 'Schlägt und pflanzt Holz. Wächst am besten auf altem Boden.' },
  ziegelei: { name: 'Ziegelei', size: 2, group: 'Rohstoffe', cost: 800, mat: { holz: 8 }, workers: 18, upkeep: 280, days: 2, in: { holz: 1 }, out: { ziegel: 4 }, text: 'Brennt Ziegel aus Meereston. Verheizt Holz.' },
  saline: { name: 'Saline', size: 3, group: 'Rohstoffe', cost: 900, mat: { holz: 6 }, workers: 22, upkeep: 260, days: 2, out: { salz: 6 }, deposit: 'salz', text: 'Gewinnt Salz in flachen Becken. Braucht ein Salzvorkommen.' },
  mine: { name: 'Kupfermine', size: 2, group: 'Rohstoffe', cost: 2200, mat: { holz: 14, ziegel: 8 }, workers: 30, upkeep: 620, days: 3, out: { kupfer: 5 }, deposit: 'kupfer', text: 'Fördert Kupfererz. Braucht ein Kupfervorkommen.' },
  bohrturm: { name: 'Bohrturm', size: 2, group: 'Rohstoffe', cost: 2400, mat: { holz: 16 }, workers: 20, upkeep: 560, days: 2, out: { oel: 5 }, deposit: 'oel', fire: true, text: 'Fördert Rohöl, sobald du die Bohrung gelenkt hast.' },
  raffinerie: { name: 'Raffinerie', size: 3, group: 'Industrie', cost: 3000, mat: { holz: 8, ziegel: 22 }, workers: 28, upkeep: 760, days: 2, in: { oel: 6 }, out: { kerosin: 6 }, fire: true, text: 'Macht aus Rohöl Kerosin für Lampen.' },
  glashuette: { name: 'Glashütte', size: 2, group: 'Industrie', cost: 2400, mat: { holz: 8, ziegel: 16 }, workers: 24, upkeep: 620, days: 2, in: { salz: 3, holz: 2 }, out: { glas: 2 }, text: 'Schmilzt Glas aus Sand, Salz und Holzasche.' },
  radiowerk: { name: 'Radiowerk', size: 3, group: 'Industrie', cost: 5200, mat: { holz: 12, ziegel: 28, glas: 6 }, workers: 44, upkeep: 1300, days: 4, in: { kupfer: 4, glas: 2, holz: 2 }, out: { radio: 2 }, text: 'Baut Radios aus Kupfer, Glas und Holz.' },
  lager: { name: 'Lagerhaus', size: 2, group: 'Verkehr', cost: 700, mat: { holz: 8, ziegel: 4 }, workers: 6, upkeep: 160, text: 'Erhöht den Lagerplatz jeder Ware um 120.' },
  hafen: { name: 'Hafen', size: 3, group: 'Verkehr', cost: 1800, mat: { holz: 18 }, workers: 20, upkeep: 420, needsWater: true, text: 'Heimat für drei Frachter. Braucht Wasser in der Nähe.' },
  luftschiffhafen: { name: 'Luftschiffhafen', size: 4, group: 'Verkehr', cost: 4800, mat: { holz: 24, ziegel: 18 }, workers: 26, upkeep: 900, text: 'Halle und Ankermast für zwei Zeppeline.' },
};
export const BUILD_KINDS = (Object.keys(BUILDINGS) as BuildingKind[]).filter((k) => k !== 'rathaus');
export const BASE_STORAGE = 180;
export const STORAGE_PER_LAGER = 120;
/** größter erlaubter Höhenunterschied unter einem Gebäude, je Feldbreite */
export const MAX_SLOPE = 3.6;

// ---------- Ränge ----------
export interface RankDef {
  name: string; bonus: number; pop?: number; mood?: number; parcels?: number; citizens?: number; urban?: number;
  treasury?: number; pacts?: number; peace?: boolean;
}
export const RANKS: RankDef[] = [
  { name: 'Siedler', bonus: 0 },
  { name: 'Vorsteher', bonus: 2000, pop: 700 },
  { name: 'Bürgermeister', bonus: 3000, pop: 1500, mood: 50 },
  { name: 'Landrat', bonus: 5000, pop: 2300, mood: 50, parcels: 8 },
  { name: 'Gouverneur', bonus: 8000, pop: 3300, mood: 50, citizens: 600 },
  { name: 'Minister', bonus: 12000, pop: 4500, mood: 55, urban: 500, treasury: 30000, pacts: 1 },
  { name: 'Präsident', bonus: 25000, pop: 6000, mood: 60, parcels: 12, peace: true },
];

// ---------- Handel ----------
export type HarborId = 'salin' | 'lindhaven' | 'morgenrot' | 'brisa' | 'nordfjell';
export interface HarborDef { name: string; text: string; days: number; risk: number; minSea: number; mult: Partial<Record<GoodId, number>> }
export const HARBORS: Record<HarborId, HarborDef> = {
  salin: { name: 'Port Salin', text: 'Alte Salzstadt am flachen Südufer', days: 5, risk: 0.1, minSea: -54,
    mult: { salz: 0.6, salzfisch: 0.8, holz: 1.5, brot: 1.2, ziegel: 1.2, getreide: 1.25, kupfer: 1.15 } },
  lindhaven: { name: 'Lindhaven', text: 'Holz und Handwerk in den Schären', days: 6, risk: 0.08, minSea: -66,
    mult: { holz: 0.65, ziegel: 0.8, salz: 1.45, fisch: 0.8, kerosin: 1.3, glas: 1.2, brot: 0.85, radio: 1.1 } },
  morgenrot: { name: 'Kap Morgenrot', text: 'Tiefseehafen mit großer Werft', days: 8, risk: 0.18, minSea: -999,
    mult: { oel: 1.45, kerosin: 0.85, kupfer: 0.75, radio: 1.2, salzfisch: 1.35, getreide: 1.2, fisch: 1.3 } },
  brisa: { name: 'Santa Brisa', text: 'Reiche Badeinsel, zahlt für Feines', days: 10, risk: 0.28, minSea: -999,
    mult: { radio: 1.5, glas: 1.5, brot: 1.4, kerosin: 1.25, getreide: 0.7, oel: 0.8, salz: 1.2 } },
  nordfjell: { name: 'Nordfjell', text: 'Karge Bergwerksküste im Eis', days: 12, risk: 0.22, minSea: -80,
    mult: { kupfer: 0.6, oel: 0.7, getreide: 1.6, brot: 1.5, salzfisch: 1.5, fisch: 1.2, ziegel: 1.4, glas: 0.8, radio: 0.88 } },
};
export const HARBOR_IDS = Object.keys(HARBORS) as HarborId[];
export const SHIPS = {
  frachter: { name: 'Frachter', cost: 5200, cap: 60, speed: 1, upkeep: 600 },
  zeppelin: { name: 'Zeppelin', cost: 11000, cap: 26, speed: 2, upkeep: 1100 },
} as const;
export const BUY_MARKUP = 1.15;
export const SHIP_NAMES = {
  frachter: ['Morgenbrise', 'Kleine Hoffnung', 'Seeschwalbe', 'Alte Liebe', 'Windrose', 'Tante Käthe', 'Nordlicht', 'Goldbutt', 'Silbermöwe'],
  zeppelin: ['Wolkenkutsche', 'Abendstern', 'Himmelswal', 'Luftikus', 'Kumulus', 'Federleicht'],
};

// ---------- Rivalen und Parteien ----------
export type RivalId = 'brandt' | 'morosin' | 'castell';
export type PartyId = RivalId | 'fischer';
export const RIVAL_IDS: RivalId[] = ['brandt', 'morosin', 'castell'];
export const PARTY_IDS: PartyId[] = ['brandt', 'morosin', 'castell', 'fischer'];
export const PARTIES: Record<PartyId, { name: string; short: string; color: string; text: string; wants: GoodId; taste: Record<'salz' | 'oel' | 'kupfer', number> }> = {
  brandt: { name: 'Konsul Brandt', short: 'Brandt', color: '#c65a3a', text: 'Ölhändler mit großen Plänen und großem Hut', wants: 'kerosin', taste: { salz: 0.7, oel: 1.5, kupfer: 0.9 } },
  morosin: { name: 'Reederei Morosin', short: 'Morosin', color: '#4f8fb8', text: 'Alte Schifffahrtsfamilie, lebt vom tiefen Wasser', wants: 'holz', taste: { salz: 1.3, oel: 0.8, kupfer: 0.8 } },
  castell: { name: 'Ingenieurin Castell', short: 'Castell', color: '#7d9a4a', text: 'Baute am Damm mit und will ihn wirken sehen', wants: 'ziegel', taste: { salz: 0.8, oel: 0.9, kupfer: 1.5 } },
  fischer: { name: 'Fischerbund', short: 'Fischerbund', color: '#b59a5a', text: 'Vertritt alle, die vom Meer leben', wants: 'salz', taste: { salz: 1, oel: 1, kupfer: 1 } },
};
export const DROPS = [0, 2, 4, 6];
export const PEACE_SEA = -50;

export type PrankId = 'geruecht' | 'gestaenge' | 'karten';
export const PRANKS: Record<PrankId, { name: string; cost: number; risk: number; text: string }> = {
  geruecht: { name: 'Gerücht streuen', cost: 900, risk: 0.25, text: 'Ein Jahr lang bietet der Rivale in Auktionen 25 % weniger.' },
  gestaenge: { name: 'Gestänge lockern', cost: 1800, risk: 0.4, text: 'Ein Jahr lang verdient der Rivale 60 % weniger.' },
  karten: { name: 'Karten abzeichnen', cost: 700, risk: 0.2, text: 'Verrät die wahren Vorkommen von drei freien Parzellen.' },
};

// ---------- Erfindungen ----------
export type InventionId =
  | 'entsalzung' | 'stege' | 'grossbackofen' | 'geologie'
  | 'diesel' | 'rotation' | 'loeschschaum' | 'volksbildung' | 'funk'
  | 'luftschiff' | 'strom' | 'meereskunde';
export const INVENTIONS: Record<InventionId, { name: string; level: 1 | 2 | 3; cost: number; needs: InventionId[]; text: string }> = {
  entsalzung: { name: 'Bodenentsalzung', level: 1, cost: 60, needs: [], text: 'Meeresboden wird doppelt so schnell fruchtbar.' },
  stege: { name: 'Lange Stege', level: 1, cost: 60, needs: [], text: 'Fischereien und Häfen reichen neun statt vier Felder weit ans Wasser.' },
  grossbackofen: { name: 'Großbackofen', level: 1, cost: 70, needs: [], text: 'Bäckereien und Räuchereien leisten 30 % mehr.' },
  geologie: { name: 'Bodenkunde', level: 1, cost: 80, needs: [], text: 'Gutachten sind kostenlos.' },
  diesel: { name: 'Dieselantrieb', level: 2, cost: 130, needs: ['stege'], text: 'Frachter fahren 40 % schneller.' },
  rotation: { name: 'Rotationsbohrer', level: 2, cost: 140, needs: ['geologie'], text: 'Mehr Gestänge beim Bohren und 25 % mehr Öl.' },
  loeschschaum: { name: 'Löschschaum', level: 2, cost: 110, needs: ['geologie'], text: 'Halbiert die Brandgefahr und stärkt den Löschstrahl.' },
  volksbildung: { name: 'Volksbildung', level: 2, cost: 120, needs: ['grossbackofen'], text: 'Hebt die Volkslaune und bringt 25 % mehr Wissen.' },
  funk: { name: 'Bordfunk', level: 2, cost: 130, needs: ['stege'], text: 'Frachter weichen Schmugglern leichter aus.' },
  luftschiff: { name: 'Luftschiffbau', level: 3, cost: 220, needs: ['diesel'], text: 'Erlaubt Luftschiffhäfen und Zeppeline.' },
  strom: { name: 'Elektrifizierung', level: 3, cost: 260, needs: ['rotation', 'volksbildung'], text: 'Alle Betriebe leisten 15 % mehr.' },
  meereskunde: { name: 'Meereskunde', level: 3, cost: 240, needs: ['entsalzung', 'volksbildung'], text: 'Mehr Fisch und Grundlage für den Meeresfrieden.' },
};
export const INVENTION_IDS = Object.keys(INVENTIONS) as InventionId[];
export const KNOWLEDGE_CAP = 60;
