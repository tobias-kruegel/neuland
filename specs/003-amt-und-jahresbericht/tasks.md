# Tasks: Amt und Jahresbericht

**Input**: [spec.md](spec.md), [plan.md](plan.md)


## Phase 1: User Story 1 - Jahr abrechnen und Kurs setzen (Priority: P1)

- [x] T001 [US1] Jahreswechsel und Bericht in src/sim/game.ts
- [x] T002 [US1] Berichtsfenster mit Vorjahr und Reglern in src/ui/decisions.ts

## Phase 2: User Story 2 - Volkslaune verstehen (Priority: P1)

- [x] T003 [US2] Ursachen der Volkslaune in src/sim/economy.ts
- [x] T004 [US2] Aufschlüsselung im Fenster Amt

## Phase 3: User Story 3 - Im Rang aufsteigen (Priority: P2)

- [x] T005 [US3] Ränge, Bedingungen, Prämien, Sieg und Niederlage
- [x] T006 [US3] Schlussbild mit Rückblick

## Phase 4: Prüfung

- [x] T007 Tests FR-005, FR-011, SC-001, SC-003 in tests/sim.test.ts
- [x] T008 Testspieler gewinnt vier von fünf Welten in 9 bis 11 Spieljahren
- [x] T009 `npm run e2e -- fenster` öffnet Bericht und Schlussbild
- [ ] T010 Offen: SC-002 (12 bis 25 Jahre für Menschen) noch nicht mit Menschen geprüft; der Testspieler ist schneller
