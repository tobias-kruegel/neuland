# Feature Specification: Siedlung und Waren

**Feature Branch**: `002-siedlung-und-waren`

**Created**: 2026-12-27

**Status**: Umgesetzt

**Input**: User description: "Inseln besiedeln, Warenketten vom Salz bis zum Radio aufbauen, immer anspruchsvollere Bürger versorgen."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Häuser und erste Betriebe bauen (Priority: P1)

Ich wähle ein Gebäude, sehe eine Vorschau auf der Karte und setze es auf eigenes, trockenes Land. Menschen ziehen ein
und arbeiten.

**Why this priority**: Ohne Bauen gibt es kein Spiel.

**Independent Test**: Vom Start weg Haus und Fischerei bauen; Einwohner und Fischvorrat steigen.

**Acceptance Scenarios**:

1. **Given** genug Geld und Material, **When** ich ein Haus auf ein freies eigenes Feld setze, **Then** entsteht es, die Kosten werden abgezogen und Bewohner ziehen nach und nach ein.
2. **Given** ein ungeeigneter Platz, **When** die Vorschau darüber steht, **Then** ist sie rot und nennt den Grund.
3. **Given** ein eigenes Gebäude, **When** ich es abreiße, **Then** verschwindet es und die Hälfte des Materials kommt zurück.

---

### User Story 2 - Warenketten verknüpfen (Priority: P1)

Aus Salz und Holz wird Glas, aus Glas, Kupfer und Holz werden Radios.

**Why this priority**: Die Ketten sind der wirtschaftliche Kern.

**Independent Test**: Die Kette bis zum Radio bauen; der Radiovorrat wächst, solange alle Vorstufen liefern.

**Acceptance Scenarios**:

1. **Given** ein Betrieb ohne Rohstoff, **When** er arbeiten soll, **Then** steht er still und zeigt, was fehlt.
2. **Given** ein volles Lager, **When** ein Betrieb fertig wird, **Then** wartet er, und nichts geht verloren.
3. **Given** zu wenige Arbeitskräfte, **When** Betriebe arbeiten, **Then** sinkt ihre Leistung im gleichen Verhältnis.

---

### User Story 3 - Anspruchsvollere Bürger (Priority: P2)

Zufriedene Bewohner steigen auf, brauchen mehr und zahlen mehr.

**Why this priority**: Gibt dem Ausbau Richtung.

**Independent Test**: Brot bereitstellen und beobachten, wie Häuser zur Stufe Handwerker aufsteigen.

**Acceptance Scenarios**:

1. **Given** ein volles Haus mit gedeckten Bedürfnissen und Vorrat für die nächste Stufe, **When** einige Tage vergehen, **Then** steigt es auf und sieht stattlicher aus.
2. **Given** ein Haus, dem ein Gut lange fehlt, **When** die Geduld endet, **Then** steigt es ab und Bewohner ziehen fort.

---

### User Story 4 - Neuland nutzbar machen (Priority: P2)

Frischer Meeresboden ist salzig. Getreide wächst erst nach Jahren voll, Salz dafür sofort.

**Why this priority**: Verbindet Wirtschaft und Meer.

**Independent Test**: Hof auf frischem Meeresboden bauen; der Ertrag wächst mit den Jahren.

**Acceptance Scenarios**:

1. **Given** ein Hof auf frischem Boden, **When** ich ihn ansehe, **Then** erkenne ich Versalzung und erwarteten Ertrag.
2. **Given** eine Fischerei, deren Ufer sich entfernt, **When** die Reichweite überschritten ist, **Then** steht sie still und meldet „trockengefallen“.

### Edge Cases

- Geld reicht, Material nicht: Bau wird abgelehnt, das fehlende Material genannt.
- Das letzte Rathaus kann nicht abgerissen werden.
- Ein Gebäude über mehrere Parzellen ist nur erlaubt, wenn alle dem Spieler gehören.
- Bei null Einwohnern stehen Betriebe still, Siedler ziehen aber weiter zu, solange Fisch vorhanden ist.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Spieler MÜSSEN Gebäude nach Vorschau auf eigenes, trockenes, freies und nicht zu steiles Land setzen können.
- **FR-002**: Jede Ablehnung MUSS genau einen verständlichen Grund nennen.
- **FR-003**: Spieler MÜSSEN eigene Gebäude außer dem Rathaus abreißen können und erhalten die Hälfte des Materials.
- **FR-004**: Es MUSS zwölf Waren geben: Holz, Ziegel, Fisch, Getreide, Salz, Brot, Salzfisch, Rohöl, Kerosin, Kupfer, Glas, Radio.
- **FR-005**: Es MÜSSEN diese Umwandlungen gelten: Getreide + Salz → Brot; Fisch + Salz → Salzfisch; Rohöl → Kerosin; Salz + Holz → Glas; Kupfer + Glas + Holz → Radio; Holz → Ziegel.
- **FR-006**: Saline, Kupfermine und Bohrturm MÜSSEN eine Parzelle mit passendem Vorkommen voraussetzen.
- **FR-007**: Fischerei und Hafen MÜSSEN Wasser in Reichweite haben; verlieren sie es, stehen sie still, bis sie abgerissen werden oder die Reichweite steigt.
- **FR-008**: Forst und Getreidehof MÜSSEN auf frischem Meeresboden zunächst weniger liefern; der Ertrag wächst binnen vier Jahren auf das volle Maß.
- **FR-009**: Alle Betriebe teilen ein gemeinsames Lager mit Höchstmenge je Ware; Lagerhäuser erhöhen sie.
- **FR-010**: Leistung MUSS von Arbeitskräften, Rohstoffen, Lagerplatz und Erfindungen abhängen; das Betriebsfenster MUSS den bremsenden Grund zeigen.
- **FR-011**: Es MUSS vier Bewohnerstufen geben: Siedler (Fisch), Handwerker (+ Brot), Bürger (+ Salzfisch, Kerosin), Städter (+ Glas, Radio).
- **FR-012**: Häuser MÜSSEN bei gedecktem Bedarf aufsteigen und bei anhaltendem Mangel absteigen.
- **FR-013**: Bewohner MÜSSEN für verbrauchte Waren bezahlen.
- **FR-014**: Betriebe MÜSSEN laufenden Unterhalt kosten und sich pausieren lassen; pausierte kosten die Hälfte.
- **FR-015**: Neue Gebäude MÜSSEN selbsttätig einen Weg zum bestehenden Wegenetz erhalten.
- **FR-016**: Parks und Akademien MÜSSEN Stimmung beziehungsweise Forschung fördern.

### Key Entities

- **Gebäude**: Art, Ort, Besitzer, Zustand, Fortschritt, Hemmnis.
- **Haus**: Stufe, Bewohner, Versorgung, Aufstiegsfortschritt.
- **Ware**: Name, Grundpreis, Vorrat, Höchstmenge.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Ein neuer Spieler baut in den ersten 3 Minuten mindestens ein Haus und einen Betrieb.
- **SC-002**: Die Kette bis zum Radio ist bei planvollem Spiel bis zum Ende des achten Spieljahres erreichbar.
- **SC-003**: Warenbestände werden nie negativ und überschreiten nie die Höchstmenge.
- **SC-004**: Jeder stillstehende Betrieb nennt seinen Grund.

## Assumptions

- Waren bewegen sich ohne einzelne Transportwagen ins gemeinsame Lager.
- Wege kosten nichts und dienen dem Bild, nicht der Logistik. Den sichtbaren Verkehr beschreibt 008.
