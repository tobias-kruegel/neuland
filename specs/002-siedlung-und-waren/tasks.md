# Tasks: Siedlung und Waren

**Input**: [spec.md](spec.md), [plan.md](plan.md)


## Phase 1: User Story 1 - Häuser und erste Betriebe bauen (Priority: P1)

- [x] T001 [US1] Bauplatzprüfung, Bau, Abriss, Wege in src/sim/build.ts
- [x] T002 [US1] Baumenü und Bauvorschau in src/ui/hud.ts und src/ui/app.ts

## Phase 2: User Story 2 - Warenketten verknüpfen (Priority: P1)

- [x] T003 [US2] Warenketten und Lager in src/sim/economy.ts
- [x] T004 [US2] Warenleiste mit Trend und Betriebsfenster in src/ui/hud.ts

## Phase 3: User Story 3 - Anspruchsvollere Bürger (Priority: P2)

- [x] T005 [US3] Bedarf, Aufstieg und Abstieg der Häuser in src/sim/economy.ts
- [x] T006 [US3] Hausfenster mit Versorgung

## Phase 4: User Story 4 - Neuland nutzbar machen (Priority: P2)

- [x] T007 [US4] Bodengüte nach Alter in src/sim/core.ts
- [x] T008 [US4] Trockengefallene Fischereien und Häfen

## Phase 5: Prüfung

- [x] T009 Tests FR-001 bis FR-010, SC-003 in tests/sim.test.ts
- [x] T010 Der Testspieler (tests/bot.ts) baut die Kette bis zum Radio
- [x] T011 `npm run e2e -- anfang` baut mit Maus und Tastatur
- [ ] T012 Offen: SC-001 (erste drei Minuten) nur mit Testspieler und Klickzählung geprüft, nicht mit Menschen
