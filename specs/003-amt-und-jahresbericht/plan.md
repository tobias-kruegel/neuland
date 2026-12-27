# Implementation Plan: Amt und Jahresbericht

**Spec**: [spec.md](spec.md) | **Date**: 2026-12-27

## Summary

Jahresbericht, Steuern, Kornpreis, Volkslaune und sieben Ämter bis zur Präsidentschaft.

## Technical Context

TypeScript, Vite, three.js; Tests mit Vitest, Spielprobe im Browser mit Playwright. Läuft vollständig im Browser, ohne Server und ohne Verbindung nach außen. Datenmodell: [data-model.md](../data-model.md).

## Entscheidungen

- **Kassenbuch**: Jede Buchung läuft über `earn` und `spend`. Der Bericht kann so nicht von der Kasse abweichen.
- **Volkslaune** nähert sich einem Zielwert aus benannten Ursachen; die Vorschau im Bericht nutzt dieselbe Funktion.
- **Beförderung nur zum Jahreswechsel**, höchstens ein Amt je Jahr.

## Constitution Check

- I Eigene Werke: keine fremden Bilder, Modelle oder Klänge. ✓
- II Anforderungen zuerst: Aufgaben und Tests verweisen auf die Spec. ✓
- III Spielkern getrennt: Regeln in `src/sim/`, ohne Darstellung prüfbar. ✓
- IV Freundlicher Ton: kein Kampf, keine Feindbilder. ✓
- V Verständlich: Sperren und Stillstand nennen ihren Grund. ✓
- VI Schön und flüssig: gemessen in der Spielprobe. ✓

## Project Structure

- `src/sim/game.ts`
- `src/sim/economy.ts`
- `src/ui/decisions.ts`
- `src/ui/windows.ts`

## Nachweise

- Tests FR-005, FR-011, SC-001, SC-003 in tests/sim.test.ts
- Testspieler gewinnt vier von fünf Welten in 9 bis 11 Spieljahren
- `npm run e2e -- fenster` öffnet Bericht und Schlussbild

## Offen

- SC-002 (12 bis 25 Jahre für Menschen) noch nicht mit Menschen geprüft; der Testspieler ist schneller
