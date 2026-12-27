# Tasks: Inselwelt und Grafik

**Input**: [spec.md](spec.md), [plan.md](plan.md)


## Phase 1: User Story 1 - Eine glaubwürdige Insel betrachten (Priority: P1)

- [x] T001 [US1] Höhenfeld, Parzellen und Startwert in src/sim/world.ts
- [x] T002 [US1] Prozedurale Muster in src/render/textures.ts
- [x] T003 [US1] Gelände-Shader in src/render/terrain.ts
- [x] T004 [US1] Gebäudemodelle in src/render/models.ts
- [x] T005 [US1] Damm mit Überläufen in src/render/dam.ts

## Phase 2: User Story 2 - Das Meer sinken sehen (Priority: P1)

- [x] T006 [US2] Meeresspiegel und Bodenalter in src/sim/game.ts und src/sim/core.ts
- [x] T007 [US2] Wasser mit Tiefe und Schaum in src/render/water.ts

## Phase 3: User Story 3 - Eine lebendige Welt (Priority: P2)

- [x] T008 [US3] Rauch, Möwen, Schiffe, Jahreszeiten in src/render/view.ts
- [x] T009 [US3] Alter Hafen mit Wracks und Beschriftung

## Phase 4: User Story 4 - Auch auf schwächeren Rechnern (Priority: P3)

- [x] T010 [US4] Drei Grafikstufen, im Spiel umschaltbar
- [x] T011 [US4] Meldung bei fehlender 3D-Unterstützung in src/main.ts

## Phase 5: Prüfung

- [x] T012 Tests FR-002, FR-004, FR-005, SC-002 in tests/sim.test.ts
- [x] T013 SC-001: `npm run e2e -- anordnung` und `-- spaet` messen Full HD auf „hoch“ (gemessen: über 200 Bilder/s mit RTX 4070 SUPER)
- [x] T014 SC-003: Fertiger Build nach 1,6 s bedienbar (gemessen, lokal)
- [x] T015 SC-004: `dist/` enthält nur Programm, Stil und zwei freie Schriften
- [ ] T016 Offen: SC-001 auf schwächeren Grafikkarten nicht gemessen
