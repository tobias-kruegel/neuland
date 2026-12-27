# Feature Specification: Bedienung und Spielstand

**Feature Branch**: `007-bedienung-und-spielstand`

**Created**: 2026-12-27

**Status**: Umgesetzt

**Input**: User description: "Spiel mit anderem Namen, ohne das Wort Krieg. Kopfleiste mit Jahreszeit, Jahr, Kasse, Einwohnern, Volkslaune und Meeresspiegel."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Spielen und den Überblick behalten (Priority: P1)

Startbild, Kopfleiste, Baumenü und Fenster führen mich durch das Spiel.

**Why this priority**: Ohne Bedienung ist keine Regel erreichbar.

**Independent Test**: Neues Spiel starten und jede Kennzahl und jedes Fenster öffnen.

**Acceptance Scenarios**:

1. **Given** das Startbild, **When** ich „Neues Spiel“ wähle, **Then** beginnt das Spiel mit Kopfleiste, Baumenü und erstem Ziel.
2. **Given** ein laufendes Spiel, **When** ich Pause oder Tempo ändere, **Then** folgt die Spielzeit sofort.

---

### User Story 2 - Weiterspielen (Priority: P1)

Ich schließe das Fenster und mache später genau dort weiter.

**Why this priority**: Eine Partie dauert länger als eine Sitzung.

**Independent Test**: Speichern, neu laden, Zustand vergleichen.

**Acceptance Scenarios**:

1. **Given** ein laufendes Spiel, **When** eine Jahreszeit endet, **Then** wird selbsttätig gespeichert.
2. **Given** ein Spielstand, **When** ich „Fortsetzen“ wähle, **Then** sind alle Werte unverändert.

---

### User Story 3 - Das Spiel kennenlernen (Priority: P2)

Nacheinander gestellte Ziele erklären mir die Spielteile.

**Why this priority**: Ersetzt das Handbuch.

**Independent Test**: Nur den Zielen folgen; am Ende sind alle Spielteile einmal benutzt.

**Acceptance Scenarios**:

1. **Given** ein neues Spiel, **When** ich ein Ziel erfülle, **Then** wird es abgehakt und das nächste erscheint.

### Edge Cases

- Der Spielstand ist beschädigt oder zu alt: Das Spiel sagt es und bietet ein neues Spiel an, ohne abzustürzen.
- Der Browser erlaubt kein Speichern: Hinweis; das Spiel läuft weiter.
- Mehrere Ereignisse gleichzeitig: Fenster erscheinen nacheinander.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Das Spiel MUSS „Neue Ufer“ heißen; das Wort „Krieg“ kommt nirgends im Spiel vor. Der Name MUSS an einer einzigen Stelle änderbar sein.
- **FR-002**: Die Kopfleiste MUSS Jahreszeit, Jahr, Kasse, Einwohner, Volkslaune und Meeresspiegel stets zeigen.
- **FR-003**: Vorräte aller Waren MÜSSEN mit Trend sichtbar sein.
- **FR-004**: Das Tempo MUSS zwischen Pause, einfach, doppelt und vierfach wechselbar sein, auch per Taste.
- **FR-005**: Gebäude MÜSSEN nach Gruppen im Baumenü stehen, mit Kosten, Zweck und Sperrgrund.
- **FR-006**: Meldungen MÜSSEN gesammelt, zeitlich geordnet und, wo sinnvoll, mit einem Sprung zum Ort versehen sein.
- **FR-007**: Das Spiel MUSS jede Jahreszeit selbsttätig speichern und drei eigene Speicherplätze anbieten.
- **FR-008**: Spielstände MÜSSEN eine Versionsnummer tragen; unlesbare Stände werden abgelehnt, nie halb geladen.
- **FR-009**: Eine Zielfolge MUSS durch alle Spielteile führen und abschaltbar sein.
- **FR-010**: Klänge MÜSSEN im Spiel selbst erzeugt und stummschaltbar sein.
- **FR-011**: Alle Texte MÜSSEN Deutsch und auf dem Hintergrund gut lesbar sein (Kontrast mindestens 4,5 : 1).
- **FR-012**: Alle Schaltflächen MÜSSEN mit der Tastatur erreichbar und benannt sein.
- **FR-013**: Das Spiel MUSS die Systemeinstellung „Bewegung reduzieren“ in der Bedienung achten.
- **FR-014**: Das Spiel MUSS die Lizenzen verwendeter Fremdkomponenten anzeigen.

### Key Entities

- **Spielstand**: Version, Zeitpunkt, vollständiger Spielzustand.
- **Meldung**: Zeitpunkt, Art, Text, Ort.
- **Ziel**: Text, Erfüllungsbedingung.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Speichern und Laden ergibt einen identischen Spielzustand.
- **SC-002**: Vom Startbild bis zum ersten gebauten Haus braucht es höchstens 5 Klicks.
- **SC-003**: Die Oberfläche ist ab 1280 × 720 ohne Überdeckungen bedienbar.

## Assumptions

- Gespeichert wird nur auf dem eigenen Gerät.
- Der Name wurde grob per Websuche geprüft; eine Markenrecherche vor einer Veröffentlichung bleibt nötig.
