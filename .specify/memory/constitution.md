# Neue Ufer Constitution

## Core Principles

### I. Nur Eigenes oder frei Lizenziertes
Kein Bild, Klang, Text, Name, Logo und keine Schrift eines fremden Werks gelangt ins Projekt, außer unter einer Lizenz,
die Nutzung und Weitergabe erlaubt. Landschaft, Gebäude, Figuren und Geräusche MÜSSEN im Projekt selbst erzeugt werden
(Code). Für Oberflächen sind Fototexturen unter CC0 erlaubt, wenn die Lizenz an der Quelle geprüft ist. Jede fremde Komponente MUSS mit Lizenz in `THIRD_PARTY.md` stehen. Namen bestehender Spiele
dürfen weder im Spiel noch als Bezeichnung von Spielteilen vorkommen. Figuren, Orte und Firmen sind frei erfunden.

### II. Anforderungen zuerst
Jedes Verhalten des Spiels MUSS auf eine Anforderung unter `specs/` zurückgehen. Weicht der Code von der Spec ab, wird
eines von beiden im selben Arbeitsschritt berichtigt.

### III. Der Spielkern ist rein und nachprüfbar
Alle Spielregeln liegen in `src/sim/` ohne Zugriff auf Browser, Grafik, Uhrzeit oder `Math.random`. Gleicher Startwert
und gleiche Befehle MÜSSEN denselben Verlauf ergeben. Jede Regel mit Einfluss auf Sieg, Geld oder Vorräte MUSS
automatisch getestet sein.

### IV. Zuversichtlicher Ton
Das Spiel handelt von Aufbau, Wettbewerb und Verhandlung, nicht von Krieg. Es gibt keine Waffen und keine
Verletzten. Rivalität läuft über Gebote, Preise, Streiche und Abstimmungen.

### V. Verständlich ohne Handbuch
Jede gesperrte Handlung MUSS ihren Grund nennen. Jede Kennzahl MUSS zeigen, woraus sie entsteht. Minispiele MÜSSEN sich
überspringen lassen. Die Spielsprache ist Deutsch.

### VI. Schön, aber flüssig
Die Darstellung strebt glaubwürdiges Licht, Wasser und Material an. Eine Grafikstufe für schwächere Rechner ist Pflicht.

## Technische Leitplanken

- Läuft im Browser ohne Server, ohne Konto und nach dem Laden ohne Netzverbindung.
- Keine Übertragung von Spieler- oder Nutzungsdaten.
- Der Spielname steht an genau einer Stelle im Quelltext: `src/config/identity.ts`.

## Arbeitsweise und Qualität

- Reihenfolge je Feature: Spec, Plan, Aufgaben, Umsetzung, Abgleich.
- Vor jedem Push MÜSSEN Typprüfung, Tests und Produktions-Build fehlerfrei durchlaufen.
- Sichtbare Änderungen werden im laufenden Spiel geprüft, nicht nur im Test.

## Governance

Diese Grundsätze gehen anderen Dokumenten vor. Änderungen brauchen eine Begründung im Commit und eine neue Version:
MAJOR bei gestrichenen, MINOR bei neuen Grundsätzen, PATCH bei Klarstellungen.

**Version**: 1.1.0 | **Ratified**: 2026-12-27 | **Last Amended**: 2026-12-29
