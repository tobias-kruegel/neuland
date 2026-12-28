# Implementation Plan: Leben auf der Insel

**Spec**: [spec.md](spec.md) | **Date**: 2026-12-28

## Summary

Menschen, Tiere, Verkehr, Boote und viele Kleinteile beleben die vorhandene 3D-Welt. Alles ist Darstellung: `src/render/life.ts` liest den Spielstand und schreibt nie hinein.

## Technical Context

TypeScript, three.js; Tests mit Vitest, Spielprobe im Browser mit Playwright. Keine neue Abhängigkeit, keine Bild- oder Modelldateien.

## Entscheidungen

- **Wegenetz als reine Rechnung** (`roads.ts`): Anschlüsse je Feld, Spuren und Kurven als exakte Kreisbögen. Ohne Grafik prüfbar.
- **Figuren bewegt der Vertex-Shader** (`figures.ts`): Beine, Arme und Köpfe drehen sich um Gelenke. Hunderte Menschen kosten nur einen Zeichenbefehl je Art.
- **Verkehr** hält Abstand zum Vordermann, wartet an Kreuzungen und gibt nach kurzer Zeit nach, damit nichts dauerhaft stockt.
- **Straßenbild im Gelände-Shader**: Pflaster, Bordstein und Fahrspuren entstehen aus dem Abstand zur Wegmitte und bleiben in jeder Entfernung scharf.
- **Kleinteile** stehen nur auf freien Feldern neben Gebäuden und weichen beim Bauen von selbst.
- **Schnee** liegt auf allem, was nach oben zeigt; geräumte Straßen bleiben sichtbar.
- **Verworfen:** fertige Figuren- oder Fahrzeugmodelle (Prinzip I); Warentransport durch einzelne Wagen (ändert die Spielregeln, siehe 002).

## Constitution Check

- I Eigene Werke: alle Modelle aus Programmcode, keine Marken. ✓
- II Anforderungen zuerst: Spec 008 vor der Umsetzung. ✓
- III Spielkern getrennt: `src/sim/` unverändert. ✓
- IV Freundlicher Ton: Alltag, keine Unfälle. ✓
- V Verständlich: ein Schalter im Menü. ✓
- VI Schön und flüssig: Grenzen je Grafikstufe, gemessen in der Spielprobe. ✓

## Project Structure

- `src/render/roads.ts`, `figures.ts`, `vehicles.ts`, `life.ts` (neu)
- `src/render/builder.ts`, `models.ts`, `terrain.ts`, `textures.ts`, `view.ts` (erweitert)
- `scripts/bild.mjs` erzeugt Vergleichsbilder

## Offen

- SC-002 auf schwächeren Grafikkarten nicht gemessen
