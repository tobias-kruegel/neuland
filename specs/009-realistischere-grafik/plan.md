# Implementation Plan: Realistischere Grafik

**Spec**: [spec.md](spec.md) | **Date**: 2026-12-28

## Summary

Raumschatten, Filmkurve, Alterung der Oberflächen, belebte Fenster und neue Bäume. Nur Darstellung, der Spielkern bleibt unberührt.

## Technical Context

TypeScript, three.js, eigene Shader. Keine neue Abhängigkeit, keine Bild- oder Modelldateien.

## Entscheidungen

- **Raumschatten aus der Bildtiefe** (`ao.ts`): zwei Reichweiten, kleine für Kanten und große für Gassen; dazu ein kantentreuer Weichzeichner. three.js 0.188 bringt keinen passenden Baustein mehr mit.
- **AgX statt ACES** auf „mittel“ und „hoch“: Farben sättigen im Licht langsamer aus. „niedrig“ hat keine Nachbearbeitung und behält ACES.
- **Alterung am Standort**: Das Muster folgt der Weltposition, deshalb gleicht kein Haus dem anderen, obwohl alle eine Vorlage teilen.
- **Fenster im Shader**: Raum, Vorhang und Rollo kosten keine zusätzlichen Flächen.
- **Bäume** aus vielen kleinen Büscheln; das Muster gleicht den Dichteverlust in der Ferne aus.
- **Verworfen:** Fototexturen und fertige Modelle (Prinzip I). Fototexturen sind seit 010 erlaubt.

## Constitution Check

- I Eigene Werke ✓ II Anforderungen: Die Spec entstand hier zusammen mit der Umsetzung, nicht davor. III Spielkern getrennt ✓ IV Freundlicher Ton ✓ V Verständlich ✓ VI Schön und flüssig: gemessen mit `scripts/tempo.mjs` ✓

## Project Structure

- `src/render/ao.ts` (neu), `builder.ts`, `textures.ts`, `models.ts`, `terrain.ts`, `view.ts`
- `scripts/tempo.mjs` misst die Zeit je Bild auf allen Stufen

## Nachweise

Zeit je Bild in der großen Stadt, Full HD, RTX 4070 SUPER:

| Stufe | vorher | nachher |
|---|---|---|
| niedrig | 4,2 ms | 4,4 ms |
| mittel | 6,5 ms | 8,3 ms |
| hoch | 8,3 ms | 8,4 ms |

## Offen

- Auf schwächeren Grafikkarten nicht gemessen
