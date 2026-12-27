# Feature Specification: Handel und Verkehr

**Feature Branch**: `004-handel-und-verkehr`

**Created**: 2026-12-27

**Status**: Umgesetzt

**Input**: User description: "Eigene Frachter und Zeppeline. Jeder Hafen hat andere Preise, und auf See lauern Schmuggler."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Eine Handelsfahrt schicken (Priority: P1)

Ich vergleiche Preise, belade einen Frachter, schicke ihn los und erhalte bei Rückkehr Geld und Waren.

**Why this priority**: Handel überbrückt Mangel und verdient Geld.

**Independent Test**: Frachter mit Salz losschicken; nach der Reise stimmt der Erlös mit dem Hafenpreis überein.

**Acceptance Scenarios**:

1. **Given** ein freier Frachter und ein nutzbarer Hafen, **When** ich Ziel, Verkauf und Einkauf wähle, **Then** sehe ich erwarteten Erlös, Dauer und Risiko vor der Abfahrt.
2. **Given** ein Schiff unterwegs, **When** es ankommt, **Then** wird zu den dortigen Preisen verkauft und eingekauft, und es fährt zurück.
3. **Given** ich verkaufe viel vom Gleichen, **When** ich wiederkomme, **Then** ist der Preis dort gefallen und erholt sich mit der Zeit.

---

### User Story 2 - Schmugglern begegnen (Priority: P2)

Unterwegs halten Schmuggler den Frachter auf, und ich entscheide.

**Why this priority**: Bringt Spannung in sichere Routen.

**Independent Test**: Begegnung auslösen und jede Antwort durchspielen.

**Acceptance Scenarios**:

1. **Given** eine Begegnung, **When** ich zahle, ausweiche oder Ladung abgebe, **Then** tritt genau die beschriebene Folge ein.

---

### User Story 3 - In die Luft (Priority: P2)

Mit der Erfindung Luftschiffbau kaufe ich Zeppeline: schnell und schmugglersicher, aber klein und teuer.

**Why this priority**: Antwort auf Häfen, die trockenfallen.

**Independent Test**: Hafenort trockenfallen lassen; Frachter erreichen ihn nicht mehr, Zeppeline schon.

**Acceptance Scenarios**:

1. **Given** ein trockengefallener Handelsort, **When** ich einen Frachter schicken will, **Then** wird das mit Grund abgelehnt; ein Zeppelin darf fahren.

### Edge Cases

- Der eigene Hafen fällt trocken, während Schiffe unterwegs sind: Sie kehren heim und bleiben, bis wieder ein Hafen besteht.
- Bei Rückkehr ist das Lager voll: Überschuss wird zum halben Grundpreis verkauft.
- Das Geld reicht am Ziel nicht für den Einkauf: Es wird nur gekauft, was der Verkaufserlös und die Kasse decken.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Es MUSS fünf erfundene Handelsorte mit eigenen Preisen, Entfernungen und Risiken geben.
- **FR-002**: Preise MÜSSEN schwanken, auf Käufe und Verkäufe des Spielers reagieren und sich erholen.
- **FR-003**: Einkaufspreise MÜSSEN stets über den Verkaufspreisen desselben Ortes liegen.
- **FR-004**: Spieler MÜSSEN Frachter (benötigt Hafen) und Zeppeline (benötigt Luftschiffhafen und Erfindung) kaufen und verkaufen können.
- **FR-005**: Frachter MÜSSEN mehr laden, Zeppeline schneller sein und keinen Schmugglern begegnen.
- **FR-006**: Vor der Abfahrt MÜSSEN Dauer, Risiko und erwarteter Gewinn sichtbar sein.
- **FR-007**: Bei Begegnungen MUSS der Spieler zwischen Wegzoll zahlen, Ausweichen und Ladung abgeben wählen; Erfolgsaussichten sind sichtbar.
- **FR-008**: Handelsorte MÜSSEN ab einem festgelegten Meeresspiegel für Frachter unerreichbar werden; das Spiel warnt vorher.
- **FR-009**: Eine Fahrt MUSS sich als Dauerauftrag wiederholen lassen.
- **FR-010**: Schiffe unterwegs MÜSSEN auf der Karte ab- und anreisen.

### Key Entities

- **Handelsort**: Name, Entfernung, Risiko, Mindestspiegel, Preise.
- **Fahrzeug**: Art, Name, Zustand, Ladung, Auftrag.
- **Begegnung**: Forderung, Möglichkeiten, Erfolgsaussicht.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Eine erste Fahrt ist in höchstens 6 Klicks beauftragt.
- **SC-002**: Hin- und Herhandeln derselben Ware am selben Ort bringt niemals Gewinn.
- **SC-003**: Für jede Ware gibt es mindestens einen Ort, der über, und einen, der unter Grundpreis liegt.

## Assumptions

- Handelsorte liegen außerhalb der Karte.
- Begegnungen enden stets ohne Verletzte.
