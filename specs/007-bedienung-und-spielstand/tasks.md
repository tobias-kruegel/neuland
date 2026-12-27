# Tasks: Bedienung und Spielstand

**Input**: [spec.md](spec.md), [plan.md](plan.md)


## Phase 1: User Story 1 - Spielen und den Überblick behalten (Priority: P1)

- [x] T001 [US1] Kopfleiste, Waren, Baumenü, Meldungen in src/ui/hud.ts
- [x] T002 [US1] Eingabe mit Maus, Tastatur und Berührung in src/ui/app.ts
- [x] T003 [US1] Klänge in src/audio/sound.ts

## Phase 2: User Story 2 - Weiterspielen (Priority: P1)

- [x] T004 [US2] Versionierte Spielstände in src/sim/save.ts
- [x] T005 [US2] Automatik und drei Plätze in src/ui/storage.ts

## Phase 3: User Story 3 - Das Spiel kennenlernen (Priority: P2)

- [x] T006 [US3] Dreizehn Ziele in src/sim/game.ts
- [x] T007 [US3] Startbild, Anleitung und Lizenzen in src/ui/windows.ts

## Phase 4: Prüfung

- [x] T008 Tests FR-001, FR-008, SC-001 in tests/sim.test.ts
- [x] T009 `npm run e2e -- anfang`: Klickweg, Tastatur, Speichern, Neuladen
- [x] T010 `npm run e2e -- anordnung`: 1280 × 720 ohne Überdeckung, Kontrast ≥ 4,5 : 1, benannte Knöpfe
- [ ] T011 Offen: Bedienung auf echten Berührungsgeräten nicht erprobt
- [ ] T012 Offen: Bildschirmleser nicht erprobt
