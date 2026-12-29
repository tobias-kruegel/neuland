# Feature Specification: Realistischere Grafik

**Feature Branch**: `claude/project-thread-fs1wwu`

**Created**: 2026-12-28

**Status**: Umgesetzt

**Input**: „geht es noch realistischer mit der Grafik?“

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Licht wie auf einem Foto (Priority: P1)

Ich sehe die Stadt in natürlichem Licht. Ecken, Gassen und der Raum unter Bäumen sind dunkler, Schatten haben weiche Ränder.

**Why this priority**: Licht entscheidet am stärksten, ob ein Bild echt wirkt.

**Independent Test**: Dieselbe Ansicht vorher und nachher vergleichen.

**Acceptance Scenarios**:

1. **Given** eine enge Gasse auf „hoch“, **When** ich heranzoome, **Then** dunkelt der Übergang von Wand zu Boden weich ab.
2. **Given** ein sonniger Sommertag, **When** ich über die Stadt schaue, **Then** wirken Farben gedeckt und helle Flächen reißen nicht aus.

### User Story 2 - Gebäude mit Alter (Priority: P1)

Häuser zeigen Spuren von Wetter und Bewohnern, statt frisch gestrichen zu wirken.

**Why this priority**: Gleichmäßig saubere Flächen verraten das Modell.

**Independent Test**: Zwei Häuser gleicher Bauart nebeneinander ansehen; Flecken, Regenspuren und Fenster unterscheiden sich.

**Acceptance Scenarios**:

1. **Given** zwei gleiche Stadthäuser, **When** ich sie vergleiche, **Then** haben sie verschiedene Flecken und Vorhänge.
2. **Given** eine Ziegelwand aus der Nähe, **When** ich die Steine mit einem Fenster vergleiche, **Then** haben sie eine glaubhafte Größe.

### User Story 3 - Natürliche Bäume und Wiesen (Priority: P2)

Laubbäume haben lockere Kronen mit Ästen, Fichten hängende Zweige, Wiesen verschieden hohes Gras.

**Why this priority**: Bewuchs bedeckt den größten Teil der Insel.

**Independent Test**: Waldrand aus der Nähe und aus der Ferne ansehen, in allen Jahreszeiten.

**Acceptance Scenarios**:

1. **Given** ein Wald, **When** ich herauszoome, **Then** bleiben die Kronen dicht.

### Edge Cases

- Stufe „niedrig“: Raumschatten entfallen, Oberflächen und Bäume bleiben neu.
- Winter: Schnee deckt Flecken und Moos auf Dächern zu.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Auf „mittel“ und „hoch“ MÜSSEN Ecken, Gassen und Flächen unter Überständen weich abdunkeln.
- **FR-002**: Schattenränder MÜSSEN weich sein.
- **FR-003**: Farben MÜSSEN gedeckt und natürlich wirken; sonnenhelle Flächen MÜSSEN Zeichnung behalten.
- **FR-004**: Mauern, Putz, Holz, Metall und Dächer MÜSSEN Flecken, Regenspuren und Schmutz am Sockel zeigen, je Standort verschieden.
- **FR-005**: Ziegel, Dachpfannen und Pflastersteine MÜSSEN zur Größe von Türen und Fenstern passen.
- **FR-006**: Hinter Fenstern MÜSSEN Räume, Vorhänge oder Rollos zu sehen sein; Scheiben MÜSSEN den Himmel verschieden spiegeln.
- **FR-007**: Bäume MÜSSEN unregelmäßige Kronen mit Ästen haben und Sonnenlicht durchscheinen lassen.
- **FR-008**: Wiesen MÜSSEN Flecken verschieden hohen Grases zeigen.
- **FR-009**: Alle Modelle MÜSSEN weiter vom Spiel selbst erzeugt werden. (Muster: abgelöst durch 010)

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Full HD auf „hoch“ hält in der großen Stadt mindestens 45 Bilder je Sekunde.
- **SC-002**: Keine Grafikstufe braucht je Bild mehr als die anderthalbfache Zeit des Stands davor.
- **SC-003**: Der Wechsel zwischen allen Stufen löst keinen Fehler aus.

## Assumptions

- „Realistischer“ meint Licht, Oberflächen und Bewuchs. Die Figuren bleiben etwas größer als maßstäblich (siehe 008).
