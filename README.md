# Darts-WM 2026/27 · Live-App

Fan-App zur PDC-Weltmeisterschaft im Alexandra Palace (11. Dezember 2026 bis 3. Januar 2027).
Läuft komplett im Browser, wird über GitHub Pages ausgeliefert und lässt sich aufs Handy installieren
(im Browser „Zum Home-Bildschirm hinzufügen“).

## Was drin ist

- **Heute**: Live-Spiele mit Satz- und Legstand, Countdown zur nächsten Session, alle Spiele des Tages,
  die deutschen Spieler auf einen Blick, deine Favoriten, Titelchancen und die letzten Ergebnisse.
- **Spielplan**: alle 127 Spiele nach Tagen und Sessions in deutscher Zeit, Filter für deutsche Spieler und Favoriten.
- **Turnierbaum**: alle 128 Spieler bis zum Finale, nach Vierteln, mit hervorgehobenem Weg eines Spielers.
- **Spieler**: Fotos, Steckbrief (Alter, Herkunft, Spitzname, Walk-on-Song, Darts), WM-Weg, Form,
  Einordnung und Biografie.
- **Spiel-Details**: Live-Stand, Sätze, Averages, Prognose-Modell, wahrscheinlichste Ergebnisse,
  Buchmacher-Quoten, Fan-Abstimmung, Live-Statistik und dein eigener Tipp.
- **Stats**: deine Tipp-Bilanz, höchste Averages, Titelchancen, Überraschungen, höchstes Finish, Nationen.

## Woher die Daten kommen

| Was | Quelle | Wie oft |
| --- | --- | --- |
| Spielplan, Ergebnisse, Averages, Turnierbaum | Wikipedia-Artikel „2027 PDC World Darts Championship“ | während einer Session jede Minute, sonst alle 10 Minuten |
| Live-Stand mit Legs, Statistik, Quoten, Fan-Tipps | SofaScore (inoffizielle Schnittstelle) | während einer Session alle 20 Sekunden |
| Fotos, Steckbrief, Biografie | Wikipedia und Wikimedia Commons | einmal, dann zwischengespeichert |
| Prognosen und Titelchancen | eigenes Modell in `js/model.js` | bei jedem Datenupdate |

SofaScore ist keine offizielle Schnittstelle und kann jederzeit ausfallen oder blockieren.
Dann zeigt die App weiter alles aus Wikipedia an, nur ohne Legstand, Quoten und Fan-Tipps.

Fällt auch Wikipedia aus, nutzt die App die Kopie in `data/snapshot.wiki`.
Die GitHub Action in `.github/workflows/snapshot.yml` frischt sie alle zwei Stunden auf.

## Das Prognose-Modell

Jeder Spieler bekommt eine Stärke in Form eines erwarteten 3-Dart-Averages.
Der Startwert kommt aus der Weltrangliste, beziehungsweise aus dem Qualifikationsweg.
Mit jedem WM-Spiel fließt der echte Average ein.
Aus dem Unterschied rechnet das Modell die Chance auf jedes Leg, jeden Satz und das ganze Spiel,
für die Titelchancen spielt es den restlichen Turnierbaum 4.000-mal durch.
Das ist Spielerei, keine Wettempfehlung.

## Lokal starten

```bash
python3 -m http.server 8000
```

Dann http://localhost:8000 öffnen. Es braucht keinen Build-Schritt.

## Aufbau

```
index.html            Hülle, Navigation
css/app.css           Design und Animationen
js/app.js             Start, Router, automatisches Aktualisieren
js/parse.js           liest den Wikipedia-Quelltext
js/data.js            baut daraus Spiele, Sessions und Turnierbaum
js/live.js            SofaScore: Live-Stand, Quoten, Fan-Tipps, Statistik
js/players.js         Fotos, Steckbrief, Biografie
js/model.js           Prognose-Modell und Titelchancen
js/insights.js        Hintergründe zu den Spielern
js/views/*.js         die einzelnen Seiten
sw.js                 Offline-Unterstützung
```

Fan-Projekt, nicht offiziell mit der PDC verbunden.
Texte und Daten von Wikipedia stehen unter CC BY-SA, die Fotos unter den Lizenzen auf Wikimedia Commons.
