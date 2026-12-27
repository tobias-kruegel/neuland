# Tasks: Erfindungen und Dammkonferenz

**Input**: [spec.md](spec.md), [plan.md](plan.md)


## Phase 1: User Story 1 - Über das Meer verhandeln (Priority: P1)

- [x] T001 [US1] Wünsche, Zustimmung, Abstimmung in src/sim/diplomacy.ts
- [x] T002 [US1] Konferenzfenster mit Stimmenvorschau

## Phase 2: User Story 2 - Erfinden (Priority: P2)

- [x] T003 [US2] Zwölf Erfindungen in src/sim/data.ts, Forschung in src/sim/economy.ts
- [x] T004 [US2] Erfindungsfenster

## Phase 3: User Story 3 - Verträge schließen (Priority: P2)

- [x] T005 [US3] Handelsvertrag, Nichteinmischung, Meeresfrieden
- [x] T006 [US3] Diplomatiefenster

## Phase 4: Prüfung

- [x] T007 Tests FR-007, FR-010, FR-011, SC-001 in tests/sim.test.ts
- [x] T008 `npm run e2e -- fenster` vergleicht angezeigte und gezählte Stimmen
- [ ] T009 Offen: SC-003 (jede Welt) nur für die Testwelten des Testspielers belegt
