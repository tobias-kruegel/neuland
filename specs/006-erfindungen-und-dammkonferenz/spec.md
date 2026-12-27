# Feature Specification: Erfindungen und Dammkonferenz

**Feature Branch**: `006-erfindungen-und-dammkonferenz`

**Created**: 2026-12-27

**Status**: Umgesetzt

**Input**: User description: "Erfindungen und Verträge. Alle verhandeln mit: Wie tief darf das Meer noch sinken?"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Über das Meer verhandeln (Priority: P1)

Jeden Herbst tagt die Dammkonferenz. Ich schlage vor, wie weit das Meer im nächsten Jahr sinken soll, werbe um Stimmen
und lebe mit dem Ergebnis.

**Why this priority**: Verbindet alle Spielteile mit der Kernfrage.

**Independent Test**: Konferenz öffnen, Vorschlag wählen, Stimmen gewinnen; das Ergebnis bestimmt die Senkung des Folgejahres.

**Acceptance Scenarios**:

1. **Given** der Herbst beginnt, **When** die Konferenz tagt, **Then** sehe ich jede Partei mit Wunsch, Begründung und voraussichtlicher Stimme zu meinem Vorschlag.
2. **Given** eine zögernde Partei, **When** ich ihr ein Zugeständnis mache, **Then** steigt ihre Zustimmung um den angezeigten Wert.
3. **Given** mein Vorschlag findet keine Mehrheit, **When** abgestimmt ist, **Then** gilt der mittlere Wunsch aller Parteien.

---

### User Story 2 - Erfinden (Priority: P2)

Akademien liefern Wissen, mit dem ich Erfindungen freischalte.

**Why this priority**: Gibt langfristige Ziele und Antworten auf das sinkende Meer.

**Independent Test**: Akademie bauen, Erfindung wählen, Wirkung nach Abschluss messen.

**Acceptance Scenarios**:

1. **Given** eine Akademie, **When** ich eine Erfindung wähle, **Then** sehe ich Wirkung, Kosten, Voraussetzungen und Fortschritt.
2. **Given** genug Wissen, **When** die Erfindung fertig ist, **Then** wirkt sie sofort.

---

### User Story 3 - Verträge schließen (Priority: P2)

Mit guten Beziehungen schließe ich Verträge und am Ende den Meeresfrieden.

**Why this priority**: Der Meeresfrieden ist Bedingung für den Sieg.

**Independent Test**: Beziehung verbessern, Vertrag schließen, Wirkung prüfen.

**Acceptance Scenarios**:

1. **Given** ausreichend gutes Verhältnis, **When** ich einen Vertrag anbiete, **Then** wird er geschlossen und wirkt.
2. **Given** alle Bedingungen des Meeresfriedens, **When** ich ihn auf der Konferenz vorschlage und vier von fünf Stimmen erhalte, **Then** wird der Meeresspiegel dauerhaft festgeschrieben.

### Edge Cases

- Die tiefste Marke ist erreicht: Nur „halten“ steht zur Wahl.
- Nach dem Meeresfrieden tagt keine Konferenz mehr.
- Ich vertrage mich mit niemandem: Die Konferenz beschließt auch ohne mich.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Die Dammkonferenz MUSS einmal im Jahr zu Herbstbeginn tagen und die Senkung des Folgejahres festlegen: 0, 2, 4 oder 6 m.
- **FR-002**: Es MÜSSEN fünf Parteien mit je einer Stimme teilnehmen: der Spieler, die drei Rivalen und der Fischerbund.
- **FR-003**: Jede Partei MUSS einen begründeten Wunsch haben, der sich mit dem Meeresspiegel ändert.
- **FR-004**: Die voraussichtliche Zustimmung MUSS aus Wunschabstand, Verhältnis und Zugeständnissen folgen und vor der Abstimmung sichtbar sein.
- **FR-005**: Spieler MÜSSEN Parteien mit Geld oder Warenlieferungen umwerben können.
- **FR-006**: Ein Vorschlag MUSS mit mindestens drei Stimmen gelten; sonst gilt der Median der Wünsche.
- **FR-007**: Es MUSS zwölf Erfindungen in drei Stufen mit Voraussetzungen geben.
- **FR-008**: Akademien MÜSSEN Wissen erzeugen; ohne gewählte Erfindung wird es in begrenzter Menge angespart.
- **FR-009**: Es MÜSSEN diese Verträge bestehen: Handelsvertrag (bessere Preise), Nichteinmischung (keine Streiche), Meeresfrieden (Meeresspiegel festgeschrieben).
- **FR-010**: Verträge MÜSSEN ein Mindestverhältnis voraussetzen; eine ertappte Sabotage kündigt die Verträge mit dem Betroffenen.
- **FR-011**: Der Meeresfrieden MUSS die Erfindung Meereskunde, einen Meeresspiegel von höchstens −50 m und vier von fünf Stimmen voraussetzen.
- **FR-012**: Eine Senkung MUSS Folgen haben: neues Land, aber auch trockene Häfen und Unmut des Fischerbunds.

### Key Entities

- **Partei**: Name, Wunsch, Begründung, Verhältnis, Zugeständnisse.
- **Konferenz**: Jahr, Vorschlag, Stimmen, Ergebnis.
- **Erfindung**: Name, Stufe, Kosten, Voraussetzungen, Wirkung.
- **Vertrag**: Art, Partner, Beginn.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Die Stimmenvorschau stimmt in jedem Fall mit dem Abstimmungsergebnis überein.
- **SC-002**: Eine Konferenz ist in unter 60 Sekunden abschließbar.
- **SC-003**: Der Meeresfrieden ist in jeder Welt erreichbar.

## Assumptions

- Der Dammbau ist eine erfundene Geschichte; die Idee eines abgesenkten Meeres ist eine historische Utopie der 1920er Jahre.
