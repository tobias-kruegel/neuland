# Implementation Plan: Fototexturen

**Spec**: [spec.md](spec.md) | **Date**: 2026-12-29

## Summary

Elf CC0-Texturen von Poly Haven, einmal aufbereitet und im Projekt abgelegt. Der Spielkern bleibt unberührt.

## Entscheidungen

- **Aufbereitung vorab** (`scripts/texturen.mjs`): Größere Flecken werden ausgeglichen, damit die Wiederholung nicht auffällt. Die mittlere Farbe liegt fest, damit die Färbung der Bauteile stimmt.
- **Boden als Faktor**: Das Foto verändert die berechnete Bodenfarbe nur um ihren Mittelwert. Jahreszeiten, Nässe und Salzkruste arbeiten weiter wie bisher. Eine zweite, gedrehte Lage bricht die Kacheln.
- **Ersatz**: Die bisherigen Muster bleiben im Code und springen ein, wenn eine Datei fehlt.

## Constitution Check

- I Erlaubt seit Version 1.1.0, Lizenz an der Quelle geprüft ✓ II ✓ III Spielkern getrennt ✓ IV ✓ V ✓ VI gemessen ✓

## Project Structure

- `scripts/texturen.mjs`, `src/render/photos.ts`, `src/assets/texturen/` (neu); `builder.ts`, `terrain.ts`, `main.ts`
- `tests/lizenzen.test.ts` vergleicht die Dateien mit `THIRD_PARTY.md`

## Nachweise

Zeit je Bild in der großen Stadt, Full HD, RTX 4070 SUPER:

| Stufe | vorher | nachher |
|---|---|---|
| niedrig | 3,4 ms | 3,9 ms |
| mittel | 4,8 ms | 5,3 ms |
| hoch | 5,7 ms | 6,2 ms |

## Offen

- Auf schwächeren Grafikkarten nicht gemessen
