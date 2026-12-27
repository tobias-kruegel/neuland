# Implementation Plan: Bedienung und Spielstand

**Spec**: [spec.md](spec.md) | **Date**: 2026-12-27

## Summary

Kopfleiste, Baumenü, Fenster, Ziele, Klänge, Speicherplätze und der Name des Spiels.

## Technical Context

TypeScript, Vite, three.js; Tests mit Vitest, Spielprobe im Browser mit Playwright. Läuft vollständig im Browser, ohne Server und ohne Verbindung nach außen. Datenmodell: [data-model.md](../data-model.md).

## Entscheidungen

- **Eigene kleine Oberfläche ohne Framework** (`src/ui/dom.ts`): gleicht nur Unterschiede ab, damit Fokus und laufende Klicks erhalten bleiben.
- **Name nur in `src/config/identity.ts`**.
- **Die Zeit ruht in jedem Fenster**, damit niemand beim Lesen gehetzt wird.
- **Spielstände im localStorage** mit Versionsnummer; nichts verlässt das Gerät.
- **Klänge** entstehen mit Web Audio aus Rauschen und Tönen.

## Constitution Check

- I Eigene Werke: keine fremden Bilder, Modelle oder Klänge. ✓
- II Anforderungen zuerst: Aufgaben und Tests verweisen auf die Spec. ✓
- III Spielkern getrennt: Regeln in `src/sim/`, ohne Darstellung prüfbar. ✓
- IV Freundlicher Ton: kein Kampf, keine Feindbilder. ✓
- V Verständlich: Sperren und Stillstand nennen ihren Grund. ✓
- VI Schön und flüssig: gemessen in der Spielprobe. ✓

## Project Structure

- `src/ui/*`
- `src/audio/sound.ts`
- `src/sim/save.ts`
- `src/config/identity.ts`

## Nachweise

- Tests FR-001, FR-008, SC-001 in tests/sim.test.ts
- `npm run e2e -- anfang`: Klickweg, Tastatur, Speichern, Neuladen
- `npm run e2e -- anordnung`: 1280 × 720 ohne Überdeckung, Kontrast ≥ 4,5 : 1, benannte Knöpfe

## Offen

- Bedienung auf echten Berührungsgeräten nicht erprobt
- Bildschirmleser nicht erprobt
