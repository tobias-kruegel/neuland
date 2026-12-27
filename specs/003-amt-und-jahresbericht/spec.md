# Feature Specification: Amt und Jahresbericht

**Feature Branch**: `003-amt-und-jahresbericht`

**Created**: 2026-12-27

**Status**: Draft

**Input**: User description: "Jahresbericht, Steuern, Kornpreis und Volkslaune. Du steigst vom Siedler bis zum Präsidenten auf."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Jahr abrechnen und Kurs setzen (Priority: P1)

Zum Jahreswechsel lese ich den Bericht und lege Steuersatz und Kornpreis für das neue Jahr fest.

**Why this priority**: Gibt jedem Jahr Abschluss und Entscheidung.

**Independent Test**: Ein Jahr laufen lassen, Bericht prüfen, Werte ändern, Wirkung im Folgejahr sehen.

**Acceptance Scenarios**:

1. **Given** das Ende des Winters, **When** das Jahr wechselt, **Then** hält das Spiel an und zeigt Einnahmen, Ausgaben, Einwohner, Stimmung und gewonnenes Land.
2. **Given** der Bericht, **When** ich Steuern oder Kornpreis ändere, **Then** sehe ich vor der Bestätigung die erwartete Wirkung auf Kasse und Stimmung.

---

### User Story 2 - Volkslaune verstehen (Priority: P1)

Ich sehe, wie es den Leuten geht und warum.

**Why this priority**: Stimmung entscheidet über Zuzug, Aufstieg und Niederlage.

**Independent Test**: Steuern stark erhöhen; die Stimmung sinkt und die Aufschlüsselung nennt Steuern als Grund.

**Acceptance Scenarios**:

1. **Given** die Kopfleiste, **When** ich die Volkslaune öffne, **Then** sehe ich jede Ursache mit ihrem Beitrag.

---

### User Story 3 - Im Rang aufsteigen (Priority: P2)

Vom Siedler werde ich Schritt für Schritt Präsident.

**Why this priority**: Ist der rote Faden und das Siegziel.

**Independent Test**: Bedingungen eines Rangs erfüllen und beim Jahresbericht die Ernennung erhalten.

**Acceptance Scenarios**:

1. **Given** alle Bedingungen des nächsten Rangs, **When** der Jahresbericht erscheint, **Then** werde ich ernannt und erhalte eine Prämie.
2. **Given** ein Rang fehlt noch etwas, **When** ich nachsehe, **Then** sehe ich jede Bedingung mit Ist und Soll.
3. **Given** alle Bedingungen für das Präsidentenamt, **When** der Bericht erscheint, **Then** habe ich gewonnen und darf weiterspielen.

### Edge Cases

- Die Kasse ist negativ: erlaubt, aber mit Zinsen und Warnung.
- Zwei Berichte nacheinander mit mehr als 10.000 Kronen Schulden beenden das Spiel.
- Zwei Berichte nacheinander mit Volkslaune unter 15 beenden das Spiel durch Abwahl.
- Es wird höchstens ein Rang je Jahr verliehen.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Ein Jahr MUSS aus Frühling, Sommer, Herbst und Winter gleicher Länge bestehen.
- **FR-002**: Beim Jahreswechsel MUSS das Spiel anhalten und den Jahresbericht zeigen.
- **FR-003**: Der Bericht MUSS Einnahmen und Ausgaben nach Quellen, Einwohner, Volkslaune, Meeresspiegel und Rangfortschritt enthalten, jeweils mit Vorjahresvergleich.
- **FR-004**: Spieler MÜSSEN den Steuersatz von 0 bis 30 % und den Kornpreis von 50 bis 200 % festlegen können.
- **FR-005**: Höhere Steuern und höhere Kornpreise MÜSSEN mehr einbringen und die Stimmung senken.
- **FR-006**: Volkslaune MUSS zwischen 0 und 100 liegen, sich allmählich ändern und in benannte Ursachen aufgeschlüsselt sein.
- **FR-007**: Volkslaune MUSS als Wort erscheinen: Aufgebracht, Unzufrieden, Gelassen, Zufrieden, Begeistert.
- **FR-008**: Volkslaune MUSS Zuzug und Aufstieg der Häuser beeinflussen.
- **FR-009**: Es MUSS sieben Ränge geben: Siedler, Vorsteher, Bürgermeister, Landrätin/Landrat, Gouverneur, Minister, Präsident.
- **FR-010**: Jeder Rang MUSS sichtbare Bedingungen und eine Prämie haben.
- **FR-011**: Das Präsidentenamt MUSS zusätzlich den Vertrag „Meeresfrieden“ (Feature 006) voraussetzen.
- **FR-012**: Sieg und Niederlage MÜSSEN mit Begründung und Rückblick angezeigt werden.
- **FR-013**: Schulden MÜSSEN 10 % Zinsen je Jahr kosten.

### Key Entities

- **Amtsjahr**: Einnahmen und Ausgaben nach Quelle, Kennzahlen zum Jahresende.
- **Rang**: Name, Bedingungen, Prämie.
- **Volkslaune**: Wert und Liste der Ursachen.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Die Summe der ausgewiesenen Posten entspricht in jedem Jahr genau der Änderung der Kasse.
- **SC-002**: Ein planvoll spielender Mensch kann das Präsidentenamt in 12 bis 25 Spieljahren erreichen.
- **SC-003**: Völlige Untätigkeit führt weder in den ersten zwei Jahren zur Niederlage noch jemals zum Sieg.

## Assumptions

- Rangnamen werden in der Kurzform angezeigt; Anrede und Texte bleiben geschlechtsneutral.
- Die Währung heißt Kronen und ist erfunden.
