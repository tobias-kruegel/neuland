# Implementation Plan: Siedlung und Waren

**Spec**: [spec.md](spec.md) | **Date**: 2026-12-27

## Summary

Bauen, zwölf Waren, sechs Umwandlungen, vier Bewohnerstufen und ein gemeinsames Lager.

## Technical Context

TypeScript, Vite, three.js; Tests mit Vitest, Spielprobe im Browser mit Playwright. Läuft vollständig im Browser, ohne Server und ohne Verbindung nach außen. Datenmodell: [data-model.md](../data-model.md).

## Entscheidungen

- **Gemeinsames Lager statt Transportwegen**: hält den Blick auf Meer und Land, Wege sind Schmuck und wachsen selbst.
- **Tagestakt**: Alle Mengen gelten je Spieltag; 24 Tage sind eine Jahreszeit.
- **Ein Grund je Stillstand** steht am Gebäude (`block`) und erscheint als Zeichen auf der Karte.
- **Alle Werte in `src/sim/data.ts`**, damit Balance ohne Logikänderung geht.

## Constitution Check

- I Eigene Werke: keine fremden Bilder, Modelle oder Klänge. ✓
- II Anforderungen zuerst: Aufgaben und Tests verweisen auf die Spec. ✓
- III Spielkern getrennt: Regeln in `src/sim/`, ohne Darstellung prüfbar. ✓
- IV Freundlicher Ton: kein Kampf, keine Feindbilder. ✓
- V Verständlich: Sperren und Stillstand nennen ihren Grund. ✓
- VI Schön und flüssig: gemessen in der Spielprobe. ✓

## Project Structure

- `src/sim/data.ts`
- `src/sim/build.ts`
- `src/sim/economy.ts`
- `src/ui/hud.ts`

## Nachweise

- Tests FR-001 bis FR-010, SC-003 in tests/sim.test.ts
- Der Testspieler (tests/bot.ts) baut die Kette bis zum Radio
- `npm run e2e -- anfang` baut mit Maus und Tastatur

## Offen

- SC-001 (erste drei Minuten) nur mit Testspieler und Klickzählung geprüft, nicht mit Menschen
