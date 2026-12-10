# HyPr

Web-App fürs iPhone (PWA) für Hyrox- und Lauftrainings: Plan wählen, mit einer Stoppuhr durchs Training tippen, Fortschritt in der Analyse sehen. Läuft offline. Alle Trainingsdaten bleiben auf dem iPhone.

## Funktionen

- **Home:** deine Trainingspläne. Tippen öffnet das Training. Über **⋯** kannst du einen Plan bearbeiten, duplizieren, als Datei exportieren oder löschen. Mit **+** legst du einen neuen Plan an, mit **↓** importierst du einen Plan als JSON-Datei.
- **Training:** Liste aller Abschnitte. Der aktuelle Abschnitt ist hervorgehoben, darunter steht „Als Nächstes“. Unten siehst du Gesamtzeit und Abschnittszeit.
  - **Training starten**, danach nach jedem Abschnitt **Fertig → nächster Abschnitt**
  - **Rückgängig** nimmt den letzten Tipp zurück, **Abbrechen** beendet ohne Speichern
  - Die Zeit läuft auch weiter, wenn das iPhone gesperrt ist oder die App geschlossen wird
- **Abschluss:** Zusammenfassung, optional Ø-Puls, Max-Puls und RPE (Anstrengung 1–10) von der Uhr eintragen, dann **In Analyse speichern**.
- **Analyse:** Gesamtzeit pro Plan, Splits pro Station (letztes Training gegenüber dem davor und gegenüber der Bestzeit), Laufpace, Wochenübersicht, Puls und RPE, Verlauf. Dazu Backup-Export und -Import.

Mitgelieferte Pläne:

- Hyrox Freitag – Run & Erg
- 5 km Lauf (5 × 1 km)
- Halber Hyrox (Doubles)
- Hyrox (Open Men)

Als Startpunkt steht die Simulation vom 4. Dezember 2026 schon in der Analyse (50:03, Ø-Puls 145, max 178).

## Projektstruktur

```
HyPr/
├── index.html             Grundgerüst, Tab-Leiste
├── css/app.css            Design (dunkel)
├── js/plans.js            Standardpläne + Startdaten
├── js/charts.js           Diagramme (SVG, ohne Bibliothek)
├── js/app.js              App-Logik
├── manifest.webmanifest   App-Name, Icon, Vollbild
├── sw.js                  Service Worker (offline)
├── icons/                 App-Icons
├── plans/                 Die Standardpläne als JSON (Vorlage für Import)
└── .nojekyll              Für GitHub Pages
```

## Lohnt sich ein GitHub-Repo?

Ja, aus drei Gründen:

1. **Hosting:** GitHub Pages stellt die App gratis unter einer https-Adresse bereit. Das iPhone braucht https, damit die App offline läuft.
2. **Versionen:** Jede Änderung ist gespeichert und lässt sich zurückdrehen.
3. **Alles an einem Ort:** Code, Pläne (`plans/`) und Ideen (Issues) liegen zusammen.

Deine Trainingsdaten landen **nicht** im Repo. Sie bleiben auf dem iPhone. Ein öffentliches Repo zeigt also nur den Code.

## Was du brauchst

| Was | Wofür | Kosten |
| --- | --- | --- |
| GitHub-Account | Repo + Hosting (GitHub Pages) | gratis |
| GitHub Desktop (empfohlen) oder Git im Terminal | Dateien hochladen | gratis |
| iPhone mit Safari | App installieren | – |
| Optional: Visual Studio Code | Code bearbeiten | gratis |

Du brauchst **keinen** Apple-Developer-Account, kein Xcode und keinen App Store.

## Anleitung: vom Mac aufs iPhone

### 1. Repo auf GitHub anlegen

1. Auf [github.com](https://github.com) oben rechts **+ → New repository**.
2. Name: `HyPr`, Sichtbarkeit: **Public**. Kein README, kein .gitignore und keine Lizenz anhaken, die Dateien hast du schon.
3. **Create repository**.

### 2. Dateien hochladen

Wähle **eine** der beiden Varianten.

**Variante A – GitHub Desktop (ohne Terminal, empfohlen)**

1. [desktop.github.com](https://desktop.github.com) installieren und mit GitHub anmelden.
2. **File → Add Local Repository…** und den Ordner `Documents/HyPr` wählen.
3. Falls GitHub Desktop fragt, ob es ein Repository anlegen soll: **create a repository** wählen, dann **Create Repository**.
4. Links unten bei Summary `HyPr Prototyp` eintragen, dann **Commit to main**.
5. Oben **Publish repository**. Den Haken bei „Keep this code private“ **entfernen** (GitHub Pages braucht bei Gratis-Accounts ein öffentliches Repo). Falls du Schritt 1 schon gemacht hast, wähle stattdessen **Repository → Repository Settings → Remote** und trage `https://github.com/DEIN-NAME/HyPr.git` ein, dann **Push origin**.

**Variante B – Terminal**

```bash
cd ~/Documents/HyPr
git init -b main                      # nur falls noch kein .git-Ordner existiert
git add .
git commit -m "HyPr Prototyp"
git remote add origin https://github.com/DEIN-NAME/HyPr.git
git push -u origin main
```

Beim ersten Mal fragt macOS eventuell, ob die Entwicklerwerkzeuge installiert werden sollen. Das mit **Installieren** bestätigen.

Für die Anmeldung beim Push will GitHub ein Token statt deines Passworts: GitHub → Settings → Developer settings → Personal access tokens. Mit GitHub Desktop entfällt das.

### 3. GitHub Pages einschalten

1. Im Repo auf GitHub: **Settings → Pages**.
2. Bei „Build and deployment“: Source **Deploy from a branch**, Branch **main**, Ordner **/ (root)**, dann **Save**.
3. Nach 1–2 Minuten steht oben die Adresse: `https://DEIN-NAME.github.io/HyPr/`

### 4. Auf dem iPhone 15 installieren

1. Die Adresse in **Safari** öffnen (nicht Chrome).
2. Unten auf **Teilen** (Quadrat mit Pfeil) tippen, dann **Zum Home-Bildschirm**.
3. „Als Web-App öffnen“ eingeschaltet lassen, Name `HyPr`, dann **Hinzufügen**.
4. HyPr ab jetzt immer **über das Icon auf dem Home-Bildschirm** öffnen. Nur dort läuft die App im Vollbild und offline.

> Wichtig: Safari und die Home-Bildschirm-App haben **getrennte Daten**. Trainiere immer in der installierten App.

## Lokal testen (vor dem Hochladen)

```bash
cd ~/Documents/HyPr
python3 -m http.server 8000
```

Dann am Mac `http://localhost:8000` öffnen. In Safari mit **Entwickler → Responsive Design Mode** (⌥⌘R) und „iPhone 15“ siehst du die Handy-Ansicht.

## Änderungen veröffentlichen

1. Dateien ändern.
2. In `sw.js` die Versionsnummer erhöhen (`hypr-v1` → `hypr-v2`). Sonst zeigt das iPhone womöglich die alte Version aus dem Cache.
3. Committen und pushen (GitHub Desktop: Commit, dann **Push origin**).
4. Auf dem iPhone die App ganz schliessen (nach oben wischen) und neu öffnen, notfalls zweimal.

## Daten und Backup

- Die Daten liegen im Speicher der Web-App auf dem iPhone. Wenn du die App vom Home-Bildschirm löschst, sind sie weg.
- **Analyse → Backup exportieren** öffnet das Teilen-Menü. Wähle **In Dateien sichern**, z.B. in iCloud Drive. Mach das etwa einmal im Monat.
- **Backup importieren** ersetzt die aktuellen Daten durch die aus der Datei.

## Eigene Pläne als Datei (JSON)

Neue Pläne kannst du direkt in der App anlegen (**+**) oder als JSON-Datei importieren (**↓**). Beispiele liegen in `plans/`. Aufbau:

```json
{
  "app": "HyPr",
  "type": "plan",
  "plan": {
    "name": "Mein Plan",
    "doubles": false,
    "description": "Kurze Beschreibung",
    "steps": [
      { "kind": "run",     "name": "Lauf 1",     "amount": "1 km",    "distM": 1000 },
      { "kind": "erg",     "name": "SkiErg",     "amount": "1000 m" },
      { "kind": "station", "name": "Wall Balls", "amount": "100 Wdh.", "weight": "6 kg", "note": "Sets à 20" },
      { "kind": "rest",    "name": "Pause",      "amount": "90 s" },
      { "kind": "other",   "name": "Cool-down",  "amount": "5 min" }
    ]
  }
}
```

- `kind` ist eines von `run`, `station`, `erg`, `rest` oder `other`.
- `distM` (Meter) gibt es nur bei `run`. Daraus berechnet die Analyse die Laufpace.

Tipp: Lass dir von Claude einen Plan in genau diesem Format schreiben, speichere ihn in iCloud Drive und importiere ihn in HyPr.

## Grenzen des Prototyps

- Die Huawei Watch kann eine Web-App nicht direkt auslesen. Den Puls trägst du nach dem Training von Hand ein.
- Vibration geht in iPhone-Web-Apps nicht. Den Piepton hörst du nur, wenn der Stummschalter aus ist.
- Keine Synchronisation zwischen Geräten.

## Ideen für später

- Sync oder Export in den Hyrox-Sub-60-Tracker
- Geplante Pausen als Countdown
- Native iOS-App (SwiftUI) mit Apple-Health-Anbindung. Die Huawei-Health-App kann Daten an Apple Health weitergeben.
