# Tages-App: Format des App-Codes in der Morgen- und Abend-Mail (v1)

Beschreibt die Zeile, die die Morgen- und Abend-Mail (Claude-Routinen) für die Tages-App mitschicken. Die App liest sie in `app.js` → `leseAppCode()`. Die Beispielwerte sind ausgedacht.

## Wo
Ganz am Ende der **Morgen-Mail (06:35)** und der **Abend-Mail (20:00, Mo–Sa)**, nach allen anderen Abschnitten:

```
📲 APP-CODE
TAGESAPP1.eyJ2IjoxLCJhcnQiOiJtb3JnZW4i...
```

- Genau **eine Zeile**, ohne Leerzeichen und Zeilenumbrüche (damit Lars sie auf dem iPhone mit einem langen Tipp komplett markieren kann).
- Aufbau: `TAGESAPP1.` + **Base64url** (ohne `=`-Auffüllung) des **UTF-8-JSON** unten.
- **Mit Code erzeugen, nicht von Hand**, z. B.:
  `python3 -c "import base64,json,sys; print('TAGESAPP1.'+base64.urlsafe_b64encode(json.dumps(json.load(sys.stdin),ensure_ascii=False,separators=(',',':')).encode()).decode().rstrip('='))" < daten.json`

## JSON-Inhalt

```json
{
  "v": 1,
  "art": "morgen",
  "erstellt": "2026-10-16T06:35",
  "fuer": "2026-10-16",
  "termine": [
    { "start": "09:00", "ende": "10:00", "titel": "Zahnarzt", "ueberschneidung": false },
    { "start": null, "ende": null, "titel": "Ganztägig: Urlaub", "ueberschneidung": false }
  ],
  "geburtstage": [ { "name": "Anna", "datum": "2026-10-18" } ],
  "wetter": { "ort": "Stuttgart", "min": 8, "max": 15, "regen": 30 },
  "antwortMails": [ { "von": "Max Muster", "betreff": "Treffen Samstag?" } ],
  "strava": [
    { "datum": "2026-10-13", "typ": "laufen", "km": 8.2, "minuten": 45 },
    { "datum": "2026-10-14", "typ": "kraft", "km": 0, "minuten": 40 }
  ],
  "wecker": null
}
```

| Feld | Bedeutung |
|---|---|
| `art` | `"morgen"` oder `"abend"` |
| `erstellt` | Zeitpunkt der Mail, lokale Zeit `JJJJ-MM-TTTHH:MM` |
| `fuer` | Tag, auf den sich Termine und Wetter beziehen: **morgens = heute, abends = morgen** |
| `termine` | Termine an `fuer`, sortiert; ganztägig: `start`/`ende` = `null`; `ueberschneidung: true`, wenn er sich mit einem anderen überschneidet |
| `geburtstage` | morgens: nächste 7 Tage; abends: nur morgen. `datum` als `JJJJ-MM-TT` |
| `wetter` | für `fuer`; `regen` = Regenwahrscheinlichkeit in % |
| `antwortMails` | Mails, die eine Antwort brauchen (wie in der Mail), max. 5 |
| `strava` | **alle** Strava-Einheiten der laufenden Woche ab Montag bis jetzt; `typ`: `"laufen"`, `"kraft"`, `"schwimmen"` oder `"sonstiges"` |
| `wecker` | nur abends: Weckzeit für morgen als `"HH:MM"` (Regel wie in der Mail), morgens `null` |

| `koerper` | optional, Körperdaten von der Garmin-Uhr, fertig ausgewertet von `bericht.py` im privaten Repo garmin-sync. `null`, wenn die Uhr noch nicht synchronisiert hat. Siehe unten. |

### Automatisch geholt (seit v14)

Dasselbe JSON liegt im privaten Repo garmin-sync als `data/app.json`, mit `"art": "auto"` und nur den Feldern `v`, `art`, `erstellt`, `koerper`, `strava`. Die App holt es selbst (Einstellungen → Daten → Automatisch laden) und speichert es unter `mail-daten.auto`. Fehlt `koerper` (Uhr noch nicht synchronisiert), behält die App den letzten Wert.

Seit v15 legen die Mail-Routinen den kompletten Code (als JSON, nicht Base64) zusätzlich als `data/mail-morgen.json` bzw. `data/mail-abend.json` ab. Die App holt beide mit und übernimmt sie wie einen eingefügten Code, aber nur, wenn `erstellt` neuer ist als der gespeicherte Stand.

### Zusätzliche Felder (seit v16)

- Termine: `"knapp": true`, wenn bis zum nächsten Termin weniger als 15 Minuten bleiben.
- Morgen-Code: `"wichtig": ["…"]`, bis zu 3 wichtigste Punkte des Tages.
- Abend-Code: `"vorbereiten": ["…"]`, bis zu 3 Punkte für heute Abend; `antwortMails` zeigt die App auch abends.
- `data/app.json`: `"verlauf"` = Tageswerte der letzten 60 Tage (`datum`, `schlaf_h`, `hrv_nacht_ms`, `ruhepuls`, `body_battery_max`, `readiness`, `stress_avg`, `schritte`, `vo2max`, `atmung_schlaf`, `spo2_schlaf` u. a., fehlende Werte fehlen), `"strava"` dort ab Montag der Vorwoche.

### Feld `koerper` (seit v13)

```json
{
  "datum": "2026-12-08", "ampel": "gelb", "fazit": "Mittel erholt: …", "hinweise": ["…"],
  "schlaf": { "h": 6.4, "score": 72, "tief_min": 55, "rem_min": 80, "wach_min": 12, "start": "00:40", "ende": "07:05", "schnitt7": 7.2 },
  "hrv": { "nacht": 48, "woche": 52, "status": "BALANCED", "schnitt7": 50 },
  "ruhepuls": { "wert": 54, "schnitt7": 51.3 },
  "body_battery": { "max": 70, "min": 18 },
  "readiness": { "score": 55, "stufe": "MODERATE" },
  "stress": { "avg": 31, "schnitt7": 27 },
  "atmung": { "schlaf": 14.2, "schnitt7": 14 },
  "spo2": { "schlaf": 95, "tag_avg": 96, "tag_min": 89, "schnitt7": 95 },
  "bewegung": { "schritte_gestern": 9312, "intensitaet_woche": 64, "ziel": 150 },
  "fitness": { "vo2max": 49.5, "vo2max_trend": 0.8, "fitnessalter": 20, "trainingsstatus_text": "produktiv (Fitness steigt)",
               "belastung_akut": 420, "belastung_chronisch": 380, "belastung_verhaeltnis": 1.1 }
}
```

`ampel`: `"gruen"`, `"gelb"`, `"rot"` oder `null`. Jeder Einzelwert darf `null` sein (die App lässt ihn dann weg). Die App rechnet nichts selbst aus, sie zeigt nur an.

Leere Listen als `[]`, fehlende Werte als `null`. Keine weiteren Felder nötig; zusätzliche Felder ignoriert die App.
