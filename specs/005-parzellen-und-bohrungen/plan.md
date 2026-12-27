# Implementation Plan: Parzellen und Bohrungen

**Spec**: [spec.md](spec.md) | **Date**: 2026-12-27

## Summary

Rund 60 Parzellen, Auktionen gegen drei Rivalen, Vorkommen, zwei Minispiele und harmlose Streiche.

## Technical Context

TypeScript, Vite, three.js; Tests mit Vitest, Spielprobe im Browser mit Playwright. Läuft vollständig im Browser, ohne Server und ohne Verbindung nach außen. Datenmodell: [data-model.md](../data-model.md).

## Entscheidungen

- **Rivalen haben echtes Geld** und eine Obergrenze je Auktion; sie bieten nie mehr.
- **Auktionsuhr liegt in der Oberfläche**, die Regel (`auctionStep`) im Spielkern. Tests laufen so ohne Wartezeit.
- **Minispiele liefern nur ein Ergebnis** an den Kern (0 bis 1 oder ja/nein). Überspringen gibt einen mittleren Wert.
- **Freihandkauf** (FR-015) ergänzt, weil der Testspieler sonst eingeschlossen werden konnte.

## Constitution Check

- I Eigene Werke: keine fremden Bilder, Modelle oder Klänge. ✓
- II Anforderungen zuerst: Aufgaben und Tests verweisen auf die Spec. ✓
- III Spielkern getrennt: Regeln in `src/sim/`, ohne Darstellung prüfbar. ✓
- IV Freundlicher Ton: kein Kampf, keine Feindbilder. ✓
- V Verständlich: Sperren und Stillstand nennen ihren Grund. ✓
- VI Schön und flüssig: gemessen in der Spielprobe. ✓

## Project Structure

- `src/sim/auction.ts`
- `src/sim/build.ts`
- `src/ui/minigames.ts`
- `src/ui/decisions.ts`

## Nachweise

- Tests FR-006, FR-007, FR-009 bis FR-011, FR-013, FR-015, SC-002, SC-004 in tests/sim.test.ts
- SC-003: `npm run e2e -- minispiele` spielt beide mit dem Zeiger unter 60 s
