# Neue Ufer

Ein Aufbauspiel für den Browser. Ein Riesendamm senkt das Meer, neues Land taucht auf, und du machst daraus eine Stadt: Häuser und Warenketten, Handel mit Frachtern und Zeppelinen, Auktionen um frisches Land, gelenkte Ölbohrungen und jedes Jahr die Dammkonferenz. Ziel ist das Präsidentenamt samt Meeresfrieden.

## Spielen

Voraussetzung: Node.js (geprüft mit Version 24) und ein aktueller Browser mit 3D-Grafik.

```
npm install
npm run dev
```

Danach die angezeigte Adresse im Browser öffnen. Eine Anleitung steht im Spiel unter „So spielst du“. `npm run build` erzeugt den fertigen Ordner `dist/` für jeden einfachen Webserver.

## Prüfen

```
npm test
npm run e2e
```

`npm test` prüft die Spielregeln. `npm run e2e` spielt das Spiel im installierten Microsoft Edge durch (anderer Browser: `E2E_CHANNEL=chrome`).

## Aufbau

| Ordner | Inhalt |
|---|---|
| `specs/` | Alle Anforderungen, Pläne und Aufgaben (Spec Kit) |
| `.specify/memory/constitution.md` | Grundsätze des Projekts |
| `src/sim/` | Spielregeln, ohne Darstellung |
| `src/render/` | 3D-Welt |
| `src/ui/`, `src/audio/` | Bedienung, Minispiele, Klänge |
| `src/config/identity.ts` | Name und Untertitel des Spiels |

## Rechte

Modelle und Klänge erzeugt das Programm selbst. Die Oberflächen nutzen freie CC0-Fotos von Poly Haven (`node scripts/texturen.mjs` bereitet sie auf). Verwendete Fotos, Software und Schriften stehen in [THIRD_PARTY.md](THIRD_PARTY.md). „Neue Ufer“ ist ein Arbeitstitel; vor einer Veröffentlichung sollte jemand prüfen, ob der Name als Marke frei ist.
