# Feature Specification: Inselwelt und Grafik

**Feature Branch**: `001-inselwelt-und-grafik`

**Created**: 2026-12-27

**Status**: Umgesetzt

**Input**: User description: "1931 senkt ein Riesendamm das Meer, Jahr für Jahr. Meeresboden wird Bauland, Häfen fallen trocken. Bitte mit realistischerer Grafik als im Skribble und ohne Urheberrechte zu verletzen."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Eine glaubwürdige Insel betrachten (Priority: P1)

Ich starte ein Spiel und sehe eine räumliche Küstenlandschaft mit Insel, Meer, Himmel, Stadt und dem großen Damm. Ich
schwenke, drehe und zoome frei.

**Why this priority**: Die Welt ist Spielbrett und erster Eindruck zugleich.

**Independent Test**: Neues Spiel starten, Kamera in alle Richtungen bewegen, alle Landschaftsteile wiedererkennen.

**Acceptance Scenarios**:

1. **Given** ein neues Spiel, **When** die Karte erscheint, **Then** sind Insel, Wasser, alter Hafen, Startsiedlung und Damm räumlich mit Licht und Schatten zu sehen.
2. **Given** die Karte, **When** ich ziehe, drehe oder das Mausrad benutze, **Then** folgt die Kamera weich und bleibt über dem Gelände und im Kartenbereich.

---

### User Story 2 - Das Meer sinken sehen (Priority: P1)

Jahr für Jahr zieht sich das Meer zurück. Frischer Meeresboden taucht auf, trocknet und wird langsam grün.

**Why this priority**: Das sinkende Meer ist die Kernidee des Spiels.

**Independent Test**: Meeresspiegel um 10 m senken und prüfen, dass die Küstenlinie wandert und mehr Baufelder trocken sind.

**Acceptance Scenarios**:

1. **Given** ein Meeresspiegel von −38 m, **When** die Konferenz 4 m Senkung beschließt, **Then** sinkt das Wasser im Lauf des Folgejahres sichtbar und stufenlos auf −42 m.
2. **Given** ein Hafen am Ufer, **When** das Wasser sich zu weit entfernt, **Then** liegt er sichtbar trocken und das Spiel meldet es.

---

### User Story 3 - Eine lebendige Welt (Priority: P2)

Wellen, Rauch, Schiffe, Luftschiffe, Bäume und Jahreszeiten machen die Insel lebendig.

**Why this priority**: Trägt die Stimmung, ist für die Regeln aber nicht nötig.

**Independent Test**: Ein Spieljahr beobachten; jede Jahreszeit und jeder Betrieb ist am Bild erkennbar.

**Acceptance Scenarios**:

1. **Given** ein arbeitender Betrieb mit Schornstein, **When** ich hinsehe, **Then** steigt Rauch auf; steht er still, bleibt der Rauch aus.
2. **Given** der Wechsel zum Winter, **When** er eintritt, **Then** ändern sich Licht und Bewuchs, und auf den Höhen liegt Schnee.

---

### User Story 4 - Auch auf schwächeren Rechnern (Priority: P3)

Ich wähle eine Grafikstufe, die zu meinem Rechner passt.

**Why this priority**: Ohne sie schließt die aufwendigere Grafik Spieler aus.

**Independent Test**: Alle Stufen nacheinander wählen; das Spiel bleibt spielbar und der Spielstand unberührt.

**Acceptance Scenarios**:

1. **Given** ein laufendes Spiel, **When** ich die Stufe wechsle, **Then** ändert sich die Darstellung ohne Verlust des Spielstands.

### Edge Cases

- Der Rechner kann keine 3D-Grafik darstellen: Das Spiel erklärt das verständlich, statt leer zu bleiben.
- Das Meer erreicht die tiefste Marke: Es sinkt nicht weiter, die Konferenz bietet nur noch „halten“ an.
- Zwei Welten mit gleichem Startwert sind identisch.
- Das Fenster ändert seine Größe: Bild und Bedienung passen sich an.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Das Spiel MUSS eine räumliche Karte mit Hauptinsel, Nebeninseln, flachem Schelf, tiefem Meer und Gebirge am Damm zeigen.
- **FR-002**: Die Karte MUSS aus einem Startwert entstehen; gleicher Startwert ergibt gleiches Gelände, gleiche Parzellen und Vorkommen.
- **FR-003**: Das Spiel MUSS im Frühling 1931 bei −38 m beginnen; „0 m“ ist der Meeresspiegel vor dem Dammbau.
- **FR-004**: Der Meeresspiegel MUSS sich über das Jahr verteilt um den beschlossenen Wert senken, höchstens bis −92 m.
- **FR-005**: Gelände über dem Meeresspiegel MUSS sofort als trocken gelten; das Spiel MUSS je Feld wissen, seit wann es trocken ist.
- **FR-006**: Oberflächen MÜSSEN Fels, altes Grasland, Strand, nassen Meeresboden, Salzkruste und begrünten Neuboden unterscheiden.
- **FR-007**: Wasser MUSS Tiefe, Wellen, Himmelsspiegelung, Sonnenglanz und Uferschaum zeigen.
- **FR-008**: Licht MUSS gerichtete Sonne, weiche Schatten, Dunst in der Ferne und natürliche Belichtung umfassen.
- **FR-009**: Der Damm MUSS als Großbauwerk mit höherem Außenmeer dahinter und herabstürzendem Wasser zu sehen sein.
- **FR-010**: Jede Gebäudeart MUSS eine eigene, unverwechselbare Gestalt mit Dach-, Mauer- und Fensterdetails haben.
- **FR-011**: Ein alter, seit 1928 trockener Hafen mit gestrandeten Schiffen MUSS auf der Karte beschriftet sein.
- **FR-012**: Frachter, Luftschiffe, Rauch und Bäume MÜSSEN sich bewegen; Bewegung folgt dem Spielzustand.
- **FR-013**: Jahreszeiten MÜSSEN Licht, Bewuchs und Schnee beeinflussen.
- **FR-014**: Die Kamera MUSS mit Maus, Tastatur und Berührung steuerbar sein.
- **FR-015**: Es MUSS drei Grafikstufen geben (niedrig, mittel, hoch), die während des Spiels wechselbar sind.
- **FR-016**: Modelle und Muster MÜSSEN vom Spiel selbst erzeugt werden; ausgenommen sind CC0-Fototexturen für Oberflächen (siehe 010). Fremde Modelldateien sind ausgeschlossen.
- **FR-017**: Ohne 3D-Unterstützung MUSS das Spiel eine verständliche Meldung zeigen.

### Key Entities

- **Gelände**: Höhe je Baufeld, unveränderlich, aus dem Startwert.
- **Meer**: aktueller Spiegel, Zielspiegel des Jahres, tiefste Marke.
- **Baufeld**: Höhe, Parzelle, trocken seit, belegt durch.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Auf einem Rechner mit eigener Grafikkarte läuft die Karte in Full HD auf Stufe „hoch“ mit mindestens 45 Bildern je Sekunde.
- **SC-002**: Von −38 m bis −60 m wächst die trockene Fläche um mindestens 50 %.
- **SC-003**: Ein neues Spiel ist nach höchstens 10 Sekunden bedienbar.
- **SC-004**: Die Prüfung aller ausgelieferten Dateien findet keine fremden Modelle oder Klänge und nur Bilder, die mit Quelle und Lizenz in `THIRD_PARTY.md` stehen.

## Assumptions

- „Realistischer“ heißt: räumliche Darstellung mit glaubwürdigem Licht, Wasser und Material, keine Fotografie.
- Zielgerät ist ein Rechner mit Maus; Tablets sind möglich, Telefone nicht im Blick.
- Tag und Nacht wechseln nicht; die Jahreszeit bestimmt das Licht.
