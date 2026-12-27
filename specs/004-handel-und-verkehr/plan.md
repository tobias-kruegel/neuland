# Implementation Plan: Handel und Verkehr

**Spec**: [spec.md](spec.md) | **Date**: 2026-12-27

## Summary

Fünf erfundene Häfen, Frachter und Zeppeline, schwankende Preise und Schmuggler.

## Technical Context

TypeScript, Vite, three.js; Tests mit Vitest, Spielprobe im Browser mit Playwright. Läuft vollständig im Browser, ohne Server und ohne Verbindung nach außen. Datenmodell: [data-model.md](../data-model.md).

## Entscheidungen

- **Preis = Grundpreis × Ort × Schwankung × Druck**. Eigene Geschäfte bewegen den Druck, er erholt sich von selbst.
- **Einkauf liegt immer über Verkauf**, auch mit allen Verträgen. Reines Hin und Her lohnt nie.
- **Fahrrinne** wird durch tiefes Wasser gesucht, damit Schiffe nicht über Land fahren.

## Constitution Check

- I Eigene Werke: keine fremden Bilder, Modelle oder Klänge. ✓
- II Anforderungen zuerst: Aufgaben und Tests verweisen auf die Spec. ✓
- III Spielkern getrennt: Regeln in `src/sim/`, ohne Darstellung prüfbar. ✓
- IV Freundlicher Ton: kein Kampf, keine Feindbilder. ✓
- V Verständlich: Sperren und Stillstand nennen ihren Grund. ✓
- VI Schön und flüssig: gemessen in der Spielprobe. ✓

## Project Structure

- `src/sim/trade.ts`
- `src/ui/windows.ts`
- `src/render/view.ts`

## Nachweise

- Tests FR-003, FR-008, SC-002, SC-003 in tests/sim.test.ts
- SC-001: `npm run e2e -- fenster` beauftragt die erste Fahrt in fünf Klicks
