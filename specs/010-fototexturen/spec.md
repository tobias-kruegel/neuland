# Feature Specification: Fototexturen

**Feature Branch**: `claude/project-thread-fs1wwu`

**Created**: 2026-12-29

**Status**: Umgesetzt

**Input**: „erlaube freie fototexturen und pushe danach nach main“

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Oberflächen wie fotografiert (Priority: P1)

Ich zoome an ein Haus heran und sehe echten Backstein, Dachziegel, Putz, Holz und Pflaster statt gezeichneter Muster.

**Why this priority**: Aus der Nähe verraten regelmäßige Muster am stärksten das künstliche Bild.

**Independent Test**: Dieselbe Straße vorher und nachher vergleichen.

**Acceptance Scenarios**:

1. **Given** eine Backsteinwand aus der Nähe, **When** ich sie ansehe, **Then** sind Steine und Fugen unregelmäßig wie auf einem Foto.
2. **Given** Häuser mit verschiedenen Dachfarben, **When** ich sie vergleiche, **Then** bleiben ihre Farben erhalten.

### User Story 2 - Echter Boden (Priority: P2)

Wiese, Strand, Fels und Wege zeigen natürliche Körnung.

**Why this priority**: Der Boden füllt das halbe Bild.

**Independent Test**: Wiese und Felswand aus der Nähe und aus der Ferne ansehen.

**Acceptance Scenarios**:

1. **Given** eine große Wiese, **When** ich herauszoome, **Then** sehe ich kein Kachelmuster.

### Edge Cases

- Eine Textur lädt nicht: Das selbst erzeugte Muster springt ein, das Spiel startet trotzdem.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Putz, Ziegel, Dach, Holz, Beton, Metall und Pflaster MÜSSEN Fototexturen mit passender Oberflächenneigung nutzen.
- **FR-002**: Wiese, Sand, Fels und Erde MÜSSEN Fototexturen nutzen, ohne sichtbare Wiederholung aus der Ferne.
- **FR-003**: Die Färbung der Gebäude MUSS erhalten bleiben.
- **FR-004**: Jede Fototextur MUSS unter CC0 stehen und mit Quelle in `THIRD_PARTY.md` aufgeführt sein.
- **FR-005**: Alle Texturen MÜSSEN mit dem Spiel ausgeliefert werden; das Spiel lädt nichts von fremden Servern.
- **FR-006**: Fehlt eine Textur, MUSS das Spiel mit einem Ersatzmuster starten.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Full HD auf „hoch“ hält in der großen Stadt mindestens 45 Bilder je Sekunde.
- **SC-002**: Alle Texturen zusammen sind kleiner als 6 MB.

## Assumptions

- Erlaubt sind Fototexturen. Fertige 3D-Modelle sind nicht umfasst.
