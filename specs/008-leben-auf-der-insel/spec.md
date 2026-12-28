# Feature Specification: Leben auf der Insel

**Feature Branch**: `008-leben-auf-der-insel`

**Created**: 2026-12-28

**Status**: Umgesetzt

**Input**: User description: "Kannst du die Grafik noch schöner und detaillierter machen? Es wirkt etwas leblos. Evtl. auch mit Menschen, die herumlaufen, ggf. auch ein paar Fahrzeuge."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Menschen sehen (Priority: P1)

Ich schaue auf meine Stadt und sehe Menschen: Sie gehen auf den Wegen, verschwinden in Häusern, arbeiten auf dem Feld und stehen auf dem Rathausplatz zusammen.

**Why this priority**: Fehlende Menschen sind der Hauptgrund, warum die Insel leblos wirkt.

**Independent Test**: Eine gewachsene Stadt aus der Nähe betrachten; Fußgänger bewegen sich und bleiben auf den Wegen.

**Acceptance Scenarios**:

1. **Given** eine bewohnte Siedlung, **When** ich heranzoome, **Then** gehen dort Menschen mit sichtbarer Schrittbewegung.
2. **Given** eine wachsende Stadt, **When** mehr Einwohner einziehen, **Then** sind mehr Menschen unterwegs.
3. **Given** ein arbeitender Betrieb, **When** ich ihn ansehe, **Then** sind dort Menschen bei der Arbeit; steht er still, fehlen sie.

---

### User Story 2 - Verkehr sehen (Priority: P1)

Auf den Straßen fahren Pferdewagen, Fahrräder, Autos, Lastwagen und Busse im Stil der Dreißigerjahre, vor der Küste Boote.

**Why this priority**: Vom Auftraggeber ausdrücklich gewünscht.

**Independent Test**: Verkehr eine Minute beobachten; Fahrzeuge fahren rechts, halten Abstand und verlassen die Straße nicht.

**Acceptance Scenarios**:

1. **Given** eine kleine Siedlung, **When** ich sie ansehe, **Then** überwiegen Pferdewagen und Fahrräder.
2. **Given** eine Stadt, **When** ich sie ansehe, **Then** überwiegen Autos, Lastwagen und Busse.
3. **Given** ein langsames Fahrzeug, **When** ein schnelleres aufschließt, **Then** bremst dieses.

---

### User Story 3 - Eine detailreiche Umgebung (Priority: P2)

Straßen, Höfe, Dächer und Wiesen zeigen aus der Nähe Einzelheiten.

**Why this priority**: Schließt die kahlen Flächen, die zwischen den Gebäuden auffallen.

**Independent Test**: Dieselbe Stadt vorher und nachher aus gleicher Kamerastellung vergleichen.

**Acceptance Scenarios**:

1. **Given** eine Straße in der Stadt, **When** ich heranzoome, **Then** hat sie Pflaster, Bordstein, Gehweg und Laternen; auf dem Land ist sie ein Weg mit Fahrspuren.
2. **Given** freie Flächen zwischen Häusern, **When** ich sie ansehe, **Then** stehen dort Bäume, Beete, Bänke und Ähnliches.
3. **Given** Wind, **When** ich Bäume, Felder und Fahnen ansehe, **Then** bewegen sie sich.

---

### User Story 4 - Auf Wunsch ruhiger (Priority: P3)

Ich kann Menschen und Verkehr abschalten.

**Why this priority**: Schwächere Rechner und Menschen, die Bewegung stört.

**Independent Test**: Einstellung umschalten; die Figuren verschwinden und kommen wieder, der Spielstand bleibt gleich.

**Acceptance Scenarios**:

1. **Given** ein laufendes Spiel, **When** ich „Straßenleben“ ausschalte, **Then** verschwinden Menschen, Tiere und Verkehr, und die Wahl bleibt gespeichert.

### Edge Cases

- Eine Straße wird unter Fahrzeugen abgerissen oder verändert: Betroffene tauchen anderswo wieder auf.
- Sackgasse: Fußgänger und Fahrzeuge wenden.
- Ein Wegstück ohne Anschluss: Dort fährt nichts.
- Das Meer sinkt unter einem Boot weg: Das Boot sucht tieferes Wasser oder verschwindet.
- Das Spiel ist angehalten: Das Leben auf den Straßen geht weiter, die Spielzeit nicht.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Auf Wegen MÜSSEN Menschen mit Schrittbewegung in verschiedener Kleidung gehen, darunter Kinder.
- **FR-002**: Die Zahl der Menschen und Fahrzeuge MUSS mit Einwohnern und Wegen wachsen und je Grafikstufe begrenzt sein.
- **FR-003**: Fußgänger MÜSSEN Gebäude betreten und verlassen.
- **FR-004**: An arbeitenden Betrieben und auf Plätzen MÜSSEN Menschen passend zum Ort zu sehen sein.
- **FR-005**: Es MUSS mindestens fünf Fahrzeugarten geben: Pferdewagen, Fahrrad, Auto, Lastwagen, Bus.
- **FR-006**: Fahrzeuge MÜSSEN rechts fahren, Abstand halten und auf der Straße bleiben.
- **FR-007**: Die Mischung der Fahrzeuge MUSS zur Entwicklung der Siedlung passen.
- **FR-008**: Vor der Küste MÜSSEN Boote auf ausreichend tiefem Wasser fahren.
- **FR-009**: Bei Getreidehöfen MÜSSEN Tiere weiden.
- **FR-010**: Straßen in der Stadt MÜSSEN gepflastert sein, mit Bordstein und Gehweg; Wege auf dem Land MÜSSEN Fahrspuren zeigen.
- **FR-011**: Freie Flächen in der Siedlung MÜSSEN mit passenden Einzelheiten gefüllt sein, ohne Bauplätze zu sperren.
- **FR-012**: Bäume, Felder, Fahnen und Mühlräder MÜSSEN sich bewegen.
- **FR-013**: Stadthäuser MÜSSEN sich in Dachform, Fassade und Erdgeschoss unterscheiden.
- **FR-014**: Das Straßenleben DARF den Spielverlauf und den Spielstand nicht beeinflussen.
- **FR-015**: Spieler MÜSSEN das Straßenleben abschalten können.
- **FR-016**: Alle neuen Figuren, Fahrzeuge und Muster MÜSSEN eigene, vom Programm erzeugte Entwürfe ohne Marken sein.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In einer Stadt mit 10.000 Einwohnern sind auf „hoch“ mindestens 300 Menschen und 40 Fahrzeuge unterwegs.
- **SC-002**: Full HD auf „hoch“ hält in der großen Stadt mindestens 45 Bilder je Sekunde.
- **SC-003**: Während einer Minute Verkehr verlässt kein Fahrzeug das Wegenetz.
- **SC-004**: Der gespeicherte Spielstand ist mit und ohne Straßenleben gleich.

## Assumptions

- Menschen und Fahrzeuge sind Darstellung. Waren gelangen weiter ohne einzelne Transporte ins Lager (siehe 002).
- Figuren sind etwas größer als maßstäblich, damit sie aus üblicher Höhe erkennbar sind.
