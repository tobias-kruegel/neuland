# Tasks: Handel und Verkehr

**Input**: [spec.md](spec.md), [plan.md](plan.md)


## Phase 1: User Story 1 - Eine Handelsfahrt schicken (Priority: P1)

- [x] T001 [US1] Preise, Fahrten, Dauerauftrag in src/sim/trade.ts
- [x] T002 [US1] Handelsfenster mit Ladung und Gewinn in src/ui/windows.ts
- [x] T003 [US1] Schiffe auf der Karte in src/render/view.ts

## Phase 2: User Story 2 - Schmugglern begegnen (Priority: P2)

- [x] T004 [US2] Begegnung mit drei Antworten
- [x] T005 [US2] Begegnungsfenster mit Erfolgsaussicht

## Phase 3: User Story 3 - In die Luft (Priority: P2)

- [x] T006 [US3] Zeppeline und Luftschiffhafen
- [x] T007 [US3] Erreichbarkeit nach Meeresspiegel mit Vorwarnung

## Phase 4: Prüfung

- [x] T008 Tests FR-003, FR-008, SC-002, SC-003 in tests/sim.test.ts
- [x] T009 SC-001: `npm run e2e -- fenster` beauftragt die erste Fahrt in fünf Klicks
