# Feature Specification: Parzellen und Bohrungen

**Feature Branch**: `005-parzellen-und-bohrungen`

**Created**: 2026-12-27

**Status**: Umgesetzt

**Input**: User description: "Parzellen ersteigern, bohren, Rivalen sabotieren. Minispiele: Bohrkopf lenken, Brand löschen. Auktion: Parzelle 14, frisch trockengefallen, Salz sicher, Öl vermutet, Konsul Brandt bietet mit; Erhöhen oder Aussteigen."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Neues Land ersteigern (Priority: P1)

Frisch trockenes Land kommt unter den Hammer. Ich biete gegen Rivalen und entscheide, wann Schluss ist.

**Why this priority**: So wächst mein Gebiet.

**Independent Test**: Auktion öffnen, erhöhen bis die Rivalen aufgeben; Parzelle gehört mir und das Gebot ist abgebucht.

**Acceptance Scenarios**:

1. **Given** eine trockene freie Parzelle, **When** ich ihre Versteigerung beantrage oder das Amt sie ausruft, **Then** sehe ich Größe, sichere und vermutete Vorkommen, Bieter und Höchstgebot.
2. **Given** eine laufende Auktion, **When** ich erhöhe, **Then** führe ich; Rivalen ziehen nach, solange es sich für sie lohnt.
3. **Given** niemand erhöht mehr, **When** der dritte Hammerschlag fällt, **Then** erhält der Höchstbietende die Parzelle.
4. **Given** ich steige aus, **When** Rivalen übrig sind, **Then** geht die Parzelle an einen von ihnen und er baut dort sichtbar.

---

### User Story 2 - Bohrkopf lenken (Priority: P2)

Auf einer Parzelle mit Öl baue ich einen Bohrturm und lenke den Bohrkopf an Fels vorbei zur Lagerstätte.

**Why this priority**: Macht aus dem Ölfund ein Erlebnis.

**Independent Test**: Minispiel starten, Lagerstätte treffen; der Turm fördert mehr als bei verfehlter Bohrung.

**Acceptance Scenarios**:

1. **Given** ein neuer Bohrturm, **When** ich die Bohrung starte, **Then** steuere ich mit Pfeiltasten, A/D oder Zeiger und sehe Tiefe und verbleibendes Gestänge.
2. **Given** ich überspringe, **When** der Vorarbeiter übernimmt, **Then** gilt ein mittleres Ergebnis.

---

### User Story 3 - Brand löschen (Priority: P2)

Ein Bohrturm brennt. Ich richte den Wasserstrahl auf die Flammen.

**Why this priority**: Gibt dem Ölgeschäft ein Risiko mit eigener Gegenwehr.

**Independent Test**: Brand auslösen, löschen, Gebäude bleibt erhalten; bei Misserfolg ist es beschädigt.

**Acceptance Scenarios**:

1. **Given** ein Brand, **When** ich alle Flammen rechtzeitig lösche, **Then** arbeitet der Turm weiter.
2. **Given** ich schaffe es nicht, **When** die Zeit endet, **Then** steht der Turm still, bis ich ihn gegen Geld repariere.

---

### User Story 4 - Rivalen Streiche spielen (Priority: P3)

Ich beauftrage heimliche Aktionen und riskiere, ertappt zu werden.

**Why this priority**: Würzt den Wettbewerb, ist aber verzichtbar.

**Independent Test**: Jede Aktion ausführen; Wirkung und Folgen bei Entdeckung prüfen.

**Acceptance Scenarios**:

1. **Given** ein Rivale, **When** ich eine Aktion wähle, **Then** sehe ich vorher Preis, Wirkung und Entdeckungsrisiko.
2. **Given** ich werde ertappt, **When** das geschieht, **Then** zahle ich Strafe und verliere Ansehen beim Rivalen und beim Volk.

### Edge Cases

- Ich habe nicht genug Geld für das nächste Gebot: „Erhöhen“ ist gesperrt und nennt den Grund.
- Niemand bietet: Die Parzelle bleibt frei und kann später erneut aufgerufen werden.
- Vermutetes Öl erweist sich als trocken: Das Baugeld des Turms wird zur Hälfte erstattet.
- Alle Parzellen sind vergeben: Es werden keine Auktionen mehr ausgerufen.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Die Karte MUSS in etwa 60 nummerierte Parzellen unregelmäßiger Form geteilt sein; Grenzen und Besitzer sind einblendbar.
- **FR-002**: Der Spieler MUSS mit zusammenhängendem Land um die alte Insel starten.
- **FR-003**: Eine Parzelle MUSS versteigerbar sein, sobald mindestens 45 % ihrer Fläche trocken sind.
- **FR-004**: Das Amt MUSS regelmäßig Auktionen ausrufen; Spieler MÜSSEN zusätzlich selbst eine beantragen können.
- **FR-005**: Vorkommen (Salz, Öl, Kupfer) MÜSSEN als „sicher“, „vermutet“ oder „keine“ erscheinen; Vermutungen können falsch sein.
- **FR-006**: Ein Gutachten MUSS gegen Gebühr Gewissheit schaffen.
- **FR-007**: Drei erfundene Rivalen MÜSSEN nach eigenem Vermögen und eigener Einschätzung bieten und nie über ihre Mittel gehen.
- **FR-008**: Eine Auktion MUSS nach drei Hammerschlägen ohne neues Gebot enden; die Spielzeit ruht währenddessen.
- **FR-009**: Rivalen MÜSSEN auf ihren Parzellen sichtbar bauen.
- **FR-010**: Bohrtürme MÜSSEN erst nach einer Bohrung fördern; das Ergebnis bestimmt die Fördermenge.
- **FR-011**: Bohrtürme und Raffinerien MÜSSEN Feuer fangen können; eine Feuerwache in der Nähe senkt Risiko und Schaden.
- **FR-012**: Beide Minispiele MÜSSEN sich überspringen lassen und ohne Tastatur spielbar sein.
- **FR-013**: Es MÜSSEN drei heimliche Aktionen bereitstehen: Gerücht streuen, Gestänge lockern, Karten abzeichnen.
- **FR-014**: Rivalen mit schlechtem Verhältnis MÜSSEN ihrerseits Streiche spielen können; der Vertrag „Nichteinmischung“ schließt das aus.
- **FR-015**: Bei gutem Verhältnis MUSS ein Rivale eine Parzelle gegen Aufpreis verkaufen und räumen, damit Land nie endgültig verloren ist.

### Key Entities

- **Parzelle**: Nummer, Felder, Besitzer, wahre und bekannte Vorkommen.
- **Auktion**: Parzelle, Höchstgebot, Führender, Hammerschläge, aktive Bieter.
- **Rivale**: Name, Vermögen, Verhältnis zum Spieler, Vorlieben, Parzellen.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Eine Auktion dauert höchstens 90 Sekunden.
- **SC-002**: Mindestens 80 % der als „sicher“ und 40 bis 80 % der als „vermutet“ gemeldeten Vorkommen sind vorhanden; „sicher“ stimmt immer.
- **SC-003**: Jedes Minispiel dauert höchstens 60 Sekunden.
- **SC-004**: In jeder Welt liegen Öl und Kupfer in erreichbarer Nähe der Startparzellen.

## Assumptions

- Sabotage bleibt im Rahmen von Streichen: Niemand kommt zu Schaden.
- Rivalen spielen vereinfacht: Einkommen nach Parzellen statt vollständiger Wirtschaft.
