# Tages-App – Lernprojekt von Lars

## Ziel (Stufe 1)
Eine persönliche Tages-App als **Progressive Web App (PWA)**:
- reines HTML, CSS und JavaScript – **kein Framework, kein Build-Schritt, keine npm-Pakete**
- lässt sich auf dem Handy auf den Homescreen legen und funktioniert **komplett offline**
- speichert alle Daten **nur lokal auf dem Gerät** (IndexedDB oder localStorage)
- **kein Server, keine Anmeldung, keine Verbindung nach außen**

### Funktionen (Stand 16.10.2026)
1. **Habits** (früher „Checkliste“) – 15 tägliche Gewohnheiten aus Lars' Gewohnheitstracker, je Tag mit drei Zuständen: ✓ erledigt (`x`), ½ teilweise (`/`), leer. Habits lassen sich hinzufügen, umbenennen, entfernen und mit ▲ ▼ verschieben (Fortschritt hängt an der id, bleibt also erhalten). Unten im Reiter gibt es einen aufklappbaren **Verlauf**: Tabelle der letzten 14 Tage (✓ / ½ / leer, seitlich wischbar, Namen bleiben links) plus Stimmungskurve und Happy-Zahlen. Dazu ein tägliches **Happy-Rating** (1–10, halbe Schritte) und ein **Import** für den alten Verlauf aus der Notizen-App (Tabelle einfügen, wird nur lokal gelesen).
2. **Dankbarkeitstagebuch** – jeden Abend „Wofür ich dankbar bin“ und „Was ich heute für mich getan habe“. Pro Liste startet 1 Feld, ein „+“ darunter fügt weitere hinzu (beliebig viele). Startseite: grün, sobald bei „geleistet“ mindestens 2 Einträge stehen (`TAGEBUCH_MIN_GELEISTET`), Dankbarkeit ist Zusatz. Ältere Tage lassen sich ansehen.
3. **Affirmationen** (seit v16 kein eigener Reiter mehr, sondern aufklappbarer Kasten oben im Tagebuch; offen, bis heute gelesen) – Lars' Sätze zum morgendlichen Durchlesen; „Heute gelesen ✓“ hakt das Habit „Affirmationen“ ab. Der Text liegt **nur auf dem Gerät** (nicht im Code), Format: ein Satz pro Zeile, `#` = Überschrift, `!` = hervorgehoben.
4. **Tagesansicht** als Startseite (Überschrift „Hi Lars, deine Tages-App :)“) – zeigt, was heute noch offen ist. Der Habits-Kasten wird grün, sobald die **Mindestanforderungen** (Frühstück, Mittagessen, Abendessen, Reflektieren, Medikamente, Affirmationen; Liste `MINDEST_HABITS`) mit ✓ abgehakt sind; alle anderen Habits sind eher Wochenübersicht und zählen nur in der Gesamtzahl. Dazu (aus den Mail-Routinen übernommen):
   - **Morgenroutine-Challenge** 16.–29.10.2026 („Tag X/14“: Aufstehen 8:00, Affirmationen, Frühstück, 1 h Lernen)
   - **Sport diese Woche**: Laufen 2×, Kraft 1×, Mobility (= Habit „Dehnen/Haltung“) 2×, gezählt aus den Habits ab Montag, nur volle ✓
   - **Schlafenszeit** ab 17 Uhr: Licht aus = Wecker − 8 h (Wecker einstellbar, Schlüssel `wecker`)
   - **Wochenrückblick** (aufklappbar, sonntags offen): Sportziele erfüllt/verfehlt, Ø Happy vs. Vorwoche, Habits pro Woche, Reflexionsfeld (`wochen-reflexion`)
5. Habits und Tagebuch haben eine **Datumsleiste** (‹ Heute ›) zum Nachtragen früherer Tage.

6. **Gym** (Stand 27.10.2026, Logik aus der Gym-App übernommen) – Einheiten A/B/C je nach **Split** (Ganzkörper / 2er / 3er, Standard 2er), sie kommen **der Reihe nach** dran (`gymVorschlag`: die nach dem letzten Training) und lassen sich oben von Hand umstellen. Einstellungen über das **Zahnrad auf „Heute“** (Schlüssel `einstellungen`): Split, Trainings pro Woche (Ziel, Standard 3), Sätze pro Übung (1–6, Standard 2), Pause in Sekunden (0 = aus, Standard 90). **Pausen-Timer** nach jedem ✓: Leiste über der Navigation, rechnet mit der End-Uhrzeit, vibriert am Ende. **Verlauf** früherer Trainings (aufklappbar, „Diesen Tag öffnen“). Infozeile „N Sätze à 6–10 Wdh. · ca. X Sek. Satzpause · Vorher: 5–10 min laufen“. Pro Satz kg und Wdh.: Felder sind mit dem letzten Training vorausgefüllt (blass) und zählen erst, wenn der Satz mit ✓ bestätigt oder ein Wert geändert wird; daneben „Zuletzt: …“ (↑ bei Verbesserung). Hinweise: alle Sätze 10 Wdh. → Gewicht erhöhen, Satz 1 unter 6 Wdh. → Gewicht reduzieren. Am Ende jeder Einheit steht **Dehnen** als abhakbare Übung (Gewichtsart „nur abhaken“, speichert unter `haken`; hakt auch das Habit „Dehnen/Haltung“ ab, falls dort noch nichts steht). **Plan in der App änderbar** (Plan bearbeiten: Name der Einheit, ▲ ▼ verschieben, Stift ändern, Kreuz löschen, + hinzufügen; je Übung Name, Startgewicht und Gewichtsart kg / je Hand / Scheiben gesamt / nur Wdh. / nur abhaken). Gelöschte Übungen verschwinden aus Plan und Fortschritt, ihre Einträge bleiben gespeichert. **Fortschritt:** Plan-Ring pro Woche (Mo–So, x von Wochenziel), „Insgesamt: N Einheiten“, Erinnerung zum Überprüfen des Plans ab Freitag der Woche 4 (`GYM_BLOCK_WOCHEN`, `gym-review-ok`), Gesamtkurve (Ø aller Übungen in % seit dem ersten Training, Kraftwert nach Epley `kg × (1 + wdh/30)`) und eine kleine Linie pro Übung. Eingetragenes Training hakt das Habit „Krafttraining“ ab; die Startseite zeigt „Heute: Gym A“, sobald trainiert wurde oder das Wochenziel noch offen ist. **Datenschutz:** Der Code ist öffentlich, darum stehen im Code nur die Übungsnamen (`GYM_STANDARD_PLAN`, ohne Gewichte). Plan mit Startgewichten und Trainings liegen nur auf dem Handy (`gym-plan`, `gym`) und kommen per Import-Code `GYMPLAN1.…` in die App (Plan bearbeiten → „Plan und Training importieren“, kennt nur A und B). Den Import-Code nie ins Repo legen.
7. **App-Code aus der Mail** („📲 Aus Mail einfügen“ auf der Startseite): Morgen-Mail (06:35) und Abend-Mail (20:00 Mo–Sa) enthalten eine Zeile `TAGESAPP1.…` (Base64url-JSON, Format in `APP-CODE.md`). Die App zeigt daraus Termine, Wetter, Geburtstage, Antwort-Mails („Heute laut Mail“ / „Morgen laut Mail“), übernimmt die Weckzeit und hakt Strava-Einheiten als Habits ab (Laufen, Krafttraining, Schwimmen – nie Eigenes überschreiben). Gespeichert unter `mail-daten`, nur lokal.

8. **Body** (eigener Reiter seit v16, Symbol: Strichmännchen mit abgespreizten Armen und Beinen (Wunsch von Lars 08.12.)) – Körperdaten von der Garmin-Uhr im Stil der Health-App: Karte mit Ampel, Fazit, Hinweisen; Zeitraum 7/30/60 Tage; Kacheln je Kennzahl (`BODY_KENNZAHLEN`: Wert, Ø, kleine Linie); Antippen zeigt das große Diagramm (SVG, Balken oder Linie, gestrichelt = Durchschnitt, Finger darüber zeigt den Tageswert); Schlafphasen, Fitness, Bewegung, Sport der Woche. Farben je Kennzahl als CSS-Variablen `--body-…` (geprüfte Datenfarben, je Modus eigene Stufe). Fehlt der Schlaf der letzten Nacht (Uhr noch nicht synchronisiert), kommt `koerper` ohne Ampel mit `schlaf_fehlt: true` und einem Hinweis statt Einschätzung. Daten: `koerper` und `verlauf` (60 Tage) aus `data/app.json` im privaten Repo garmin-sync; die App rechnet nur Durchschnitte. Auf „Heute“ ein schmaler Kasten „Body“ (Ampel + Satz, Tipp öffnet den Reiter, `KAESTEN`-id `koerper`). Wochenrückblick zeigt zusätzlich km gegenüber Vorwoche, längste Einheit und Ø Schlaf/HRV/Ruhepuls gegenüber Vorwoche.

Gmail, Kalender, Wetter und Strava liest nur die Mail-Routine. Früher kam alles per Kopieren des Codes in die App (Variante A, 16.10.2026); seit v15 lädt die App alles automatisch (siehe unten), der Knopf „Aus Mail einfügen“ erscheint nur noch ohne Schlüssel oder bei einem Fehler.

**Automatisch laden (Variante B, freigegeben von Lars am 07.12.2026, v14):** Der Workflow im privaten Repo garmin-sync schreibt mehrmals täglich `data/app.json` (gleiches Format wie der Mail-Code, `art: "auto"`, nur `koerper` und `strava`). Seit v15 legen die Mail-Routinen ihren App-Code zusätzlich als `data/mail-morgen.json` und `data/mail-abend.json` ab (Termine, Wetter, Geburtstage, Antwort-Mails, Weckzeit); die App übernimmt sie nur, wenn sie neuer sind als der gespeicherte Stand. Die App holt alle drei Dateien beim Öffnen über die GitHub-API (`AUTO_ORDNER`, `AUTO_DATEIEN`, höchstens einmal pro Minute; im Body-Reiter Knopf „Jetzt aktualisieren“) mit einem **fine-grained** GitHub-Schlüssel, den Lars in den Einstellungen einfügt (nur `github_pat_…`, nur Repo garmin-sync, nur „Contents: Read“). Der Schlüssel liegt nur im localStorage (`github-schluessel`) und steht absichtlich **nicht** in `BACKUP_SCHLUESSEL`. Der Service Worker legt nur Dateien der eigenen Adresse ins Lager, nie GitHub-Antworten. Ohne Schlüssel holt die App nichts aus dem Netz.

Die ToDos wurden am 16.10.2026 auf Lars' Wunsch entfernt (alte ToDo-Daten bleiben im Speicher unter `todos`, werden aber nicht mehr angezeigt).

**Design (seit 27.10.2026):** folgt dem Modus des Handys – dunkel (fast schwarz, beiger Akzent `#d8c8a2`) oder hell (weiß, schwarzer Akzent), Farben als Variablen in `:root` und `@media (prefers-color-scheme: light)`. Linien-Symbole statt Emojis in der App; nur die Kästen auf „Heute“ haben wieder Emojis (✅ ⏳ 😴 📬 🌙, Wunsch von Lars). Icon wie „Mein Tag“. **Einstellungen** (Zahnrad auf „Heute“): Bereiche der unteren Leiste ein/aus (`REITER`), Kästen der Startseite ein/aus (`KAESTEN`, gesperrt wenn ihr Bereich aus ist), Untermenü „Gym“ (Split, Ziel, Sätze, Pause); Schlüssel `einstellungen`. Ganz unten **App**: Versionsanzeige (`APP_VERSION`, muss mit `LAGER` in `service-worker.js` übereinstimmen – bei jeder Änderung beide erhöhen) und Knopf „App aktualisieren“ (holt Dateien frisch, entfernt Service Worker und Lager, lädt neu; Einträge im localStorage bleiben unberührt). Übernommen aus „Mein Tag“ (`familie/`) und der Gym-App (`gym-app/`); beide bleiben eigene Apps, die Tages-App behält alle eigenen Funktionen (Mail-Code, Morgenroutine, Sportziele, Schlafenszeit, Wochenrückblick, Import).

**Backup** (Stand 07.12.2026, Einstellungen → „Daten sichern“): „Backup speichern“ legt alle Einträge als JSON-Datei auf dem Gerät ab (Teilen-Menü bzw. Download), „Backup einspielen“ ersetzt nach Rückfrage alle Einträge. Gesichert wird nur die feste Liste `BACKUP_SCHLUESSEL` in `app.js` (Mein Tag und Gym-App teilen sich den localStorage) – neue Speicher-Schlüssel dort ergänzen.

Speicher-Schlüssel: `checkliste-punkte` (Liste der Habits, alter Name bewusst behalten), `habits-tage`, `happy`, `tagebuch`, `affirmationen-text`, `gym-plan`, `gym`, `einstellungen`, `wecker`, `mail-daten` (Unterteile `morgen`, `abend`, `auto`), `github-schluessel` (nie ins Backup), `auto-geholt-um`, `auto-fehler`.

### Fertig ist Stufe 1, wenn …
- alle vier Funktionen offline auf Lars' Handy laufen,
- die Daten einen Neustart (App schließen, Handy neu starten) überleben,
- Lars jeden Teil des Codes grob erklären kann.

**Animationen (`bewegung.js`, lädt vor `app.js`):** Löschen = 1,5 s gedrückt halten (`halteZumBestaetigen`, statt `confirm`); gleitende Markierung in der unteren Leiste (`bewegePille`); Lade-Platzhalter (`starteSkelett`/`deckeAuf`, Hülle `.lade-huelle`); „App aktualisieren“ als Fortschrittsbalken (`fortschrittsKnopf`, Entwürfe in `ENTWURF_FELDER`); Auswahlmenü statt `<select>` (`menueKnopf`). Regeln: nur transform/opacity/clip-path, unterbrechbar, bei „Bewegung reduzieren“ stark zurückgenommen. Neue Programm-Datei → in die Liste im Aktualisieren-Knopf und in `service-worker.js` eintragen.

## Lernmodus (wichtigste Regel!)
Lars lernt programmieren. Claude baut die App **mit** ihm, nicht **für** ihn.
- Jeden Schritt kurz und einfach erklären (Deutsch, keine unnötigen Fachbegriffe; neue Begriffe einmal erklären).
- Kleine Teile lässt Claude Lars **selbst schreiben** (z. B. eine Funktion, ein CSS-Block, ein HTML-Abschnitt) – mit klarer Aufgabe und Hinweis, wo der Code hingehört.
- Danach Lars' Code **prüfen**: erst loben, was gut ist, dann Fehler erklären und Lars möglichst selbst korrigieren lassen. Nicht stillschweigend überschreiben.
- Kleine Schritte: lieber zehn kleine, verständliche Commits als ein großer.
- Nach jedem Schritt: im Browser zeigen, gemeinsam testen, dann committen.
- **Erklär-Stil:** Jede Antwort beginnt mit einem kurzen, lockeren Kasten „💡 Worum geht's?“ (2–4 Sätze, Alltagsvergleiche, keine Fachwörter ohne Erklärung). Antworten **kurz** halten, sonst wird es schnell zu viel. Code nur knapp erklären, Details auf Nachfrage. Lieber eine kleine Aufgabe auf einmal als viele.
- Code einfach und gut lesbar halten, lieber etwas länger als „clever“. Kommentare auf Deutsch, wo sie beim Verstehen helfen.

## Technische Regeln
- Dateien klein und übersichtlich halten (z. B. `index.html`, `style.css`, `app.js`, später `manifest.json`, `service-worker.js`).
- Keine externen Bibliotheken, keine CDNs, keine Schriftarten aus dem Netz – alles muss offline laufen.
- Datenschutz: Tagebuchdaten sind privat und **verlassen niemals das Gerät**. Kein Tracking, keine Analytics, keine `fetch`-Aufrufe an fremde Server. Einzige Ausnahme: der Abruf von `data/app.json` aus dem privaten Repo garmin-sync (Variante B, siehe oben), nur mit Lars' eigenem Schlüssel.
- Der Code ist **öffentlich** auf GitHub (https://github.com/vctwkb2zb8-debug/tages-app, live unter https://vctwkb2zb8-debug.github.io/tages-app/). Darum **niemals** persönliche Inhalte in den Code oder ins Repo: keine Affirmationen-Texte, kein Habit-Verlauf, keine Ratings, keine Testdaten aus Lars' echten Daten. Die Habit-Namen als Vorlage hat Lars ausdrücklich freigegeben.
- Beim Testen im Browser-Pane immer zuerst prüfen, dass der Tab auf `http://localhost:8000` steht – nie Testdaten auf der Live-Adresse anlegen.
- Commits als `343493141+vctwkb2zb8-debug@users.noreply.github.com` (private Mailadresse nicht veröffentlichen).
- Datum immer als lokales Datum im Format `JJJJ-MM-TT` als Schlüssel für Tagesdaten.
- Lokal testen über einen einfachen lokalen Webserver (Service Worker brauchen `http://localhost` oder HTTPS, nicht `file://`).
- Commit-Nachrichten auf Deutsch, kurz und klar.

## Abgrenzung
Die **Morgenübersicht** (Mails, Termine, Geburtstage aus Gmail und Google Kalender) gehört **nicht** in diese App. Sie läuft als tägliche Cloud-Routine von Claude, die Lars eine Mail schickt (Google-Anmeldung und eigener Server wären für den Einstieg zu aufwendig).

## Ausblick (noch NICHT bauen)
- **Stufe 2 – Verlauf & Statistik:** z. B. Sport-Serie, Wochenrückblick, Export/Backup der Daten (als Datei auf dem Gerät).
- **Stufe 3 – Verbindung zur Morgen-Mail (optional):** z. B. offene ToDos in die tägliche Morgen-Mail übernehmen. Erst genau überlegen, wie das ohne Server und ohne Weitergabe privater Daten geht.
