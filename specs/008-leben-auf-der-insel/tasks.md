# Tasks: Leben auf der Insel

**Input**: [spec.md](spec.md), [plan.md](plan.md)

## Phase 1: Grundlage

- [x] T001 Wegenetz, Spuren und Kurven in src/render/roads.ts
- [x] T002 Tests für FR-006, FR-010, FR-014, SC-003 in tests/roads.test.ts

## Phase 2: User Story 1 - Menschen sehen (Priority: P1)

- [x] T003 [US1] Gegliederte Figuren mit Gang in src/render/figures.ts
- [x] T004 [US1] Fußgänger, Haustüren, Arbeitsplätze in src/render/life.ts

## Phase 3: User Story 2 - Verkehr sehen (Priority: P1)

- [x] T005 [US2] Sieben Fahrzeugarten und drei Boote in src/render/vehicles.ts
- [x] T006 [US2] Abstand, Kreuzungen, Mischung nach Entwicklung in src/render/life.ts

## Phase 4: User Story 3 - Eine detailreiche Umgebung (Priority: P2)

- [x] T007 [US3] Pflaster, Gehweg, Fahrspuren, Wolkenschatten in src/render/terrain.ts
- [x] T008 [US3] Neue Stadthäuser, Fahnen, Stützmauern, drehende Räder in src/render/models.ts
- [x] T009 [US3] Laternen, Masten, Gärten, Bänke, Gräser, Weidetiere in src/render/life.ts
- [x] T010 [US3] Wind und Schnee in src/render/builder.ts, Bildabstimmung in src/render/view.ts

## Phase 5: User Story 4 - Auf Wunsch ruhiger (Priority: P3)

- [x] T011 [US4] Schalter „Straßenleben“ in src/ui/windows.ts und src/ui/storage.ts

## Phase 6: Prüfung

- [x] T012 `npm run e2e -- leben`: SC-001, SC-003, SC-004, FR-015
- [x] T013 `npm run e2e -- spaet` und `-- anordnung`: SC-002
- [ ] T014 Offen: SC-002 auf schwächeren Grafikkarten nicht gemessen
