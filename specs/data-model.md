# Datenmodell

Der gesamte Spielzustand ist ein reines JSON-Objekt (`GameState` in `src/sim/types.ts`). Gleicher Startwert und gleiche Befehle ergeben immer denselben Verlauf.

| Objekt | Wichtigste Felder | Regeln |
|---|---|---|
| GameState | seed, rng, day, sea, treasury, stock, pending | Zeit läuft nur, wenn `pending` leer ist |
| Building | kind, x, z, owner, tier, pop, progress, block, drill, damaged | belegt `size × size` Felder, genau ein Besitzer |
| ParcelState | owner, truth, known | `known = sicher` heißt immer `truth = true` |
| Rival | money, relation, tradePact, truce | bietet nie über sein Geld |
| Ship | kind, phase, harbor, t, total, cargo, repeat | idle → out → back → idle |
| Auction | price, leader, strikes, limits | endet nach drei Schlägen ohne Gebot |
| Conference | proposal, peace, favors, result | Ergebnis folgt ohne Zufall aus `approval` |
| Report | income, expense, treasury, pop, mood, sea | Summe der Posten = Änderung der Kasse |

Zeit: 24 Tage je Jahreszeit, 96 je Jahr. Karte: 128 × 128 Felder. Spielstände tragen `version`; andere Versionen werden abgelehnt.
