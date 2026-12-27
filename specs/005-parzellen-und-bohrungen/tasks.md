# Tasks: Parzellen und Bohrungen

**Input**: [spec.md](spec.md), [plan.md](plan.md)


## Phase 1: User Story 1 - Neues Land ersteigern (Priority: P1)

- [x] T001 [US1] Auktion, Gutachten, Freihandkauf in src/sim/auction.ts
- [x] T002 [US1] Parzellenansicht mit Grenzen und Vorkommen
- [x] T003 [US1] Auktionsfenster

## Phase 2: User Story 2 - Bohrkopf lenken (Priority: P2)

- [x] T004 [US2] Bohrergebnis in src/sim/build.ts
- [x] T005 [US2] Minispiel Bohrung in src/ui/minigames.ts

## Phase 3: User Story 3 - Brand löschen (Priority: P2)

- [x] T006 [US3] Brandrisiko, Feuerwache, Schaden in src/sim/game.ts
- [x] T007 [US3] Minispiel Löschen in src/ui/minigames.ts

## Phase 4: User Story 4 - Rivalen Streiche spielen (Priority: P3)

- [x] T008 [US4] Drei Streiche mit Risiko in src/sim/auction.ts
- [x] T009 [US4] Gegenstreiche der Rivalen in src/sim/game.ts

## Phase 5: Prüfung

- [x] T010 Tests FR-006, FR-007, FR-009 bis FR-011, FR-013, FR-015, SC-002, SC-004 in tests/sim.test.ts
- [x] T011 SC-003: `npm run e2e -- minispiele` spielt beide mit dem Zeiger unter 60 s
