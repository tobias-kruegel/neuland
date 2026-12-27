# Implementation Plan: Inselwelt und Grafik

**Spec**: [spec.md](spec.md) | **Date**: 2026-12-27

## Summary

Eine Inselwelt aus einem Startwert, gerendert mit three.js. Gelände, Wasser, Gebäude, Bäume, Schiffe und Himmel entstehen vollständig aus Programmcode.

## Technical Context

TypeScript, Vite, three.js; Tests mit Vitest, Spielprobe im Browser mit Playwright. Läuft vollständig im Browser, ohne Server und ohne Verbindung nach außen. Datenmodell: [data-model.md](../data-model.md).

## Entscheidungen

- **Höhenfeld 128 × 128 Felder** (`src/sim/world.ts`) mit eigenem Rauschen; der Spielkern nutzt Feldhöhen, die Darstellung dieselbe Funktion feiner aufgelöst.
- **Ein Gelände-Shader** mischt Fels, Gras, Sand, nassen Boden, Salz und Neuboden nach Höhe, Neigung und Alter. So braucht das sinkende Meer keine neue Geometrie.
- **Wasser** liest die Geländehöhe als Textur: Tiefe, Schaum und Farbe stimmen an jeder Uferlinie.
- **Gebäude aus einem kleinen Baukasten** (`builder.ts`), gezeichnet als Instanzen je Material. Das hält große Städte flüssig.
- **Verworfen:** fertige Modell- oder Texturpakete (Prinzip I), GTAO (in der verwendeten three-Version nicht enthalten; Schatten und eingebackene Abdunklung ersetzen es).

## Constitution Check

- I Eigene Werke: keine fremden Bilder, Modelle oder Klänge. ✓
- II Anforderungen zuerst: Aufgaben und Tests verweisen auf die Spec. ✓
- III Spielkern getrennt: Regeln in `src/sim/`, ohne Darstellung prüfbar. ✓
- IV Freundlicher Ton: kein Kampf, keine Feindbilder. ✓
- V Verständlich: Sperren und Stillstand nennen ihren Grund. ✓
- VI Schön und flüssig: gemessen in der Spielprobe. ✓

## Project Structure

- `src/sim/world.ts`
- `src/sim/rng.ts`
- `src/render/*`

## Nachweise

- Tests FR-002, FR-004, FR-005, SC-002 in tests/sim.test.ts
- SC-001: `npm run e2e -- anordnung` und `-- spaet` messen Full HD auf „hoch“ (gemessen: über 200 Bilder/s mit RTX 4070 SUPER)
- SC-003: Fertiger Build nach 1,6 s bedienbar (gemessen, lokal)
- SC-004: `dist/` enthält nur Programm, Stil und zwei freie Schriften

## Offen

- SC-001 auf schwächeren Grafikkarten nicht gemessen
