# Implementation Plan: Erfindungen und Dammkonferenz

**Spec**: [spec.md](spec.md) | **Date**: 2026-12-27

## Summary

Jährliche Dammkonferenz mit fünf Stimmen, zwölf Erfindungen und drei Verträge.

## Technical Context

TypeScript, Vite, three.js; Tests mit Vitest, Spielprobe im Browser mit Playwright. Läuft vollständig im Browser, ohne Server und ohne Verbindung nach außen. Datenmodell: [data-model.md](../data-model.md).

## Entscheidungen

- **Kein Zufall bei der Abstimmung**: Vorschau und Ergebnis nutzen dieselbe Funktion `approval`.
- **Bei Ablehnung gilt der Median** der fünf Wünsche.
- **Wissen fließt je Tag** aus Akademien; ohne Auftrag wird bis 60 angespart.

## Constitution Check

- I Eigene Werke: keine fremden Bilder, Modelle oder Klänge. ✓
- II Anforderungen zuerst: Aufgaben und Tests verweisen auf die Spec. ✓
- III Spielkern getrennt: Regeln in `src/sim/`, ohne Darstellung prüfbar. ✓
- IV Freundlicher Ton: kein Kampf, keine Feindbilder. ✓
- V Verständlich: Sperren und Stillstand nennen ihren Grund. ✓
- VI Schön und flüssig: gemessen in der Spielprobe. ✓

## Project Structure

- `src/sim/diplomacy.ts`
- `src/sim/economy.ts`
- `src/ui/decisions.ts`
- `src/ui/windows.ts`

## Nachweise

- Tests FR-007, FR-010, FR-011, SC-001 in tests/sim.test.ts
- `npm run e2e -- fenster` vergleicht angezeigte und gezählte Stimmen

## Offen

- SC-003 (jede Welt) nur für die Testwelten des Testspielers belegt
