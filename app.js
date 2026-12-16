// ===== Speicher =====
// localStorage merkt sich Text im Browser – auch nach dem Schließen.
// JSON verwandelt Listen/Objekte in Text (und zurück).

// Holt etwas aus dem Speicher. Gibt "standard" zurück, wenn noch nichts da ist.
function laden(schluessel, standard) {
  const text = localStorage.getItem(schluessel);
  if (text === null) {
    return standard;
  }
  return JSON.parse(text);
}

// Legt etwas unter einem Namen (schluessel) im Speicher ab.
function speichern(schluessel, wert) {
  localStorage.setItem(schluessel, JSON.stringify(wert));
}


// ===== Datum =====

// Macht aus einem Datum den Text "JJJJ-MM-TT", z. B. "2026-10-16"
function datumAlsText(datum) {
  const jahr = datum.getFullYear();
  const monat = String(datum.getMonth() + 1).padStart(2, "0"); // Januar ist 0, darum +1
  const tag = String(datum.getDate()).padStart(2, "0");        // 7 wird zu "07"
  return jahr + "-" + monat + "-" + tag;
}

// Gibt das heutige Datum als Text zurück
function heute() {
  return datumAlsText(new Date());
}

// Rechnet Tage dazu oder ab: verschiebeTag("2026-10-16", -1) → "2026-10-15"
function verschiebeTag(datum, tage) {
  const tag = new Date(datum + "T00:00");
  tag.setDate(tag.getDate() + tage);
  return datumAlsText(tag);
}

// Macht aus "2026-10-16" den Text "Freitag, 16. Oktober 2026"
function langesDatum(datum) {
  const tag = new Date(datum + "T00:00"); // T00:00 = Mitternacht in deiner Zeitzone
  return tag.toLocaleDateString("de-DE", {
    weekday: "long", day: "numeric", month: "long", year: "numeric"
  });
}

// Baut aus einer Liste von Texten eine Aufzählung (leere Zeilen weglassen)
function eintragsListe(eintraege) {
  const liste = document.createElement("ul");
  for (const eintrag of eintraege) {
    if (eintrag.trim() !== "") {
      const punkt = document.createElement("li");
      punkt.textContent = eintrag;
      liste.append(punkt);
    }
  }
  return liste;
}


// Feine Linien-Symbole statt Emojis. Jedes ist ein kleiner SVG-Pfad (Zeichenanweisung)
// auf einem 24 × 24 großen Raster: M = Stift hinsetzen, l/L = Linie ziehen, z = schließen.
const SYMBOLE = {
  haken: "M5 12.5l4.5 4.5L19 7.5",
  kreuz: "M6 6l12 12M18 6L6 18",
  stift: "M4 20h4L19 9l-4-4L4 16z",
  hoch: "M6 15l6-6 6 6",
  runter: "M6 9l6 6 6-6"
};

// Baut ein Symbol als Element, z. B. symbol("haken")
function symbol(name) {
  const ns = "http://www.w3.org/2000/svg"; // SVG-Elemente brauchen diesen „Namensraum“
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("class", "symbol");
  svg.setAttribute("aria-hidden", "true");
  const pfad = document.createElementNS(ns, "path");
  pfad.setAttribute("d", SYMBOLE[name]);
  svg.append(pfad);
  return svg;
}


// ===== Gewählter Tag (Datumsleiste) =====
// Habits und Tagebuch zeigen den „gewählten Tag“ – normalerweise heute.
// Mit ‹ und › kann man zurückblättern, um verpasste Tage nachzutragen.
let gewaehlterTag = heute();

// Kurzer Name für die Leiste: "Heute", "Gestern" oder z. B. "Mi., 14. Okt."
function tagesName(datum) {
  if (datum === heute()) return "Heute";
  if (datum === verschiebeTag(heute(), -1)) return "Gestern";
  return new Date(datum + "T00:00").toLocaleDateString("de-DE", {
    weekday: "short", day: "numeric", month: "short"
  });
}

// Setzt den gewählten Tag und baut Habits und Tagebuch dafür neu auf
function waehleTag(datum) {
  if (datum > heute()) return; // nicht in die Zukunft
  if (datum !== gewaehlterTag) {
    gymAnsicht = null;          // neue Tagesauswahl: wieder die Einheit laut Reihenfolge
    gymEditId = null;
  }
  gewaehlterTag = datum;

  for (const anzeige of document.querySelectorAll(".tag-anzeige")) {
    anzeige.textContent = tagesName(datum);
  }
  for (const knopf of document.querySelectorAll(".tag-vor")) {
    knopf.disabled = datum === heute();
  }
  for (const hinweis of document.querySelectorAll(".frueherer-tag")) {
    hinweis.classList.toggle("versteckt", datum === heute());
  }

  zeigeHabits();
  zeigeTagebuch();
  zeigeGym();
}

// Knöpfe in allen Leisten verbinden
for (const knopf of document.querySelectorAll(".tag-zurueck")) {
  knopf.addEventListener("click", function () { waehleTag(verschiebeTag(gewaehlterTag, -1)); });
}
for (const knopf of document.querySelectorAll(".tag-vor")) {
  knopf.addEventListener("click", function () { waehleTag(verschiebeTag(gewaehlterTag, 1)); });
}
for (const knopf of document.querySelectorAll(".zu-heute")) {
  knopf.addEventListener("click", function () { waehleTag(heute()); });
}


// ===== Habits =====
// Gespeichert werden:
//   "checkliste-punkte": welche Habits es gibt, z. B. [{ id: "lesen", name: "Lesen" }, …]
//                        (heißt noch „checkliste“, damit vorhandene Daten erhalten bleiben)
//   "habits-tage":       Stand pro Tag, z. B. { "2026-10-16": { lesen: "x", dehnen: "/" } }
//                        "x" = erledigt, "/" = teilweise, fehlt = nicht gemacht
//   "happy":             Glücks-Rating pro Tag, z. B. { "2026-10-16": 7.5 }

const HABIT_VORLAGE = [
  { id: "aufstehen", name: "Aufstehen 8:00" },
  { id: "affirmationen", name: "Affirmationen" },
  { id: "fruehstueck", name: "Frühstück" },
  { id: "lernen", name: "1 h Lernen" },
  { id: "kein-handy", name: "Kein Handy 1 h nach Aufstehen" },
  { id: "mittagessen", name: "Mittagessen" },
  { id: "abendessen", name: "Abendessen" },
  { id: "reflektieren", name: "Reflektieren" },
  { id: "achtsamkeit", name: "Achtsamkeit" },
  { id: "dehnen", name: "Dehnen/Haltung" },
  { id: "lesen", name: "Lesen" },
  { id: "sozial", name: "Sozial" },
  { id: "medikamente", name: "Medikamente" },
  { id: "schiene", name: "Schiene" },
  { id: "laufen", name: "Laufen" },
  { id: "schwimmen", name: "Schwimmen" },
  { id: "krafttraining", name: "Krafttraining" }
];

// Einmalige Umstellung: die alten Startpunkte (Sport, Mahlzeiten, Dehnen) durch die
// Vorlage ersetzen. Selbst hinzugefügte Punkte (id beginnt mit "p") bleiben erhalten.
if (!laden("habits-vorlage-eingerichtet", false)) {
  const altePunkte = laden("checkliste-punkte", []);
  const eigene = altePunkte.filter(function (p) { return p.id.startsWith("p"); });
  speichern("checkliste-punkte", HABIT_VORLAGE.concat(eigene));
  speichern("habits-vorlage-eingerichtet", true);
  speichern("habits-morgen-ergaenzt", true); // die Vorlage enthält die Morgen-Habits schon
}

// Einmalige Ergänzung (16.10.2026): „Aufstehen 8:00“ ganz oben und „1 h Lernen“
// nach „Frühstück“ einfügen – für alle, die die Vorlage schon vorher hatten.
if (!laden("habits-morgen-ergaenzt", false)) {
  const habits = laden("checkliste-punkte", HABIT_VORLAGE);
  const hat = function (id) { return habits.some(function (h) { return h.id === id; }); };
  if (!hat("aufstehen")) {
    habits.unshift({ id: "aufstehen", name: "Aufstehen 8:00" }); // unshift = vorne einfügen
  }
  if (!hat("lernen")) {
    const nachFruehstueck = habits.findIndex(function (h) { return h.id === "fruehstueck"; }) + 1;
    habits.splice(nachFruehstueck, 0, { id: "lernen", name: "1 h Lernen" }); // splice = an Stelle einfügen
  }
  speichern("checkliste-punkte", habits);
  speichern("habits-morgen-ergaenzt", true);
}

function ladeHabits() {
  return laden("checkliste-punkte", HABIT_VORLAGE);
}

// Gibt den Stand eines Tages zurück, z. B. { lesen: "x" } (leer, wenn noch nichts da)
function habitTag(datum) {
  return laden("habits-tage", {})[datum] || {};
}

// Setzt ein Habit an einem Tag auf "x", "/" oder "" (leer)
function setzeHabit(datum, id, zustand) {
  const alleTage = laden("habits-tage", {});
  const tag = alleTage[datum] || {};
  if (zustand === "") {
    delete tag[id];
  } else {
    tag[id] = zustand;
  }
  alleTage[datum] = tag;
  speichern("habits-tage", alleTage);
}

// Baut die Habit-Liste für den gewählten Tag neu auf
function zeigeHabits() {
  const tag = habitTag(gewaehlterTag);
  const liste = document.getElementById("habit-liste");
  liste.innerHTML = "";

  for (const habit of ladeHabits()) {
    const zustand = tag[habit.id] || "";

    // Der ganze Eintrag ist ein Knopf: jeder Tipp schaltet weiter
    const knopf = document.createElement("button");
    knopf.className = "habit";
    if (zustand === "x") knopf.classList.add("erledigt");
    if (zustand === "/") knopf.classList.add("teilweise");

    const kaestchen = document.createElement("span");
    kaestchen.className = "kaestchen";
    if (zustand === "x") kaestchen.append(symbol("haken"));
    if (zustand === "/") kaestchen.textContent = "½";

    knopf.append(kaestchen, habit.name);
    knopf.addEventListener("click", function () {
      // leer → x → / → leer
      const naechster = { "": "x", "x": "/", "/": "" }[zustand];
      setzeHabit(gewaehlterTag, habit.id, naechster);
      zeigeHabits();
    });

    // Knöpfe hoch, runter, Stift und Kreuz (nur sichtbar im Bearbeiten-Modus)
    const alleHabits = ladeHabits();
    const position = alleHabits.findIndex(function (h) { return h.id === habit.id; });
    const verschiebeKnopf = function (symbolName, titel, richtung, gesperrt) {
      const k = document.createElement("button");
      k.append(symbol(symbolName));
      k.title = titel;
      k.className = "bearbeiten";
      k.disabled = gesperrt;
      k.addEventListener("click", function () { verschiebeHabit(habit.id, richtung); });
      return k;
    };
    const hochKnopf = verschiebeKnopf("hoch", "Nach oben", -1, position === 0);
    const runterKnopf = verschiebeKnopf("runter", "Nach unten", 1, position === alleHabits.length - 1);

    const umbenennenKnopf = document.createElement("button");
    umbenennenKnopf.append(symbol("stift"));
    umbenennenKnopf.title = "Umbenennen";
    umbenennenKnopf.className = "bearbeiten";
    umbenennenKnopf.addEventListener("click", function () {
      benenneHabitUm(habit.id);
    });

    const entfernenKnopf = document.createElement("button");
    entfernenKnopf.append(symbol("kreuz"));
    entfernenKnopf.title = "Entfernen";
    entfernenKnopf.className = "bearbeiten";
    halteZumBestaetigen(entfernenKnopf, habit.name + " entfernen", function () {
      entferneHabit(habit.id);
    });

    const zeile = document.createElement("li");
    zeile.append(hochKnopf, runterKnopf, knopf, umbenennenKnopf, entfernenKnopf);
    liste.append(zeile);
  }

  zeigeHappy();
  if (document.getElementById("habits-verlauf").open) zeigeHabitVerlauf();
}

// Tauscht ein Habit mit seinem Nachbarn. Der Fortschritt hängt an der id des Habits
// (nicht an der Position), darum bleibt er beim Verschieben vollständig erhalten.
function verschiebeHabit(id, richtung) {
  const habits = ladeHabits().slice();
  const i = habits.findIndex(function (h) { return h.id === id; });
  const j = i + richtung;
  if (i === -1 || j < 0 || j >= habits.length) return;
  const gemerkt = habits[i];
  habits[i] = habits[j];
  habits[j] = gemerkt;
  speichern("checkliste-punkte", habits);
  zeigeHabits();
}

function fuegeHabitHinzu(name) {
  const habits = ladeHabits();
  habits.push({ id: "p" + Date.now(), name: name }); // Date.now() = eindeutige Zahl
  speichern("checkliste-punkte", habits);
  zeigeHabits();
}

function benenneHabitUm(id) {
  const habits = ladeHabits();
  const habit = habits.find(function (h) { return h.id === id; });
  const neuerName = prompt("Neuer Name:", habit.name);
  if (neuerName && neuerName.trim() !== "") { // nicht abgebrochen und nicht leer
    habit.name = neuerName.trim();
    speichern("checkliste-punkte", habits);
    zeigeHabits();
  }
}

function entferneHabit(id) {
  const habits = ladeHabits();
  const stelle = habits.findIndex(function (h) { return h.id === id; });
  if (stelle === -1) return;
  const habit = habits[stelle];
  speichern("checkliste-punkte", habits.filter(function (h) { return h.id !== id; }));
  zeigeHabits();
  zeigeRueckgaengig("„" + habit.name + "“ entfernt", function () {
    const liste = ladeHabits().slice();
    liste.splice(stelle, 0, habit); // wieder an die alte Stelle; der Verlauf hängt an der id
    speichern("checkliste-punkte", liste);
    zeigeHabits();
  });
}

// Knopf „Habits bearbeiten“: blendet ✏️/✕ und das Hinzufügen-Formular ein und aus
document.getElementById("habits-bearbeiten-knopf").addEventListener("click", function () {
  const liste = document.getElementById("habit-liste");
  liste.classList.toggle("bearbeiten-modus");
  document.getElementById("habit-neu").classList.toggle("versteckt");
  document.getElementById("habit-halten-hinweis").classList.toggle("versteckt");
  const offen = liste.classList.contains("bearbeiten-modus");
  this.textContent = offen ? "Fertig" : "Habits bearbeiten";
  this.classList.toggle("offen", offen);   // Aussehen im CSS: gefüllt, solange man bearbeitet
});

document.getElementById("habit-neu").addEventListener("submit", function (ereignis) {
  ereignis.preventDefault(); // sonst lädt der Browser die Seite neu
  const eingabe = document.getElementById("habit-neu-name");
  fuegeHabitHinzu(eingabe.value.trim());
  eingabe.value = "";
});


// ===== Glücks-Rating =====

// Zahl schön auf Deutsch: 7.5 → "7,5"
function deutscheZahl(zahl) {
  return String(zahl).replace(".", ",");
}

function zeigeHappy() {
  const wert = laden("happy", {})[gewaehlterTag];
  const regler = document.getElementById("happy-regler");
  const anzeige = document.getElementById("happy-wert");
  if (wert === undefined) {
    regler.value = 7;
    regler.classList.add("unbewertet"); // blass, bis du ihn bewegst
    anzeige.textContent = "–";
  } else {
    regler.value = wert;
    regler.classList.remove("unbewertet");
    anzeige.textContent = deutscheZahl(wert);
  }
}

document.getElementById("happy-regler").addEventListener("input", function () {
  const alle = laden("happy", {});
  alle[gewaehlterTag] = Number(this.value);
  speichern("happy", alle);
  zeigeHappy();
  if (document.getElementById("habits-verlauf").open) zeigeHabitVerlauf();
});


// ===== Habit-Verlauf (aufklappbar, unten im Reiter Habits) =====
// Eine Tabelle der letzten 14 Tage: eine Zeile pro Habit, eine Spalte pro Tag.
// ✓ = erledigt, ½ = teilweise, leer = nicht gemacht. Oben die Stimmung (Happy-Rating) als Kurve und Zahlen.
const VERLAUF_TAGE = 14;
const WOCHENTAG_KURZ = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];

// Die letzten VERLAUF_TAGE Tage, ältester zuerst, heute ganz rechts
function verlaufTage() {
  const tage = [];
  for (let i = VERLAUF_TAGE - 1; i >= 0; i--) tage.push(verschiebeTag(heute(), -i));
  return tage;
}

// Kurve der Happy-Werte (1–10): nur Tage mit Rating, aufeinanderfolgende Tage sind verbunden
function stimmungsKurve(tage, happy) {
  const breite = 320, hoehe = 90, links = 22, rechts = 8, oben = 8, unten = 8;
  const svg = svgElement("svg", { viewBox: "0 0 " + breite + " " + hoehe, class: "gym-kurve" });
  const x = function (i) { return links + i * (breite - links - rechts) / (tage.length - 1); };
  const y = function (w) { return oben + (10 - w) / 9 * (hoehe - oben - unten); };

  for (const marke of [1, 5.5, 10]) {
    svg.append(svgElement("line", { x1: links, y1: y(marke), x2: breite - rechts, y2: y(marke), class: "nulllinie" }));
  }
  for (const marke of [1, 10]) {
    const t = svgElement("text", { x: 0, y: y(marke) + 4, class: "achse" });
    t.textContent = marke;
    svg.append(t);
  }

  let strecke = [];
  const beendeStrecke = function () {
    if (strecke.length > 1) svg.append(svgElement("polyline", { points: strecke.join(" "), class: "verlauf" }));
    strecke = [];
  };
  tage.forEach(function (datum, i) {
    const wert = happy[datum];
    if (wert === undefined) { beendeStrecke(); return; }
    strecke.push(x(i) + "," + y(wert));
  });
  beendeStrecke();
  tage.forEach(function (datum, i) {
    const wert = happy[datum];
    if (wert !== undefined) svg.append(svgElement("circle", { cx: x(i), cy: y(wert), r: 3.5, class: "punkt" }));
  });
  return svg;
}

function zeigeHabitVerlauf() {
  const inhalt = document.getElementById("habits-verlauf-inhalt");
  inhalt.innerHTML = "";
  const tage = verlaufTage();
  const happy = laden("happy", {});
  const alleTage = laden("habits-tage", {});

  const kopf = document.createElement("p");
  kopf.className = "hinweis";
  kopf.textContent = "Stimmung der letzten " + VERLAUF_TAGE + " Tage";
  inhalt.append(kopf);
  if (tage.some(function (d) { return happy[d] !== undefined; })) {
    inhalt.append(stimmungsKurve(tage, happy));
  } else {
    const leer = document.createElement("p");
    leer.className = "hinweis";
    leer.textContent = "Noch kein Happy-Rating in diesem Zeitraum.";
    inhalt.append(leer);
  }

  const tabelle = document.createElement("table");
  tabelle.className = "verlauf-tabelle";

  // Kopfzeile: Wochentag und Tag
  const kopfZeile = document.createElement("tr");
  kopfZeile.append(document.createElement("th"));
  for (const datum of tage) {
    const th = document.createElement("th");
    th.className = datum === heute() ? "heute" : "";
    th.append(WOCHENTAG_KURZ[wochentag(datum)], document.createElement("br"), String(Number(datum.slice(8, 10))));
    kopfZeile.append(th);
  }
  tabelle.append(kopfZeile);

  // Zeile „Stimmung“ mit den Zahlen
  const stimmung = document.createElement("tr");
  const stimmungName = document.createElement("th");
  stimmungName.textContent = "Stimmung";
  stimmung.append(stimmungName);
  for (const datum of tage) {
    const td = document.createElement("td");
    td.textContent = happy[datum] === undefined ? "" : deutscheZahl(happy[datum]);
    stimmung.append(td);
  }
  tabelle.append(stimmung);

  // Eine Zeile pro Habit
  for (const habit of ladeHabits()) {
    const zeile = document.createElement("tr");
    const name = document.createElement("th");
    name.textContent = habit.name;
    name.title = habit.name;
    zeile.append(name);
    for (const datum of tage) {
      const zustand = (alleTage[datum] || {})[habit.id];
      const td = document.createElement("td");
      if (zustand === "x") { td.className = "erledigt"; td.append(symbol("haken")); }
      if (zustand === "/") { td.className = "teilweise"; td.textContent = "½"; }
      zeile.append(td);
    }
    tabelle.append(zeile);
  }

  const wischen = document.createElement("div");
  wischen.className = "verlauf-wischen";
  wischen.append(tabelle);
  inhalt.append(wischen);
  wischen.scrollLeft = wischen.scrollWidth; // ganz nach rechts: heute sichtbar
}

// Beim Aufklappen aufbauen (und bei jeder Änderung an den Habits, solange offen)
document.getElementById("habits-verlauf").addEventListener("toggle", function () {
  if (this.open) zeigeHabitVerlauf();
});


// ===== Verlauf importieren =====
// Liest die Tabelle aus der Notizen-App: erste Zeile = Daten (16.10. 15.10. …),
// jede weitere Zeile = Habit-Name und dann ein Feld pro Tag (x, / oder leer).
// Die Zeile „rating happy“ wird zum Glücks-Rating.

// Name vereinfachen, damit „kein handy 1h …“ und „Kein Handy 1 h …“ gleich sind
function vereinfacheName(name) {
  return name.toLowerCase().replace(/[^a-z0-9äöüß]/g, "");
}

// Wandelt die Datumszeile in echte Daten um. Das Jahr fehlt in der Tabelle, darum:
// Wir starten beim aktuellen Jahr und gehen rückwärts; springt der Monat nach oben
// (z. B. von Januar zu Dezember), sind wir im Vorjahr. Kaputte Einträge wie „24.0“
// werden als „ein Tag vor dem vorherigen“ gelesen.
function leseDaten(zellen) {
  const daten = [];
  let jahr = new Date().getFullYear();
  let vorheriges = null;

  for (const zelle of zellen) {
    const teile = zelle.trim().split(".");
    const tag = Number(teile[0]);
    const monat = Number(teile[1]);
    let datum;

    if (tag >= 1 && tag <= 31 && monat >= 1 && monat <= 12) {
      if (vorheriges && monat > vorheriges.getMonth() + 1) {
        jahr = jahr - 1;
      }
      datum = new Date(jahr, monat - 1, tag);
    } else if (vorheriges) {
      datum = new Date(vorheriges);
      datum.setDate(datum.getDate() - 1);
    } else {
      datum = new Date();
    }

    daten.push(datumAlsText(datum));
    vorheriges = datum;
  }
  return daten;
}

// Zerlegt den eingefügten Text. Ergebnis: { tage, habits: [{ name, werte }], happy }
function leseTabelle(text) {
  const zeilen = text.split("\n").filter(function (z) { return z.trim() !== ""; });
  const kopf = zeilen[0].split("\t").filter(function (z) { return z.trim() !== ""; });
  const tage = leseDaten(kopf);

  const habits = [];
  const happy = {};

  for (const zeile of zeilen.slice(1)) {
    const zellen = zeile.split("\t");
    const name = zellen[0].trim();
    const felder = zellen.slice(1); // ein Feld pro Tag, gleiche Reihenfolge wie die Daten

    if (vereinfacheName(name).startsWith("rating")) {
      tage.forEach(function (datum, i) {
        const zahl = parseFloat((felder[i] || "").replace(",", "."));
        if (zahl >= 0 && zahl <= 10) {
          happy[datum] = zahl;
        }
      });
      continue;
    }

    const werte = {};
    tage.forEach(function (datum, i) {
      const feld = (felder[i] || "").toLowerCase();
      if (feld.includes("/")) {
        werte[datum] = "/";
      } else if (feld.includes("x")) {
        werte[datum] = "x"; // auch „xx“ zählt als erledigt
      }
    });
    habits.push({ name: name, werte: werte });
  }

  return { tage: tage, habits: habits, happy: happy };
}

let importErgebnis = null; // merkt sich das Ergebnis zwischen „Prüfen“ und „Übernehmen“

document.getElementById("import-pruefen").addEventListener("click", function () {
  const vorschau = document.getElementById("import-vorschau");
  const uebernehmen = document.getElementById("import-uebernehmen");
  try {
    importErgebnis = leseTabelle(document.getElementById("import-text").value);
    const t = importErgebnis.tage;
    vorschau.textContent =
      t.length + " Tage (" + langesDatum(t[t.length - 1]) + " bis " + langesDatum(t[0]) + "), " +
      importErgebnis.habits.length + " Habits und " +
      Object.keys(importErgebnis.happy).length + " Ratings erkannt. " +
      "Schon in der App eingetragene Werte bleiben erhalten.";
    uebernehmen.classList.remove("versteckt");
  } catch (fehler) {
    vorschau.textContent = "Das konnte ich nicht lesen. Hast du die ganze Tabelle mit Datumszeile kopiert?";
    uebernehmen.classList.add("versteckt");
  }
});

document.getElementById("import-uebernehmen").addEventListener("click", function () {
  const habits = ladeHabits();
  const alleTage = laden("habits-tage", {});
  const happy = laden("happy", {});

  for (const importiert of importErgebnis.habits) {
    // Passendes Habit suchen – oder neu anlegen, falls es den Namen noch nicht gibt
    let habit = habits.find(function (h) {
      return vereinfacheName(h.name) === vereinfacheName(importiert.name);
    });
    if (!habit) {
      habit = { id: "p" + Date.now() + habits.length, name: importiert.name };
      habits.push(habit);
    }

    for (const datum in importiert.werte) {
      alleTage[datum] = alleTage[datum] || {};
      if (!alleTage[datum][habit.id]) { // App-Einträge haben Vorrang
        alleTage[datum][habit.id] = importiert.werte[datum];
      }
    }
  }

  for (const datum in importErgebnis.happy) {
    if (happy[datum] === undefined) {
      happy[datum] = importErgebnis.happy[datum];
    }
  }

  speichern("checkliste-punkte", habits);
  speichern("habits-tage", alleTage);
  speichern("happy", happy);

  document.getElementById("import-vorschau").textContent = "Fertig importiert ✓";
  document.getElementById("import-uebernehmen").classList.add("versteckt");
  document.getElementById("import-text").value = "";
  zeigeHabits();
});

zeigeHabits();


// ===== Dankbarkeitstagebuch =====
// Gespeichert unter "tagebuch", ein Eintrag pro Tag, z. B.
//   { "2026-10-16": { dankbar: ["Sonne", "Kaffee"], fuerMich: ["Spaziergang"] } }
// Die Listen können beliebig lang sein: Mit „+“ kommt ein weiteres Feld dazu.
// (Ältere Einträge mit je drei Feldern funktionieren unverändert weiter.)

// Mindestens so viele Einträge bei „Was ich für mich getan habe“, damit der Kasten
// auf der Startseite grün wird. Die Dankbarkeits-Einträge sind ein Zusatz.
const TAGEBUCH_MIN_GELEISTET = 2;

// Ein leerer Tag: je ein leeres Feld
function leererTagebuchTag() {
  return { dankbar: [""], fuerMich: [""] };
}

// Einmalige Aufräumaktion: Alte Einträge hatten immer drei Felder, auch leere.
// Leere Felder am Ende fallen weg (ein Feld bleibt immer stehen).
if (!laden("tagebuch-bereinigt", false)) {
  const tagebuch = laden("tagebuch", {});
  for (const datum in tagebuch) {
    for (const art of ["dankbar", "fuerMich"]) {
      const liste = tagebuch[datum][art] || [""];
      while (liste.length > 1 && liste[liste.length - 1].trim() === "") {
        liste.pop();
      }
      tagebuch[datum][art] = liste;
    }
  }
  speichern("tagebuch", tagebuch);
  speichern("tagebuch-bereinigt", true);
}

// Baut die Felder für den gewählten Tag auf (so viele, wie Einträge gespeichert sind)
function zeigeTagebuch() {
  const tag = laden("tagebuch", {})[gewaehlterTag] || leererTagebuchTag();

  for (const art of ["dankbar", "fuerMich"]) {
    const behaelter = document.getElementById("tagebuch-" + art);
    behaelter.innerHTML = "";
    const eintraege = tag[art] && tag[art].length > 0 ? tag[art] : [""];

    eintraege.forEach(function (text, nr) {
      const feld = document.createElement("input");
      feld.className = "tagebuch-feld";
      feld.placeholder = (nr + 1) + ".";
      feld.value = text;
      feld.addEventListener("input", function () {
        speichereTagebuchFeld(art, nr, feld.value);
      });
      // Nach dem Tippen (Feld verlassen) das Archiv auffrischen – falls ein früherer Tag geändert wurde
      feld.addEventListener("change", zeigeTagebuchArchiv);
      behaelter.append(feld);
    });
  }
}

// Speichert den Text eines Feldes (art = "dankbar" oder "fuerMich", nr = Position in der Liste)
function speichereTagebuchFeld(art, nr, text) {
  const tagebuch = laden("tagebuch", {});
  const tag = tagebuch[gewaehlterTag] || leererTagebuchTag();
  if (!tag[art] || tag[art].length === 0) tag[art] = [""];
  tag[art][nr] = text;
  tagebuch[gewaehlterTag] = tag;
  speichern("tagebuch", tagebuch);
}

// „+“-Knopf: ein weiteres Feld unter der Liste. Ist das letzte Feld noch leer,
// springt der Cursor dorthin, statt ein weiteres leeres Feld anzulegen.
for (const knopf of document.querySelectorAll(".tagebuch-plus")) {
  knopf.addEventListener("click", function () {
    const art = knopf.dataset.art;
    const felder = document.querySelectorAll("#tagebuch-" + art + " .tagebuch-feld");

    if (felder.length > 0 && felder[felder.length - 1].value.trim() === "") {
      felder[felder.length - 1].focus();
      return;
    }

    const tagebuch = laden("tagebuch", {});
    const tag = tagebuch[gewaehlterTag] || leererTagebuchTag();
    if (!tag[art]) tag[art] = [""];
    tag[art].push("");
    tagebuch[gewaehlterTag] = tag;
    speichern("tagebuch", tagebuch);

    zeigeTagebuch();
    const neueFelder = document.querySelectorAll("#tagebuch-" + art + " .tagebuch-feld");
    neueFelder[neueFelder.length - 1].focus();
  });
}

// Zeigt alle früheren Tage, der neueste zuerst. Ein Tipp aufs Datum klappt ihn auf.
function zeigeTagebuchArchiv() {
  const tagebuch = laden("tagebuch", {});
  const archiv = document.getElementById("tagebuch-archiv");
  archiv.innerHTML = "";

  // Alle Tage mit mindestens einem Eintrag außer heute, vom neuesten zum ältesten
  // (Tage, an denen nur leere Felder angelegt wurden, bleiben außen vor)
  const hatEintrag = function (tag) {
    return [].concat(tag.dankbar || [], tag.fuerMich || []).some(function (z) { return z.trim() !== ""; });
  };
  const fruehereTage = Object.keys(tagebuch)
    .filter(function (datum) { return datum !== heute() && hatEintrag(tagebuch[datum]); })
    .sort()
    .reverse();

  if (fruehereTage.length === 0) {
    archiv.textContent = "Noch keine früheren Einträge.";
    return;
  }

  for (const datum of fruehereTage) {
    const tag = tagebuch[datum];

    // <details> ist ein eingebautes Aufklapp-Element, <summary> seine Überschrift
    const block = document.createElement("details");
    const ueberschrift = document.createElement("summary");
    ueberschrift.textContent = langesDatum(datum);

    const dankbarTitel = document.createElement("strong");
    dankbarTitel.textContent = "Dankbar für:";
    const fuerMichTitel = document.createElement("strong");
    fuerMichTitel.textContent = "Für mich getan:";

    block.append(
      ueberschrift,
      dankbarTitel, eintragsListe(tag.dankbar),
      fuerMichTitel, eintragsListe(tag.fuerMich)
    );
    archiv.append(block);
  }
}

zeigeTagebuch();
zeigeTagebuchArchiv();


// ===== Affirmationen =====
// Der Text liegt nur auf diesem Gerät unter "affirmationen-text".
// Regeln: ein Satz pro Zeile, „# …“ = Zwischenüberschrift, „! …“ = hervorgehoben.
// „Heute gelesen ✓“ hakt das Habit „Affirmationen“ ab.

function zeigeAffirmationen() {
  const text = laden("affirmationen-text", "");
  const bereich = document.getElementById("affirmationen-text");
  bereich.innerHTML = "";
  document.getElementById("affirmationen-eingabe").value = text;

  if (text.trim() === "") {
    bereich.textContent = "Noch keine Affirmationen. Tippe unten auf „Affirmationen bearbeiten“.";
    document.getElementById("affirmationen-bearbeiten").open = true;
  }

  let liste = null;
  for (const zeile of text.split("\n")) {
    const inhalt = zeile.trim().replace(/^[-*•]\s*/, ""); // Aufzählungszeichen weglassen
    if (inhalt === "") continue;

    if (inhalt.startsWith("#")) {
      const ueberschrift = document.createElement("h3");
      ueberschrift.textContent = inhalt.replace(/^#+\s*/, "");
      bereich.append(ueberschrift);
      liste = null; // nach einer Überschrift beginnt eine neue Liste
    } else if (inhalt.startsWith("!")) {
      const kasten = document.createElement("p");
      kasten.className = "hervorgehoben";
      kasten.textContent = inhalt.replace(/^!+\s*/, "");
      bereich.append(kasten);
      liste = null;
    } else {
      if (!liste) {
        liste = document.createElement("ul");
        bereich.append(liste);
      }
      const satz = document.createElement("li");
      satz.textContent = inhalt;
      liste.append(satz);
    }
  }

  const gelesen = habitTag(heute())["affirmationen"] === "x";
  const knopf = document.getElementById("affirmationen-gelesen");
  knopf.textContent = gelesen ? "Heute gelesen – schön!" : "Heute gelesen";
  knopf.classList.toggle("fertig", gelesen);

  // Im Tagebuch: aufgeklappt, solange heute noch nicht gelesen (oder noch kein Text da ist)
  document.getElementById("affirmationen-status").textContent = gelesen ? "· heute gelesen" : "";
  document.getElementById("affirmationen").open = !gelesen || text.trim() === "";
}

document.getElementById("affirmationen-gelesen").addEventListener("click", function () {
  setzeHabit(heute(), "affirmationen", "x"); // Affirmationen gelten immer für heute
  zeigeAffirmationen();
  zeigeHabits();
});

document.getElementById("affirmationen-speichern").addEventListener("click", function () {
  speichern("affirmationen-text", document.getElementById("affirmationen-eingabe").value);
  document.getElementById("affirmationen-bearbeiten").open = false;
  zeigeAffirmationen();
});

zeigeAffirmationen();


// ===== Gym =====
// ===== Gym =====
// Der Plan startet mit einer Vorlage (nur Übungsnamen, keine Gewichte, denn der Code ist öffentlich).
// Übungen und Startgewichte ändert man selbst (Plan bearbeiten) oder bringt sie per Import-Code mit.
// In den Einstellungen (Zahnrad auf „Heute“) wählt man den Split: 1 = Ganzkörper (nur A), 2 = A/B, 3 = A/B/C.
// Die Einheiten kommen der Reihe nach dran und wiederholen sich: A, B, C, A, B, C …
//
// Der PLAN liegt auf dem Handy unter "gym-plan":
//   gym-plan = { A: { name, untertitel, uebungen: [{ id, name, einheit, start }] }, B: …, C: … }
// Ein leerer Name heißt „Training A“ usw. Einheiten, die der Split gerade nicht nutzt,
// bleiben gespeichert (falls man später wieder von 2 auf 3 wechselt).
// "einheit" ist die Gewichtsart: "kg", "kg je Hand", "kg Scheiben gesamt", "nur Wdh." oder
// "nur abhaken" (z. B. Dehnen: kein Gewicht, nur ein Haken pro Training).
//
// Das TRAINING liegt unter "gym", ein Eintrag pro Tag:
//   { "2026-10-26": { einheit: "A", saetze: { beinpresse: [{ kg: 69, wdh: 10 }, { kg: 69, wdh: 10 }] },
//                     haken: { dehnen: true } } }
// Ein Satz zählt als gemacht, sobald er gespeichert ist (✓ getippt oder ein Wert geändert).

// Wie viele Sätze pro Übung, steht in den Einstellungen (gymSaetze)
const GYM_WDH_MIN = 6;               // darunter: Gewicht reduzieren
const GYM_WDH_ZIEL = 10;             // alle Sätze so viele: Gewicht erhöhen
const GYM_EINHEITEN = ["A", "B", "C"];   // alle möglichen Einheiten
const GYM_IMPORT_EINHEITEN = ["A", "B"];  // der Import-Code (GYMPLAN1) kennt nur A und B
const GYM_START = "2026-10-26";      // Montag der Woche 1 (für die Erinnerung ans Plan-Überprüfen)
const GYM_BLOCK_WOCHEN = 4;          // nach 4 Wochen erinnert die App ans Überprüfen des Plans
const GYM_KG_ARTEN = ["kg", "kg je Hand", "kg Scheiben gesamt", "nur Wdh.", "nur abhaken"];

function gymUebung(id, name, kgArt) {
  return { id: id, name: name, einheit: kgArt || "kg", start: null };
}

const GYM_STANDARD_PLAN = {
  A: { name: "Gym A", untertitel: "Push + Beine", uebungen: [
    gymUebung("beinpresse", "Beinpresse"),
    gymUebung("hip-thrust", "Hip Thrust", "kg Scheiben gesamt"),
    gymUebung("beinstrecker", "Beinstrecker"),
    gymUebung("brustpresse", "Brustpresse"),
    gymUebung("schulterpresse", "Schulterpresse (Kurzhanteln)", "kg je Hand"),
    gymUebung("seitheben", "Seitheben", "kg je Hand"),
    gymUebung("trizeps-kabel", "Trizepsdrücken (Kabel)"),
    gymUebung("pec-fly", "Pec Fly"),
    gymUebung("dehnen", "Dehnen", "nur abhaken")
  ] },
  B: { name: "Gym B", untertitel: "Pull + Beine", uebungen: [
    gymUebung("beinbeuger", "Beinbeuger (Prone Leg Curl)"),
    gymUebung("huefte-abduktion", "Hüftabduktion"),
    gymUebung("huefte-adduktion", "Hüftadduktion"),
    gymUebung("wadenheben", "Wadenheben"),
    gymUebung("latzug", "Latzug"),
    gymUebung("seated-row", "Seated Row"),
    gymUebung("rear-delt", "Rear Delt"),
    gymUebung("incline-curls", "Incline Curls", "kg je Hand"),
    gymUebung("hammer-curls", "Hammer Curls", "kg je Hand"),
    gymUebung("dehnen", "Dehnen", "nur abhaken")
  ] }
};

// Einmalige Ergänzung (26.10.2026): „Dehnen“ als abhakbare Übung am Ende von Gym A und B,
// auch in einem Plan, der schon auf dem Handy gespeichert ist. Wer Dehnen später löscht,
// bekommt es nicht wieder zurück.
if (!laden("gym-dehnen-ergaenzt", false)) {
  const gespeichert = laden("gym-plan", null);
  if (gespeichert) {
    for (const einheit of GYM_IMPORT_EINHEITEN) {
      if (!gespeichert[einheit]) continue;
      const uebungen = gespeichert[einheit].uebungen;
      if (!uebungen.some(function (u) { return u.id === "dehnen"; })) {
        uebungen.push(gymUebung("dehnen", "Dehnen", "nur abhaken"));
      }
    }
    speichern("gym-plan", gespeichert);
  }
  speichern("gym-dehnen-ergaenzt", true);
}

let gymBearbeiten = false;   // Plan-bearbeiten-Modus an?
let gymEditId = null;        // welche Übung gerade im Formular ist ("neu" = neue Übung)
let gymAnsicht = null;       // von Hand gewählte Einheit für den gerade offenen Tag (sonst null)

// Die Einheiten, die der gewählte Split gerade nutzt, z. B. ["A", "B"]
function aktiveEinheiten() {
  return GYM_EINHEITEN.slice(0, gymSplit());
}

// Der Plan: der gespeicherte, sonst eine Kopie der Standard-Vorlage; fehlende Einheiten kommen leer dazu
function ladeGymPlan() {
  const plan = laden("gym-plan", null) || JSON.parse(JSON.stringify(GYM_STANDARD_PLAN));
  for (const e of GYM_EINHEITEN) {
    if (!plan[e]) plan[e] = { name: "", untertitel: "", uebungen: [] };
  }
  return plan;
}

// Anzeigename einer Einheit: der selbst gewählte, sonst „Training A“ (bei 1 nur „Training“)
function gymName(plan, einheit) {
  const name = plan[einheit].name;
  if (name && name !== "Training") return name;
  return gymSplit() > 1 ? "Training " + einheit : "Training";
}

function speichereGymPlan(plan) {
  speichern("gym-plan", plan);
}

function gymNurWdh(uebung) {
  return uebung.einheit === "nur Wdh.";
}

// "2026-10-26" → "26.10."
function punktDatum(datum) {
  return datum.slice(8, 10) + "." + datum.slice(5, 7) + ".";
}

// Ganze Tage zwischen zwei Daten ("2026-10-26", "2026-10-29" → 3)
function tageZwischen(von, bis) {
  return Math.round((new Date(bis + "T00:00") - new Date(von + "T00:00")) / 86400000);
}

function gymSatzGemacht(satz) {
  return Boolean(satz && satz.wdh > 0);
}

// Wurde an diesem Tag mindestens ein Satz gemacht (oder etwas abgehakt)?
function gymTrainiert(datum) {
  const eintrag = laden("gym", {})[datum];
  if (!eintrag) return false;
  const satzGemacht = Object.values(eintrag.saetze || {}).some(function (saetze) {
    return saetze.some(gymSatzGemacht);
  });
  return satzGemacht || Object.keys(eintrag.haken || {}).length > 0;
}

// Welche Einheit ist laut Reihenfolge dran? Die nach dem letzten Training vor diesem Tag
// (A → B → C → A …). Gab es noch keins, oder war die letzte Einheit nicht mehr im Split, ist es A.
function gymVorschlag(datum) {
  const gym = laden("gym", {});
  const aktiv = aktiveEinheiten();
  const tage = Object.keys(gym).filter(function (d) { return d < datum && gymTrainiert(d); }).sort();
  if (tage.length === 0) return aktiv[0];
  const zuletzt = aktiv.indexOf(gym[tage[tage.length - 1]].einheit);
  return zuletzt === -1 ? aktiv[0] : aktiv[(zuletzt + 1) % aktiv.length];
}

// Die Einheit eines Tages: von Hand gewählt, sonst die gespeicherte, sonst der Vorschlag
function gymEinheit(datum) {
  if (datum === gewaehlterTag && gymAnsicht && aktiveEinheiten().includes(gymAnsicht)) return gymAnsicht;
  const eintrag = laden("gym", {})[datum];
  if (eintrag && aktiveEinheiten().includes(eintrag.einheit)) return eintrag.einheit;
  return gymVorschlag(datum);
}

// „Kraftwert“ eines Satzes: verbindet Gewicht und Wiederholungen zu einer Zahl,
// damit auch mehr Wiederholungen als Fortschritt zählen (Formel nach Epley).
function kraftwert(satz, nurWdh) {
  if (!satz || !(satz.wdh > 0)) return 0;
  if (nurWdh) return satz.wdh;
  if (!(satz.kg > 0)) return 0;
  return satz.kg * (1 + satz.wdh / 30);
}

// Bester Kraftwert einer Übung an einem Trainingstag
function besterWert(saetze, nurWdh) {
  return Math.max(0, ...(saetze || []).map(function (s) { return kraftwert(s, nurWdh); }));
}

// Das letzte Training VOR einem Datum, in dem diese Übung gemacht wurde: { datum, saetze } oder null
function letztesTraining(uebungId, vorDatum) {
  const gym = laden("gym", {});
  const daten = Object.keys(gym).filter(function (d) { return d < vorDatum; }).sort().reverse();
  for (const d of daten) {
    const saetze = (gym[d].saetze || {})[uebungId];
    if (saetze && saetze.some(gymSatzGemacht)) {
      return { datum: d, saetze: saetze };
    }
  }
  return null;
}

// "40,5" oder "40.5" → 40.5; leer → null
function leseZahl(text) {
  const zahl = parseFloat(String(text).replace(",", "."));
  return isNaN(zahl) ? null : zahl;
}

function satzText(satz, nurWdh) {
  if (!gymSatzGemacht(satz)) return "–";
  return nurWdh ? satz.wdh + " Wdh." : deutscheZahl(satz.kg) + " kg × " + satz.wdh;
}

// Merkt sich einen gemachten Satz für den gewählten Tag
function speichereSatz(uebungId, nr, kg, wdh) {
  const gym = laden("gym", {});
  const tag = gym[gewaehlterTag] || { saetze: {} };
  tag.einheit = gymEinheit(gewaehlterTag); // merkt sich, welche Einheit trainiert wurde
  tag.saetze = tag.saetze || {};
  tag.saetze[uebungId] = tag.saetze[uebungId] || [];
  tag.saetze[uebungId][nr] = { kg: kg, wdh: wdh };
  gym[gewaehlterTag] = tag;
  speichern("gym", gym);

  // Training gemacht → Habit „Krafttraining“ abhaken (nur wenn dort noch nichts steht)
  if (!habitTag(gewaehlterTag)["krafttraining"]) {
    setzeHabit(gewaehlterTag, "krafttraining", "x");
  }
}

// Nimmt einen Satz wieder zurück (✓ nochmal getippt)
function loescheSatz(uebungId, nr) {
  const gym = laden("gym", {});
  const tag = gym[gewaehlterTag];
  if (!tag || !tag.saetze || !tag.saetze[uebungId]) return;
  tag.saetze[uebungId][nr] = null;
  if (!tag.saetze[uebungId].some(gymSatzGemacht)) {
    delete tag.saetze[uebungId];
  }
  speichern("gym", gym);
}

// Was steht in einem noch nicht gemachten Satz-Feld? Die Werte vom letzten Training,
// sonst das Startgewicht aus dem Plan (ohne Wiederholungen).
function gymVorschlagWerte(uebung, vorher, nr) {
  if (vorher) {
    const gemachte = vorher.saetze.filter(gymSatzGemacht);
    const satz = gymSatzGemacht(vorher.saetze[nr]) ? vorher.saetze[nr] : gemachte[gemachte.length - 1];
    return { kg: satz.kg, wdh: satz.wdh };
  }
  return { kg: typeof uebung.start === "number" ? uebung.start : null, wdh: null };
}

// Hinweis fürs nächste Mal: "erhoehen", "reduzieren" oder null
function gymHinweisArt(vorher) {
  if (!vorher) return null;
  const saetze = vorher.saetze;
  if (gymSatzGemacht(saetze[0]) && saetze[0].wdh < GYM_WDH_MIN) return "reduzieren";
  const ersteSaetze = saetze.slice(0, gymSaetze());
  const geschafft = ersteSaetze.length >= gymSaetze() && ersteSaetze.every(function (s) {
    return gymSatzGemacht(s) && s.wdh >= GYM_WDH_ZIEL;
  });
  return geschafft ? "erhoehen" : null;
}


// --- Anzeige: Training des gewählten Tages ---

function zeigeGym() {
  schliesseMenue();
  const plan = ladeGymPlan();
  const einheit = gymEinheit(gewaehlterTag);
  const tag = laden("gym", {})[gewaehlterTag] || { saetze: {} };

  // Bearbeiten-Knopf („offen“ = Bearbeiten-Modus an, Aussehen im CSS)
  const bearbeitenKnopf = document.getElementById("gym-bearbeiten-knopf");
  bearbeitenKnopf.textContent = gymBearbeiten ? "Fertig" : "Plan bearbeiten";
  bearbeitenKnopf.classList.toggle("offen", gymBearbeiten);
  document.getElementById("gym-import").classList.toggle("versteckt", !gymBearbeiten);

  zeigeGymEinheiten(plan, einheit);
  zeigeGymInfo();

  const liste = document.getElementById("gym-uebungen");
  liste.innerHTML = "";
  const hinweis = document.getElementById("gym-hinweis");
  hinweis.textContent = "";

  if (gymBearbeiten) {
    zeigeGymBearbeiten(plan, einheit);
  } else if (plan[einheit].uebungen.length === 0) {
    hinweis.textContent = "Noch keine Übungen in „" + gymName(plan, einheit) +
      "“. Tippe auf „Plan bearbeiten“, um welche anzulegen.";
  } else {
    // Bei mehreren Einheiten sagen, was laut Reihenfolge dran ist
    if (gymSplit() > 1 && !gymTrainiert(gewaehlterTag)) {
      const vorschlag = gymVorschlag(gewaehlterTag);
      hinweis.textContent = vorschlag === einheit
        ? "Laut Reihenfolge ist das heute dran."
        : "Laut Reihenfolge wäre „" + gymName(plan, vorschlag) + "“ dran.";
    }
    zeigeGymUebungen(plan, einheit, tag);
  }
  zeigeGymFortschritt();
  zeigeGymVerlauf();
}

// Infozeile über den Übungen: Sätze und Pause kommen aus den Einstellungen
function zeigeGymInfo() {
  const pause = gymPause();
  document.getElementById("gym-info").textContent =
    gymSaetze() + " Sätze à " + GYM_WDH_MIN + "–" + GYM_WDH_ZIEL + " Wiederholungen" +
    (pause > 0 ? " · ca. " + pause + " Sek. Satzpause" : "") +
    " · Vorher: 5–10 min laufen";
}

// Auswahl der Einheit (nur bei Split 2 oder 3): ein Knopf pro Einheit
function zeigeGymEinheiten(plan, einheit) {
  const leiste = document.getElementById("gym-einheiten");
  leiste.innerHTML = "";
  leiste.classList.toggle("versteckt", gymSplit() === 1);

  for (const e of aktiveEinheiten()) {
    const knopf = document.createElement("button");
    knopf.type = "button";
    knopf.textContent = gymName(plan, e);
    knopf.classList.toggle("aktiv", e === einheit);
    knopf.addEventListener("click", function () {
      gymAnsicht = e;
      gymEditId = null;
      zeigeGym();
    });
    leiste.append(knopf);
  }
}

function zeigeGymUebungen(plan, einheit, tag) {
  const liste = document.getElementById("gym-uebungen");

  for (const uebung of plan[einheit].uebungen) {
    // Übungen ohne Gewicht (z. B. Dehnen): nur ein Haken pro Training
    if (uebung.einheit === "nur abhaken") {
      liste.append(gymHakenKarte(uebung, tag));
      continue;
    }

    const vorher = letztesTraining(uebung.id, gewaehlterTag);

    const karte = document.createElement("div");
    karte.className = "gym-uebung";
    const titel = document.createElement("strong");
    titel.textContent = uebung.name;
    karte.append(titel);

    // Kleine graue Zeile, nur wenn nötig: „je Hand“, „Scheiben gesamt“, „nur Wdh.“
    if (uebung.einheit !== "kg") {
      const metaZeile = document.createElement("span");
      metaZeile.className = "gym-meta";
      metaZeile.textContent = uebung.einheit.replace(/^kg /, "");
      karte.append(metaZeile);
    }

    // Hinweis nach dem letzten Training
    const art = gymNurWdh(uebung) ? null : gymHinweisArt(vorher);
    if (art) {
      const tipp = document.createElement("span");
      tipp.className = "gym-tipp";
      tipp.textContent = art === "erhoehen"
        ? "Letztes Mal " + gymSaetze() + "× " + GYM_WDH_ZIEL + " geschafft → Gewicht erhöhen"
        : "Letztes Mal Satz 1 unter " + GYM_WDH_MIN + " Wdh. → Gewicht reduzieren";
      karte.append(tipp);
    }

    for (let nr = 0; nr < gymSaetze(); nr++) {
      karte.append(gymSatzZeile(uebung, nr, tag, vorher));
    }
    liste.append(karte);
  }
}

// Merkt sich einen Haken (z. B. Dehnen) für den gewählten Tag
function speichereHaken(uebungId, wert) {
  const gym = laden("gym", {});
  const tag = gym[gewaehlterTag] || { saetze: {} };
  tag.einheit = gymEinheit(gewaehlterTag);
  tag.haken = tag.haken || {};
  if (wert) {
    tag.haken[uebungId] = true;
  } else {
    delete tag.haken[uebungId];
  }
  gym[gewaehlterTag] = tag;
  speichern("gym", gym);

  // Dehnen gemacht → auch das Habit „Dehnen/Haltung“ abhaken (nur wenn dort noch nichts steht)
  if (wert && uebungId === "dehnen" && !habitTag(gewaehlterTag)["dehnen"]) {
    setzeHabit(gewaehlterTag, "dehnen", "x");
    zeigeHabits();
  }
}

// Eine Übung zum Abhaken: Name links, ✓ rechts
function gymHakenKarte(uebung, tag) {
  let gemacht = Boolean((tag.haken || {})[uebung.id]);

  const karte = document.createElement("div");
  karte.className = "gym-uebung gym-haken-karte";
  const titel = document.createElement("strong");
  titel.textContent = uebung.name;
  const haken = document.createElement("button");
  haken.type = "button";
  haken.className = "gym-haken";
  haken.append(symbol("haken"));
  haken.title = "Gemacht";

  function aktualisiere() {
    karte.classList.toggle("gemacht", gemacht);
    haken.setAttribute("aria-pressed", gemacht ? "true" : "false");
  }
  haken.addEventListener("click", function () {
    gemacht = !gemacht;
    speichereHaken(uebung.id, gemacht);
    aktualisiere();
  });

  karte.append(titel, haken);
  aktualisiere();
  return karte;
}

// Eine Satz-Zeile: Nummer, kg, Wdh., ✓ und „Zuletzt“.
// Die Felder sind vorausgefüllt; der Satz zählt erst, wenn du ✓ tippst oder einen Wert änderst.
function gymSatzZeile(uebung, nr, tag, vorher) {
  const nurWdh = gymNurWdh(uebung);
  const gespeichert = ((tag.saetze || {})[uebung.id] || [])[nr];
  let gemacht = gymSatzGemacht(gespeichert);
  const werte = gemacht ? gespeichert : gymVorschlagWerte(uebung, vorher, nr);
  const alt = vorher ? vorher.saetze[nr] : null;

  const zeile = document.createElement("div");
  zeile.className = "gym-satz";
  const nummer = document.createElement("span");
  nummer.className = "gym-nummer";
  nummer.textContent = nr + 1;

  const feldBauen = function (platzhalter, modus, wert) {
    const eingabe = document.createElement("input");
    eingabe.type = "text"; // text + inputmode, damit das Komma auf dem iPhone klappt
    eingabe.inputMode = modus;
    eingabe.placeholder = platzhalter;
    eingabe.value = wert == null ? "" : deutscheZahl(wert);
    eingabe.addEventListener("input", beiAenderung);
    // Beim Antippen alles markieren, dann überschreibt die erste Ziffer den alten Wert
    eingabe.addEventListener("focus", function () { setTimeout(function () { eingabe.select(); }, 0); });
    return eingabe;
  };
  const kgFeld = nurWdh ? null : feldBauen("kg", "decimal", werte.kg);
  const wdhFeld = feldBauen("Wdh.", "numeric", werte.wdh);

  const haken = document.createElement("button");
  haken.type = "button";
  haken.className = "gym-haken";
  haken.append(symbol("haken"));
  haken.title = "Satz gemacht";
  haken.addEventListener("click", beiHaken);

  const letztes = document.createElement("span");
  letztes.className = "gym-letztes";

  zeile.append(nummer);
  if (kgFeld) zeile.append(kgFeld);
  zeile.append(wdhFeld, haken, letztes);

  // Aktuelle Werte aus den Feldern lesen
  function lies() {
    return { kg: kgFeld ? leseZahl(kgFeld.value) : null, wdh: leseZahl(wdhFeld.value) };
  }

  function istVollstaendig(w) {
    return w.wdh > 0 && (nurWdh || w.kg > 0);
  }

  // Aussehen an den Stand anpassen (gemacht = grün, sonst blasser Vorschlag)
  function aktualisiere() {
    zeile.classList.toggle("gemacht", gemacht);
    haken.setAttribute("aria-pressed", gemacht ? "true" : "false");
    for (const feld of [kgFeld, wdhFeld]) {
      if (feld) feld.classList.toggle("vorschlag", !gemacht);
    }
    let text = gymSatzGemacht(alt) ? "Zuletzt: " + satzText(alt, nurWdh) : "";
    const besser = gemacht && gymSatzGemacht(alt) && kraftwert(lies(), nurWdh) > kraftwert(alt, nurWdh);
    if (besser) text += " ↑";
    letztes.textContent = text;
    letztes.classList.toggle("besser", Boolean(besser));
    zeigeGymFortschritt();
  }

  // Wert getippt: vollständig → Satz gilt als gemacht; sonst (war gemacht) wieder zurücknehmen
  function beiAenderung() {
    const w = lies();
    if (istVollstaendig(w)) {
      speichereSatz(uebung.id, nr, w.kg, w.wdh);
      gemacht = true;
    } else if (gemacht) {
      loescheSatz(uebung.id, nr);
      gemacht = false;
    }
    aktualisiere();
  }

  // ✓: Satz bestätigen oder wieder zurücknehmen
  function beiHaken() {
    if (gemacht) {
      loescheSatz(uebung.id, nr);
      gemacht = false;
      aktualisiere();
      return;
    }
    const w = lies();
    if (!(w.wdh > 0)) { wdhFeld.focus(); return; }
    if (!nurWdh && !(w.kg > 0)) { kgFeld.focus(); return; }
    speichereSatz(uebung.id, nr, w.kg, w.wdh);
    gemacht = true;
    aktualisiere();
    startePause();
  }

  aktualisiere();
  return zeile;
}


// --- Pausen-Timer ---
// Startet nach jedem ✓. Die Dauer steht in den Einstellungen (gymPause, 0 = aus).
// Wir merken uns die Uhrzeit, wann die Pause endet – so stimmt der Timer auch,
// wenn das Handy zwischendurch gesperrt war.

let pauseEnde = null;    // Zeitpunkt in Millisekunden, wann die Pause vorbei ist
let pauseUhr = null;     // der „Wecker“, der jede Viertelsekunde die Anzeige auffrischt

function startePause() {
  const sekunden = gymPause();
  if (sekunden === 0) return;
  pauseEnde = Date.now() + sekunden * 1000;
  clearInterval(pauseUhr);
  pauseUhr = setInterval(zeigePause, 250);
  zeigePause();
}

function beendePause() {
  clearInterval(pauseUhr);
  pauseEnde = null;
  document.getElementById("pause").classList.add("versteckt");
}

// 83 → "1:23"
function minutenText(sekunden) {
  return Math.floor(sekunden / 60) + ":" + String(sekunden % 60).padStart(2, "0");
}

function zeigePause() {
  const leiste = document.getElementById("pause");
  const text = document.getElementById("pause-text");
  const knopf = document.getElementById("pause-ueberspringen");
  const rest = Math.ceil((pauseEnde - Date.now()) / 1000);
  leiste.classList.remove("versteckt");

  if (rest > 0) {
    text.textContent = "Pause " + minutenText(rest);
    knopf.textContent = "Überspringen";
    leiste.classList.remove("vorbei");
    return;
  }

  // Pause vorbei: kurz vibrieren (falls das Handy das kann), dann zieht das
  // Klimmzug-Männchen die Nachricht hoch (klimmzug.js). Danach verschwindet auch die Leiste.
  clearInterval(pauseUhr);
  text.textContent = "Pause vorbei";
  knopf.textContent = "OK";
  leiste.classList.add("vorbei");
  if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
  zeigeKlimmzug("Pause vorbei\nNächster Satz!", beendePause);
}

document.getElementById("pause-ueberspringen").addEventListener("click", beendePause);


// --- Plan bearbeiten (✏️ ▲ ▼ ✕ +) ---

function zeigeGymBearbeiten(plan, einheit) {
  const liste = document.getElementById("gym-uebungen");
  const uebungen = plan[einheit].uebungen;

  // Name der Einheit ändern, z. B. „Push“ oder „Beine“ (leer = „Training A“)
  const nameLabel = document.createElement("label");
  nameLabel.className = "gym-name-feld";
  const nameText = document.createElement("span");
  nameText.textContent = "Name dieser Einheit";
  const nameFeld = document.createElement("input");
  nameFeld.value = gymName(plan, einheit);
  nameFeld.addEventListener("change", function () {
    const neuerPlan = ladeGymPlan();
    neuerPlan[einheit].name = nameFeld.value.trim();
    speichereGymPlan(neuerPlan);
    zeigeGym();
  });
  nameLabel.append(nameText, nameFeld);
  const haltenHinweis = document.createElement("p");
  haltenHinweis.className = "hinweis";
  haltenHinweis.textContent = "Zum Entfernen das Kreuz 1 Sekunde gedrückt halten. Bisherige Einträge bleiben gespeichert.";
  liste.append(nameLabel, haltenHinweis);

  uebungen.forEach(function (uebung, i) {
    if (gymEditId === uebung.id) {
      liste.append(gymEditForm(einheit, uebung));
      return;
    }

    const zeile = document.createElement("div");
    zeile.className = "gym-edit-zeile";

    const knopf = function (symbolName, titel, aktion, gesperrt) {
      const k = document.createElement("button");
      k.type = "button";
      k.append(symbol(symbolName));
      k.title = titel;
      k.disabled = Boolean(gesperrt);
      k.addEventListener("click", aktion);
      return k;
    };
    const name = document.createElement("span");
    name.className = "gym-edit-name";
    name.textContent = uebung.name;

    const entfernen = knopf("kreuz", "Entfernen (gedrückt halten)", null);
    halteZumBestaetigen(entfernen, uebung.name + " entfernen", function () { entferneGymUebung(einheit, uebung.id); });

    zeile.append(
      knopf("hoch", "Nach oben", function () { verschiebeGymUebung(einheit, uebung.id, -1); }, i === 0),
      knopf("runter", "Nach unten", function () { verschiebeGymUebung(einheit, uebung.id, 1); }, i === uebungen.length - 1),
      name,
      knopf("stift", "Ändern", function () { gymEditId = uebung.id; zeigeGym(); }),
      entfernen
    );
    liste.append(zeile);
  });

  if (gymEditId === "neu") {
    liste.append(gymEditForm(einheit, null));
  } else {
    const neuKnopf = document.createElement("button");
    neuKnopf.type = "button";
    neuKnopf.className = "nebenknopf plus-knopf";
    neuKnopf.textContent = "Übung hinzufügen";
    neuKnopf.addEventListener("click", function () { gymEditId = "neu"; zeigeGym(); });
    liste.append(neuKnopf);
  }
}

function verschiebeGymUebung(einheit, id, richtung) {
  const plan = ladeGymPlan();
  const liste = plan[einheit].uebungen;
  const i = liste.findIndex(function (u) { return u.id === id; });
  const j = i + richtung;
  if (i === -1 || j < 0 || j >= liste.length) return;
  const gemerkt = liste[i];
  liste[i] = liste[j];
  liste[j] = gemerkt;
  speichereGymPlan(plan);
  zeigeGym();
}

function entferneGymUebung(einheit, id) {
  const plan = ladeGymPlan();
  const stelle = plan[einheit].uebungen.findIndex(function (u) { return u.id === id; });
  if (stelle === -1) return;
  const uebung = plan[einheit].uebungen.splice(stelle, 1)[0];
  speichereGymPlan(plan);
  zeigeGym();
  zeigeRueckgaengig("„" + uebung.name + "“ entfernt", function () {
    const neu = ladeGymPlan();
    if (!neu[einheit]) return;
    neu[einheit].uebungen.splice(stelle, 0, uebung);
    speichereGymPlan(neu);
    zeigeGym();
  });
}

// Formular für eine Übung. uebung = null → neue Übung anlegen
function gymEditForm(einheit, uebung) {
  const w = uebung || { name: "", einheit: "kg", typ: "iso", start: null, notiz: "" };
  const form = document.createElement("form");
  form.className = "gym-edit-form";

  const mitBeschriftung = function (text, element) {
    const label = document.createElement("label");
    const beschriftung = document.createElement("span");
    beschriftung.textContent = text;
    label.append(beschriftung, element);
    return label;
  };
  const eingabe = function (wert, platzhalter, modus) {
    const feld = document.createElement("input");
    feld.type = "text";
    if (modus) feld.inputMode = modus;
    feld.placeholder = platzhalter;
    feld.value = wert;
    return feld;
  };
  const arten = {};
  for (const art of GYM_KG_ARTEN) arten[art] = art;

  const nameFeld = eingabe(w.name, "Name der Übung");
  nameFeld.required = true;
  const startFeld = eingabe(w.start == null ? "" : deutscheZahl(w.start), "z. B. 40", "decimal");
  const artFeld = menueKnopf(arten, w.einheit); // Auswahlmenü (bewegung.js)

  const knoepfe = document.createElement("div");
  knoepfe.className = "gym-edit-knoepfe";
  const speichernKnopf = document.createElement("button");
  speichernKnopf.type = "submit";
  speichernKnopf.textContent = "Speichern";
  const abbrechenKnopf = document.createElement("button");
  abbrechenKnopf.type = "button";
  abbrechenKnopf.textContent = "Abbrechen";
  abbrechenKnopf.addEventListener("click", function () { gymEditId = null; zeigeGym(); });
  knoepfe.append(speichernKnopf, abbrechenKnopf);

  form.append(
    mitBeschriftung("Name", nameFeld),
    mitBeschriftung("Startgewicht (gilt bis zum ersten Training)", startFeld),
    mitBeschriftung("Gewichtsart", artFeld),
    knoepfe
  );

  form.addEventListener("submit", function (ereignis) {
    ereignis.preventDefault();
    const name = nameFeld.value.trim();
    if (name === "") return;
    const daten = {
      name: name,
      einheit: artFeld.value,
      start: leseZahl(startFeld.value)
    };
    const plan = ladeGymPlan();
    if (uebung) {
      Object.assign(plan[einheit].uebungen.find(function (u) { return u.id === uebung.id; }), daten);
    } else {
      plan[einheit].uebungen.push(Object.assign({ id: "u" + Date.now() }, daten)); // Date.now() = eindeutige Zahl
    }
    speichereGymPlan(plan);
    gymEditId = null;
    zeigeGym();
  });
  return form;
}

document.getElementById("gym-bearbeiten-knopf").addEventListener("click", function () {
  gymBearbeiten = !gymBearbeiten;
  gymEditId = null;
  zeigeGym();
});


// --- Plan und Training importieren ---
// Der Import-Code (beginnt mit GYMPLAN1.) enthält Plan, Startgewichte und bisherige Trainings.
// So stehen deine Gewichte nie im öffentlichen Code, sondern kommen nur auf dein Gerät.

// Prüft und säubert den Inhalt des Codes. Wirft einen Fehler, wenn etwas nicht passt.
function bereinigeGymImport(daten) {
  if (!daten || daten.v !== 1 || !daten.plan) throw new Error("Kein Gym-Code");
  const sauber = { plan: {}, training: {} };

  for (const einheit of GYM_IMPORT_EINHEITEN) {
    const roh = daten.plan[einheit];
    if (!roh || !Array.isArray(roh.uebungen)) throw new Error("Einheit " + einheit + " fehlt");
    sauber.plan[einheit] = {
      name: String(roh.name || "Gym " + einheit),
      untertitel: String(roh.untertitel || ""),
      uebungen: roh.uebungen.map(function (u) {
        if (!u || !u.id || !u.name) throw new Error("Übung ohne Namen");
        return {
          id: String(u.id),
          name: String(u.name),
          einheit: GYM_KG_ARTEN.includes(u.einheit) ? u.einheit : "kg",
          start: typeof u.start === "number" ? u.start : null
        };
      })
    };
  }

  // „Dehnen“ gehört zu jeder Einheit; fehlt es im Code, wird es angehängt
  for (const einheit of GYM_IMPORT_EINHEITEN) {
    const uebungen = sauber.plan[einheit].uebungen;
    if (!uebungen.some(function (u) { return u.id === "dehnen"; })) {
      uebungen.push(gymUebung("dehnen", "Dehnen", "nur abhaken"));
    }
  }

  for (const datum in daten.training || {}) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(datum)) continue;
    const tag = daten.training[datum];
    const saetze = {};
    for (const id in tag.saetze || {}) {
      saetze[id] = tag.saetze[id].map(function (s) {
        return s && s.wdh > 0 ? { kg: typeof s.kg === "number" ? s.kg : null, wdh: Number(s.wdh) } : null;
      });
    }
    sauber.training[datum] = { einheit: GYM_EINHEITEN.includes(tag.einheit) ? tag.einheit : null, saetze: saetze };
  }
  return sauber;
}

let gymImportErgebnis = null; // merkt sich das Ergebnis zwischen „Prüfen“ und „Übernehmen“

document.getElementById("gym-import-pruefen").addEventListener("click", function () {
  const meldung = document.getElementById("gym-import-meldung");
  const uebernehmen = document.getElementById("gym-import-uebernehmen");
  try {
    const daten = leseCode(document.getElementById("gym-import-text").value, "GYMPLAN1.");
    gymImportErgebnis = bereinigeGymImport(daten);
    const p = gymImportErgebnis.plan;
    const tage = Object.keys(gymImportErgebnis.training);
    meldung.textContent = "Erkannt: " + p.A.name + " mit " + p.A.uebungen.length + " Übungen, " +
      p.B.name + " mit " + p.B.uebungen.length + " Übungen, " + tage.length +
      (tage.length === 1 ? " Trainingstag" : " Trainingstage") +
      (tage.length > 0 ? " (" + tage.map(punktDatum).join(", ") + ")" : "") +
      ". Schon gemachte Sätze in der App bleiben erhalten.";
    uebernehmen.classList.remove("versteckt");
  } catch (fehler) {
    meldung.textContent = "Das konnte ich nicht lesen. Bitte den ganzen Code ab „GYMPLAN1.“ einfügen.";
    uebernehmen.classList.add("versteckt");
  }
});

document.getElementById("gym-import-uebernehmen").addEventListener("click", function () {
  if (laden("gym-plan", null) && !confirm("Dein bisheriger Plan wird durch den importierten ersetzt. Fortfahren?")) return;
  speichereGymPlan(gymImportErgebnis.plan);

  const gym = laden("gym", {});
  for (const datum in gymImportErgebnis.training) {
    const neu = gymImportErgebnis.training[datum];
    const tag = gym[datum] || { einheit: neu.einheit, saetze: {} };
    tag.saetze = tag.saetze || {};
    tag.einheit = tag.einheit || neu.einheit;
    for (const id in neu.saetze) {
      const schonDa = (tag.saetze[id] || []).some(gymSatzGemacht);
      if (!schonDa) tag.saetze[id] = neu.saetze[id]; // Eigene Einträge in der App haben Vorrang
    }
    gym[datum] = tag;
  }
  speichern("gym", gym);

  // Importierte Trainingstage haken auch das Habit „Krafttraining“ ab
  for (const datum in gymImportErgebnis.training) {
    if (gymTrainiert(datum) && !habitTag(datum)["krafttraining"]) setzeHabit(datum, "krafttraining", "x");
  }

  document.getElementById("gym-import-meldung").textContent = "Fertig importiert";
  document.getElementById("gym-import-uebernehmen").classList.add("versteckt");
  document.getElementById("gym-import-text").value = "";
  zeigeHabits();
  zeigeGym();
  zeigeHeute();
});


// --- Fortschritt: Plan-Ring, Gesamtkurve, Linie pro Übung ---
// Für jede Übung: Kraftwert beim ersten Training = Startwert (0 %).
// Gesamtkurve: pro Trainingstag der Durchschnitt aller dort trainierten Übungen in % seit Start.

function gymFortschrittDaten() {
  const gym = laden("gym", {});
  const plan = ladeGymPlan();
  const verlauf = {};  // uebungId → [{ datum, wert }]
  const punkte = [];   // { datum, einheit, prozent }

  for (const datum of Object.keys(gym).sort()) {
    const tag = gym[datum];
    const prozente = [];
    let tagEinheit = null;
    for (const einheit of GYM_EINHEITEN) {
      for (const uebung of plan[einheit].uebungen) {
        const wert = besterWert((tag.saetze || {})[uebung.id], gymNurWdh(uebung));
        if (wert <= 0) continue;
        verlauf[uebung.id] = verlauf[uebung.id] || [];
        verlauf[uebung.id].push({ datum: datum, wert: wert });
        prozente.push((wert / verlauf[uebung.id][0].wert - 1) * 100);
        tagEinheit = tagEinheit || einheit;
      }
    }
    if (prozente.length > 0) {
      const schnitt = prozente.reduce(function (a, b) { return a + b; }, 0) / prozente.length;
      punkte.push({
        datum: datum,
        einheit: GYM_EINHEITEN.includes(tag.einheit) ? tag.einheit : tagEinheit,
        prozent: schnitt
      });
    }
  }
  return { verlauf: verlauf, punkte: punkte };
}

// Prozent schön: 12.34 → "+12 %", -3 → "−3 %"
function prozentText(p) {
  const r = Math.round(p);
  return (r > 0 ? "+" : r < 0 ? "−" : "±") + Math.abs(r) + " %";
}

const SVG_NS = "http://www.w3.org/2000/svg";

function svgElement(name, eigenschaften) {
  const element = document.createElementNS(SVG_NS, name);
  for (const schluessel in eigenschaften) element.setAttribute(schluessel, eigenschaften[schluessel]);
  return element;
}

// Der Plan-Ring: z. B. 5 von 12 Einheiten
function gymRing(anzahl, von) {
  const umfang = 2 * Math.PI * 40;
  const anteil = Math.min(anzahl, von) / von;
  const svg = svgElement("svg", { viewBox: "0 0 100 100", class: "gym-ring" });
  svg.append(
    svgElement("circle", { cx: 50, cy: 50, r: 40, class: "ring-spur" }),
    svgElement("circle", {
      cx: 50, cy: 50, r: 40, class: "ring-fuellung",
      "stroke-dasharray": umfang, "stroke-dashoffset": umfang * (1 - anteil),
      transform: "rotate(-90 50 50)"                   // Start oben statt rechts
    })
  );
  const zahl = svgElement("text", { x: 50, y: 56, class: "ring-zahl", "text-anchor": "middle" });
  zahl.textContent = anzahl + "/" + von;
  svg.append(zahl);
  return svg;
}

// Zeichnet die Gesamtkurve als SVG (selbst gezeichnet, ohne Bibliothek)
function gymKurve(punkte) {
  const breite = 320, hoehe = 140, rand = 28;
  const svg = svgElement("svg", { viewBox: "0 0 " + breite + " " + hoehe, class: "gym-kurve" });

  // y-Bereich: mindestens −5 % bis +5 %, damit eine flache Kurve nicht übertrieben wirkt
  const werte = punkte.map(function (p) { return p.prozent; });
  const oben = Math.max(5, ...werte), unten = Math.min(-5, ...werte);
  const x = function (i) {
    return punkte.length === 1 ? breite / 2 : rand + i * (breite - rand - 10) / (punkte.length - 1);
  };
  const y = function (p) { return 10 + (oben - p) / (oben - unten) * (hoehe - 30); };
  const text = function (inhalt, tx, ty) {
    const t = svgElement("text", { x: tx, y: ty, class: "achse" });
    t.textContent = inhalt;
    svg.append(t);
  };

  // Null-Linie = Startniveau, dazu Beschriftung oben und bei 0
  svg.append(svgElement("line", { x1: rand, y1: y(0), x2: breite - 4, y2: y(0), class: "nulllinie" }));
  text("0 %", 0, y(0) + 4);
  text(prozentText(oben), 0, y(oben) + 4);

  // Verbindungslinie und Punkte (Farbe je Einheit)
  svg.append(svgElement("polyline", {
    points: punkte.map(function (p, i) { return x(i) + "," + y(p.prozent); }).join(" "),
    class: "verlauf"
  }));
  punkte.forEach(function (p, i) {
    svg.append(svgElement("circle", { cx: x(i), cy: y(p.prozent), r: 4.5, class: "punkt " + p.einheit }));
  });

  // Datum unter erstem und letztem Punkt
  text(punktDatum(punkte[0].datum), x(0) - 14, hoehe - 4);
  if (punkte.length > 1) text(punktDatum(punkte[punkte.length - 1].datum), x(punkte.length - 1) - 30, hoehe - 4);
  return svg;
}

// Kleine Verlaufslinie einer Übung (ohne Achsen): werte = Kraftwerte pro Training
function gymLinie(werte) {
  const breite = 120, hoehe = 28;
  const svg = svgElement("svg", { viewBox: "0 0 " + breite + " " + hoehe, class: "gym-linie" });
  const kleinster = Math.min(...werte), groesster = Math.max(...werte);
  const x = function (i) { return werte.length === 1 ? breite / 2 : 6 + i * (breite - 12) / (werte.length - 1); };
  const y = function (w) { return groesster === kleinster ? hoehe / 2 : (hoehe - 5) - (w - kleinster) / (groesster - kleinster) * (hoehe - 10); };

  if (werte.length > 1) {
    svg.append(svgElement("polyline", {
      points: werte.map(function (w, i) { return x(i) + "," + y(w); }).join(" "),
      class: "linie"
    }));
  }
  svg.append(svgElement("circle", { cx: x(werte.length - 1), cy: y(werte[werte.length - 1]), r: 3, class: "linie-punkt" }));
  return svg;
}

function zeigeGymFortschritt() {
  const inhalt = document.getElementById("gym-fortschritt-inhalt");
  inhalt.innerHTML = "";
  const gym = laden("gym", {});
  const plan = ladeGymPlan();
  const daten = gymFortschrittDaten();

  // 1. Ring für die aktuelle Woche (Mo–So): x von <Ziel aus den Einstellungen> Einheiten
  const ziel = gymProWoche();
  const wochenStart = montagVon(heute());
  const wochenEnde = verschiebeTag(wochenStart, 6);
  const absolviert = Object.keys(gym).filter(function (d) {
    return d >= wochenStart && d <= wochenEnde && gymTrainiert(d);
  }).length;

  const ringZeile = document.createElement("div");
  ringZeile.className = "gym-ring-zeile";
  const ringText = document.createElement("div");
  const wocheText = document.createElement("strong");
  wocheText.textContent = "Diese Woche";
  const zeitraum = document.createElement("span");
  zeitraum.textContent = punktDatum(wochenStart) + " – " + punktDatum(wochenEnde);
  const zaehler = document.createElement("span");
  zaehler.textContent = absolviert + " von " + ziel + " Einheiten";
  // Alle Einheiten seit Beginn, ohne Begrenzung
  const gesamt = Object.keys(gym).filter(gymTrainiert).length;
  const gesamtZeile = document.createElement("span");
  gesamtZeile.textContent = "Insgesamt: " + gesamt + (gesamt === 1 ? " Einheit" : " Einheiten");
  ringText.append(wocheText, zeitraum, zaehler, gesamtZeile);
  ringZeile.append(gymRing(absolviert, ziel), ringText);
  inhalt.append(ringZeile);

  // Nach 4 Wochen: Erinnerung, den Plan zu überprüfen (bis du sie wegtippst)
  const blockNr = Math.max(0, Math.floor(tageZwischen(GYM_START, heute()) / (7 * GYM_BLOCK_WOCHEN)));
  const blockStart = verschiebeTag(GYM_START, blockNr * 7 * GYM_BLOCK_WOCHEN);
  const pruefDatum = verschiebeTag(blockStart, 7 * GYM_BLOCK_WOCHEN - 3); // Freitag der letzten Woche
  if (heute() >= pruefDatum && laden("gym-review-ok", -1) < blockNr) {
    const pruefen = document.createElement("p");
    pruefen.className = "frueherer-tag";
    pruefen.append(GYM_BLOCK_WOCHEN + " Wochen geschafft: Zeit, den Plan zu überprüfen (Plan bearbeiten). ");
    const erledigt = document.createElement("button");
    erledigt.textContent = "Erledigt";
    erledigt.addEventListener("click", function () {
      speichern("gym-review-ok", blockNr);
      zeigeGymFortschritt();
    });
    pruefen.append(erledigt);
    inhalt.append(pruefen);
  }

  if (daten.punkte.length === 0) {
    const leer = document.createElement("p");
    leer.className = "hinweis";
    leer.textContent = "Sobald du Sätze mit dem Haken bestätigt hast, siehst du hier deinen Fortschritt.";
    inhalt.append(leer);
    return;
  }

  // 2. Gesamtkurve
  const kopf = document.createElement("p");
  kopf.append("Gesamt (Ø aller Übungen): ");
  const zahl = document.createElement("strong");
  zahl.textContent = prozentText(daten.punkte[daten.punkte.length - 1].prozent);
  kopf.append(zahl, " seit Start");
  inhalt.append(kopf, gymKurve(daten.punkte));

  // 3. Eine kleine Linie pro Übung
  for (const einheit of GYM_EINHEITEN) {
    const uebungen = plan[einheit].uebungen.filter(function (u) { return daten.verlauf[u.id]; });
    if (uebungen.length === 0) continue;
    const titel = document.createElement("h3");
    titel.textContent = gymName(plan, einheit);
    inhalt.append(titel);

    for (const uebung of uebungen) {
      const werte = daten.verlauf[uebung.id].map(function (v) { return v.wert; });
      const prozent = (werte[werte.length - 1] / werte[0] - 1) * 100;
      const zeile = document.createElement("div");
      zeile.className = "gym-fortschritt-zeile";
      const name = document.createElement("span");
      name.textContent = uebung.name;
      const wert = document.createElement("span");
      wert.className = "wert" + (prozent < 0 ? " minus" : "");
      wert.textContent = werte.length > 1 ? prozentText(prozent) : "neu";
      zeile.append(name, gymLinie(werte), wert);
      inhalt.append(zeile);
    }
  }
}


// --- Verlauf: frühere Trainings, neuestes zuerst ---
// Jeder Tag ist aufklappbar und zeigt die Sätze. „Diesen Tag öffnen“ springt
// mit der Datumsleiste dorthin, z. B. um etwas nachzutragen.
// Heute steht nicht drin – das siehst du ja oben.

function zeigeGymVerlauf() {
  const inhalt = document.getElementById("gym-verlauf-inhalt");
  inhalt.innerHTML = "";
  const gym = laden("gym", {});
  const plan = ladeGymPlan();

  // Alle Übungen aller Einheiten, damit wir zu einer id den Namen finden
  const alleUebungen = [];
  for (const einheit of GYM_EINHEITEN) alleUebungen.push(...plan[einheit].uebungen);

  const tage = Object.keys(gym)
    .filter(function (d) { return d !== heute() && gymTrainiert(d); })
    .sort()
    .reverse();

  if (tage.length === 0) {
    const leer = document.createElement("p");
    leer.className = "hinweis";
    leer.textContent = "Noch keine früheren Trainings.";
    inhalt.append(leer);
    return;
  }

  for (const datum of tage) {
    const tag = gym[datum];
    const block = document.createElement("details");
    const ueberschrift = document.createElement("summary");
    const einheit = GYM_EINHEITEN.includes(tag.einheit) ? tag.einheit : "A";
    ueberschrift.textContent = tagesName(datum) + " · " + gymName(plan, einheit);
    block.append(ueberschrift);

    // Eine Zeile pro Übung (gelöschte Übungen fallen raus, wie im Fortschritt)
    for (const uebung of alleUebungen) {
      const saetze = ((tag.saetze || {})[uebung.id] || []).filter(gymSatzGemacht);
      const abgehakt = (tag.haken || {})[uebung.id];
      if (saetze.length === 0 && !abgehakt) continue;

      const zeile = document.createElement("div");
      zeile.className = "gym-verlauf-zeile";
      const name = document.createElement("span");
      name.textContent = uebung.name;
      const werte = document.createElement("span");
      werte.className = "hinweis";
      werte.textContent = abgehakt
        ? "erledigt"
        : saetze.map(function (s) { return satzText(s, gymNurWdh(uebung)); }).join(" · ");
      zeile.append(name, werte);
      block.append(zeile);
    }

    const oeffnen = document.createElement("button");
    oeffnen.type = "button";
    oeffnen.className = "nebenknopf bearbeiten-knopf";
    oeffnen.textContent = "Diesen Tag öffnen";
    oeffnen.addEventListener("click", function () {
      waehleTag(datum);
      window.scrollTo(0, 0);
    });
    block.append(oeffnen);
    inhalt.append(block);
  }
}

// Beim Aufklappen neu aufbauen, damit gerade Nachgetragenes schon drinsteht
document.getElementById("gym-verlauf").addEventListener("toggle", function () {
  if (this.open) zeigeGymVerlauf();
});


// ===== Einstellungen =====
// Gespeichert unter "einstellungen", z. B. { gymProWoche: 3, gymSplit: 2, gymSaetze: 3 }
// Was dort nicht steht, hat den Standardwert.

// Die Bereiche unten in der Leiste („Heute“ ist immer da)
const REITER = [
  { id: "habits", name: "Habits" },
  { id: "tagebuch", name: "Tagebuch (mit Affirmationen)" },
  { id: "body", name: "Body" },
  { id: "gym", name: "Gym" }
];

// Die Kästen auf der Startseite. „reiter“: gehört zu diesem Bereich – ist der aus,
// verschwindet auch der Kasten (er würde sonst ins Leere führen).
const KAESTEN = [
  { id: "mail", name: "Aus der Mail (Termine, Wetter)", reiter: null },
  { id: "koerper", name: "Body (Garmin)", reiter: "body" },
  { id: "routine", name: "Morgenroutine-Challenge", reiter: "habits" },
  { id: "affirmationen", name: "Affirmationen", reiter: "tagebuch" },
  { id: "habits", name: "Habits", reiter: "habits" },
  { id: "training", name: "Training", reiter: "gym" },
  { id: "tagebuch", name: "Tagebuch", reiter: "tagebuch" },
  { id: "sport", name: "Sport diese Woche", reiter: "habits" },
  { id: "schlaf", name: "Schlafenszeit (ab 17 Uhr)", reiter: null },
  { id: "wochenrueckblick", name: "Wochenrückblick", reiter: null }
];

function ladeEinstellungen() {
  const e = laden("einstellungen", {});
  return {
    reiter: e.reiter || {},
    kaesten: e.kaesten || {},
    gymProWoche: e.gymProWoche || 3,
    gymSplit: [1, 2, 3].includes(e.gymSplit) ? e.gymSplit : 2,  // 1 = Ganzkörper, 2 = A/B, 3 = A/B/C
    gymSaetze: e.gymSaetze || 2,
    gymPause: typeof e.gymPause === "number" ? e.gymPause : 90   // Sekunden, 0 = aus
  };
}

// Ändert eine einzelne Einstellung, z. B. speichereEinstellung("reiter", "gym", false)
function speichereEinstellung(gruppe, id, wert) {
  const e = ladeEinstellungen();
  e[gruppe][id] = wert;
  speichern("einstellungen", e);
}

// Ist ein Bereich eingeschaltet?
function reiterAn(id) {
  return ladeEinstellungen().reiter[id] !== false;
}

// Wird ein Kasten auf der Startseite gezeigt? (eigener Schalter und sein Bereich an)
function kastenAn(id) {
  const kasten = KAESTEN.find(function (k) { return k.id === id; });
  if (ladeEinstellungen().kaesten[id] === false) return false;
  return !kasten.reiter || reiterAn(kasten.reiter);
}

// Blendet die Knöpfe unten in der Leiste passend ein und aus
function wendeReiterAn() {
  for (const knopf of document.querySelectorAll("nav button")) {
    const bereich = knopf.dataset.bereich;
    knopf.classList.toggle("versteckt", bereich !== "heute" && !reiterAn(bereich));
  }
  bewegePille(false); // die Knöpfe sind gerückt
}

// Baut eine Zeile mit Text und Schalter (Checkbox)
function schalterZeile(text, an, gesperrt, beiAenderung) {
  const zeile = document.createElement("label");
  zeile.className = "einstellung-zeile" + (gesperrt ? " gesperrt" : "");
  const beschriftung = document.createElement("span");
  beschriftung.textContent = text;
  const schalter = document.createElement("input");
  schalter.type = "checkbox";
  schalter.className = "schalter";
  schalter.checked = an;
  schalter.disabled = gesperrt;
  schalter.addEventListener("change", function () { beiAenderung(schalter.checked); });
  zeile.append(beschriftung, schalter);
  return zeile;
}

function gymPause() {
  return ladeEinstellungen().gymPause;
}

function gymProWoche() {
  return ladeEinstellungen().gymProWoche;
}

function gymSaetze() {
  return ladeEinstellungen().gymSaetze;
}

function gymSplit() {
  return ladeEinstellungen().gymSplit;
}

function zeigeEinstellungen() {
  const e = ladeEinstellungen();
  zeigeAppVersion();
  zeigeAutoStatus();

  // Bereiche
  const reiterListe = document.getElementById("einstellungen-reiter");
  reiterListe.innerHTML = "";
  for (const reiter of REITER) {
    reiterListe.append(schalterZeile(reiter.name, reiterAn(reiter.id), false, function (an) {
      speichereEinstellung("reiter", reiter.id, an);
      wendeReiterAn();
      zeigeEinstellungen(); // Kästen des Bereichs sperren bzw. freigeben
    }));
  }

  // Kästen der Startseite (gesperrt, wenn ihr Bereich aus ist)
  const kaestenListe = document.getElementById("einstellungen-kaesten");
  kaestenListe.innerHTML = "";
  for (const kasten of KAESTEN) {
    const bereichAus = kasten.reiter && !reiterAn(kasten.reiter);
    const text = kasten.name + (bereichAus ? " (Bereich ist aus)" : "");
    kaestenListe.append(schalterZeile(text, e.kaesten[kasten.id] !== false, bereichAus, function (an) {
      speichereEinstellung("kaesten", kasten.id, an);
    }));
  }

  document.getElementById("einstellungen-gym-ziel").value = e.gymProWoche;
  document.getElementById("einstellungen-gym-saetze").value = e.gymSaetze;
  document.getElementById("einstellungen-gym-pause").value = e.gymPause;

  // Split: Ganzkörper, 2er- oder 3er-Split
  const splitLeiste = document.getElementById("einstellungen-gym-split");
  splitLeiste.innerHTML = "";
  const splitNamen = { 1: "Ganzkörper", 2: "2er-Split", 3: "3er-Split" };
  for (const anzahl of [1, 2, 3]) {
    const knopf = document.createElement("button");
    knopf.type = "button";
    knopf.textContent = splitNamen[anzahl];
    knopf.classList.toggle("aktiv", anzahl === e.gymSplit);
    knopf.addEventListener("click", function () {
      const einst = ladeEinstellungen();
      einst.gymSplit = anzahl;
      speichern("einstellungen", einst);
      gymAnsicht = null;
      gymEditId = null;
      zeigeEinstellungen();
      zeigeGym();
      zeigeHeute();
    });
    splitLeiste.append(knopf);
  }
  document.getElementById("einstellungen-gym-split-hinweis").textContent = e.gymSplit === 1
    ? "Ein Training, das du immer wiederholst."
    : "Die Einheiten kommen der Reihe nach dran (" + GYM_EINHEITEN.slice(0, e.gymSplit).join(", ") +
      ", dann wieder von vorn). Nicht genutzte Einheiten bleiben gespeichert.";
}

document.getElementById("einstellungen-gym-ziel").addEventListener("change", function () {
  const ziel = Math.min(7, Math.max(1, Math.round(Number(this.value) || 3)));
  this.value = ziel;
  const e = ladeEinstellungen();
  e.gymProWoche = ziel;
  speichern("einstellungen", e);
  zeigeGymFortschritt();
  zeigeHeute();
});

document.getElementById("einstellungen-gym-saetze").addEventListener("change", function () {
  const saetze = Math.min(6, Math.max(1, Math.round(Number(this.value) || 2)));
  this.value = saetze;
  const e = ladeEinstellungen();
  e.gymSaetze = saetze;
  speichern("einstellungen", e);
  zeigeGym();
});

document.getElementById("einstellungen-gym-pause").addEventListener("change", function () {
  // Leeres Feld = Standard 90; 0 schaltet den Timer aus; höchstens 10 Minuten
  const zahl = this.value === "" ? 90 : Math.round(Number(this.value) || 0);
  const pause = Math.min(600, Math.max(0, zahl));
  this.value = pause;
  const e = ladeEinstellungen();
  e.gymPause = pause;
  speichern("einstellungen", e);
});

// Ein Knopf, zwei Aufgaben: Zahnrad öffnet, Haken schließt
document.getElementById("einstellungen-knopf").addEventListener("click", function () {
  zeigeBereich(this.classList.contains("fertig") ? "heute" : "einstellungen");
});

// Wie beim Klimmzug steuert EINE Zahl alles: x = 0 heißt zu, x = 1 heißt offen.
// Sie hängt an einer Feder (federSchritt aus bewegung.js): sanft anfahren, sanft ankommen,
// und wenn man mittendrin nochmal tippt, dreht sie weich um.
const rollen = { x: 0, v: 0, ziel: 0, zeit: 0.55 };
let rollenBild = null;  // das nächste Einzelbild
let rollenZeit = 0;
let rollenStart = null; // Ort des Zahnrad-Knopfs: dort kommt das Blatt heraus

// offen = true: ausrollen, false: wieder einrollen
function rolleEinstellungen(offen) {
  const blatt = document.getElementById("einstellungen");
  const knopf = document.getElementById("einstellungen-knopf");

  knopf.classList.toggle("fertig", offen);
  knopf.title = offen ? "Fertig" : "Einstellungen";
  knopf.setAttribute("aria-label", knopf.title);
  if (rollen.ziel === (offen ? 1 : 0)) return;

  rollen.ziel = offen ? 1 : 0;
  rollen.zeit = offen ? 0.55 : 0.42; // Sekunden: zu geht etwas flotter
  blatt.classList.toggle("offen", offen);
  blatt.style.pointerEvents = offen ? "" : "none"; // beim Einrollen trifft Tippen schon „Heute“
  if (offen) {
    rollenStart = knopf.getBoundingClientRect();
    blatt.classList.remove("versteckt");
    blatt.scrollTop = 0;
    zeichneRollen();
  }
  if (rollenBild === null) {
    rollenZeit = performance.now();
    rollenBild = requestAnimationFrame(laufeRollen);
  }
}

function laufeRollen(jetzt) {
  const dt = Math.min(0.05, Math.max(0, (jetzt - rollenZeit) / 1000));
  rollenZeit = jetzt;
  federSchritt(rollen, dt);
  const ruht = Math.abs(rollen.x - rollen.ziel) < 0.002 && Math.abs(rollen.v) < 0.05;
  if (ruht) { rollen.x = rollen.ziel; rollen.v = 0; }
  zeichneRollen();
  rollenBild = ruht ? null : requestAnimationFrame(laufeRollen);
}

// Setzt Blatt, Zahnrad und Haken passend zum aktuellen Wert
function zeichneRollen() {
  const blatt = document.getElementById("einstellungen");
  const knopf = document.getElementById("einstellungen-knopf");
  const p = Math.min(1, Math.max(0, rollen.x));
  const rest = 1 - p;

  // Das Zahnrad rollt mit und verblasst, der Haken dreht sich herein
  const zahnrad = knopf.querySelector(".zahnrad");
  const haken = knopf.querySelector(".haken");
  zahnrad.style.transform = "rotate(" + 180 * p + "deg) scale(" + (1 - 0.4 * p) + ")";
  zahnrad.style.opacity = Math.max(0, 1 - 1.6 * p);
  haken.style.transform = "rotate(" + -90 * rest + "deg) scale(" + (0.6 + 0.4 * p) + ")";
  haken.style.opacity = Math.max(0, 1.6 * p - 0.6);

  // „Heute“ dahinter tritt zurück, solange sich das Blatt bewegt
  const ruht = (p === 1 && rollen.ziel === 1) || (p === 0 && rollen.ziel === 0);
  document.getElementById("heute").style.opacity = ruht ? "" : 1 - 0.65 * p;

  // Ganz offen oder ganz zu: alle Zwischenwerte wieder wegnehmen
  if (ruht) {
    blatt.removeAttribute("style");
    if (p === 0) blatt.classList.add("versteckt");
    return;
  }

  // Das Blatt wächst aus dem runden Knopf heraus, bis es den Bildschirm füllt
  const k = rollenStart;
  const breite = document.documentElement.clientWidth;
  const hoehe = blatt.offsetHeight;
  blatt.style.clipPath = "inset(" +
    k.top * rest + "px " +
    (breite - k.right) * rest + "px " +
    (hoehe - k.bottom) * rest + "px " +
    k.left * rest + "px round " + 44 * Math.min(1, rest * 2.5) + "px)";
  blatt.style.transformOrigin = (k.left + k.width / 2) + "px " + (k.top + k.height / 2) + "px";
  blatt.style.transform = "scale(" + (0.92 + 0.08 * p) + ")";
  blatt.style.opacity = Math.min(1, p * 4);
  // unterwegs etwas heller, damit man die Form sieht
  blatt.style.background =
    "color-mix(in srgb, var(--flaeche-hell) " + Math.min(100, 220 * rest) + "%, var(--hintergrund))";
}


// ===== Startseite „Heute“ =====

// Baut einen Kasten mit Überschrift, Text und (falls vorhanden) einer Liste.
// Ein Tipp auf den Kasten öffnet den passenden Bereich.
function heuteKasten(titel, text, eintraege, zielBereich, fertig) {
  const kasten = document.createElement("button");
  kasten.className = "heute-kasten";
  if (fertig) {
    kasten.classList.add("fertig");
  }

  const ueberschrift = document.createElement("strong");
  ueberschrift.textContent = (fertig ? "✅ " : "⏳ ") + titel;
  const beschreibung = document.createElement("span");
  beschreibung.textContent = text;
  kasten.append(ueberschrift, beschreibung, eintragsListe(eintraege));

  kasten.addEventListener("click", function () {
    zeigeBereich(zielBereich);
  });
  return kasten;
}

// --- Hilfen für Wochen ---

// Wochentag als Zahl: Montag = 0 … Sonntag = 6
function wochentag(datum) {
  return (new Date(datum + "T00:00").getDay() + 6) % 7; // getDay() zählt ab Sonntag = 0
}

// Der Montag der Woche, in der das Datum liegt
function montagVon(datum) {
  return verschiebeTag(datum, -wochentag(datum));
}

// Kalenderwoche nach deutscher Zählung (ISO): Woche 1 enthält den ersten Donnerstag des Jahres
function kalenderwoche(datum) {
  const donnerstag = new Date(verschiebeTag(montagVon(datum), 3) + "T00:00");
  const jahresanfang = new Date(donnerstag.getFullYear(), 0, 1);
  // Erst auf ganze Tage runden (wegen Sommerzeit fehlt sonst eine Stunde), dann Wochen zählen
  const tage = Math.round((donnerstag - jahresanfang) / 86400000);
  return Math.floor(tage / 7) + 1;
}

// Wie oft wurde ein Habit von „von“ bis „bis“ (je einschließlich) voll erledigt (x)?
function zaehleHabit(id, von, bis) {
  const alleTage = laden("habits-tage", {});
  let anzahl = 0;
  for (let datum = von; datum <= bis; datum = verschiebeTag(datum, 1)) {
    if (alleTage[datum] && alleTage[datum][id] === "x") anzahl++;
  }
  return anzahl;
}


// --- Morgenroutine-Challenge ---
const ROUTINE_START = "2026-10-16";
const ROUTINE_TAGE = 14;
const ROUTINE_HABITS = ["aufstehen", "affirmationen", "fruehstueck", "lernen"];

function morgenroutineKasten(tagHabits) {
  // Welcher Tag der Challenge ist heute? (1 bis 14, sonst kein Kasten)
  const tagNr = Math.round((new Date(heute() + "T00:00") - new Date(ROUTINE_START + "T00:00")) / 86400000) + 1;
  if (tagNr < 1 || tagNr > ROUTINE_TAGE) return null;

  const habits = ladeHabits();
  const offen = ROUTINE_HABITS
    .filter(function (id) { return tagHabits[id] !== "x"; })
    .map(function (id) {
      const habit = habits.find(function (h) { return h.id === id; });
      return habit ? habit.name : id;
    });
  if (tagNr === ROUTINE_TAGE) {
    offen.push("Letzter Tag – kurzer Rückblick: Was behältst du bei?");
  }

  return heuteKasten(
    "Morgenroutine – Tag " + tagNr + "/" + ROUTINE_TAGE,
    offen.length === 0 ? "Alles geschafft" : "Aufstehen 8:00 · Affirmationen · Frühstück · 1 h Lernen",
    offen,
    "habits",
    offen.length === 0
  );
}


// --- Wochenziele Sport ---
// Mobility = Habit „Dehnen/Haltung“. Gezählt werden nur volle Häkchen (✓), nicht ½.
const SPORTZIELE = [
  { id: "laufen", name: "Laufen", soll: 2 },
  { id: "krafttraining", name: "Kraft", soll: 1 },
  { id: "dehnen", name: "Mobility", soll: 2 }
];

// Stand der Sportziele in einer Woche bis zu einem Tag, z. B. [{ name, soll, ist }]
function sportStand(montag, bis) {
  return SPORTZIELE.map(function (ziel) {
    return { name: ziel.name, soll: ziel.soll, ist: zaehleHabit(ziel.id, montag, bis) };
  });
}

function sportKasten() {
  const stand = sportStand(montagVon(heute()), heute());
  const tageUebrig = 7 - wochentag(heute()); // heute mitgezählt, bis Sonntag

  let zeile = stand.map(function (z) {
    return z.name + " " + z.ist + "/" + z.soll + (z.ist >= z.soll ? " (erfüllt)" : "");
  }).join(" · ");

  // Gelaufene Kilometer dieser Woche laut Strava (aus dem neuesten Mail-Code)
  const code = neuesterAppCode();
  if (code && code.strava) {
    const km = code.strava
      .filter(function (e) { return e.typ === "laufen" && e.datum >= montagVon(heute()); })
      .reduce(function (summe, e) { return summe + (e.km || 0); }, 0);
    if (km > 0) zeile += " · " + deutscheZahl(Math.round(km * 10) / 10) + " km (Strava)";
  }

  const hinweise = [];
  for (const z of stand) {
    const offen = z.soll - z.ist;
    if (offen > 0) {
      const text = "Noch " + offen + "× " + z.name + " offen, " +
        tageUebrig + (tageUebrig === 1 ? " Tag" : " Tage") + " übrig";
      hinweise.push(offen >= tageUebrig ? "Achtung: " + text : text);
    }
  }

  return heuteKasten("Sport diese Woche", zeile, hinweise, "habits", hinweise.length === 0);
}


// --- Schlafenszeit ---
// Licht aus = Wecker − 8 Stunden, auf 15 Minuten gerundet. Wird ab 17 Uhr angezeigt.
function lichtAus(wecker) {
  const teile = wecker.split(":");
  let minuten = Number(teile[0]) * 60 + Number(teile[1]) - 8 * 60;
  minuten = Math.round(minuten / 15) * 15;
  minuten = (minuten + 24 * 60) % (24 * 60); // über Mitternacht zurückrechnen
  return String(Math.floor(minuten / 60)).padStart(2, "0") + ":" + String(minuten % 60).padStart(2, "0");
}

function schlafKasten() {
  if (new Date().getHours() < 17) return null;
  const wecker = laden("wecker", "08:00");

  // Kein Knopf wie die anderen Kästen, weil ein Eingabefeld drin ist
  const kasten = document.createElement("div");
  kasten.className = "heute-kasten neutral";

  const ueberschrift = document.createElement("strong");
  ueberschrift.textContent = "😴 Schlafenszeit";
  const text = document.createElement("span");
  text.textContent = "Licht aus um ca. " + lichtAus(wecker) + " (Wecker ";

  const weckerFeld = document.createElement("input");
  weckerFeld.type = "time";
  weckerFeld.value = wecker;
  weckerFeld.addEventListener("change", function () {
    if (weckerFeld.value) {
      speichern("wecker", weckerFeld.value);
      zeigeHeute();
    }
  });

  kasten.append(ueberschrift, text, weckerFeld, ")");
  return kasten;
}


// --- Wochenrückblick ---
let rueckblickMontag = montagVon(heute());

function zeigeWochenrueckblick() {
  const inhalt = document.getElementById("wochenrueckblick-inhalt");
  inhalt.innerHTML = "";
  const montag = rueckblickMontag;
  const sonntag = verschiebeTag(montag, 6);
  const bis = sonntag < heute() ? sonntag : heute(); // laufende Woche nur bis heute
  const vorbei = sonntag <= heute();                 // ab Sonntag gilt die Woche als „abgeschlossen“

  // Kopfzeile: ‹ KW 42 · 12.10.–18.10. ›
  const kurz = function (d) { return d.slice(8, 10) + "." + d.slice(5, 7) + "."; };
  document.getElementById("woche-anzeige").textContent =
    "KW " + kalenderwoche(montag) + " · " + kurz(montag) + "–" + kurz(sonntag);
  document.getElementById("woche-vor").disabled = montag === montagVon(heute());

  // Sportziele
  const sportTitel = document.createElement("h3");
  sportTitel.textContent = "Sportziele";
  const sport = sportStand(montag, bis).map(function (z) {
    const zustand = z.ist >= z.soll ? "erfüllt" : (vorbei ? "verfehlt" : "offen");
    return z.name + ": " + z.ist + "/" + z.soll + " – " + zustand;
  });
  inhalt.append(sportTitel, eintragsListe(sport.concat(sportKmZeilen(montag, bis))));

  // Körper: Ø Schlaf, HRV, Ruhepuls gegenüber der Vorwoche (aus dem Garmin-Verlauf)
  const koerper = koerperWocheZeilen(montag, bis);
  if (koerper.length > 0) {
    const koerperTitel = document.createElement("h3");
    koerperTitel.textContent = "Körper";
    inhalt.append(koerperTitel, eintragsListe(koerper));
  }

  // Happy-Rating: Durchschnitt dieser Woche und der Vorwoche
  const happy = laden("happy", {});
  const schnitt = function (von, bisTag) {
    const werte = [];
    for (let d = von; d <= bisTag; d = verschiebeTag(d, 1)) {
      if (happy[d] !== undefined) werte.push(happy[d]);
    }
    if (werte.length === 0) return null;
    const summe = werte.reduce(function (a, b) { return a + b; }, 0);
    return Math.round(summe / werte.length * 10) / 10; // auf eine Nachkommastelle
  };
  const diese = schnitt(montag, bis);
  const vorher = schnitt(verschiebeTag(montag, -7), verschiebeTag(montag, -1));
  const happyTitel = document.createElement("h3");
  happyTitel.textContent = "Happy-Rating";
  const happyText = document.createElement("p");
  happyText.textContent = diese === null
    ? "Diese Woche noch keine Bewertung."
    : "Durchschnitt " + deutscheZahl(diese) +
      (vorher === null ? "" : " (Vorwoche " + deutscheZahl(vorher) + ")");
  inhalt.append(happyTitel, happyText);

  // Habits: wie oft geschafft?
  const tageGesamt = Math.round((new Date(bis + "T00:00") - new Date(montag + "T00:00")) / 86400000) + 1;
  const habitsTitel = document.createElement("h3");
  habitsTitel.textContent = "Habits (" + tageGesamt + (tageGesamt === 1 ? " Tag)" : " Tage)");
  const alleTage = laden("habits-tage", {});
  const habitZeilen = ladeHabits().map(function (h) {
    let halb = 0;
    for (let d = montag; d <= bis; d = verschiebeTag(d, 1)) {
      if (alleTage[d] && alleTage[d][h.id] === "/") halb++;
    }
    return h.name + ": " + zaehleHabit(h.id, montag, bis) + "/" + tageGesamt +
      (halb > 0 ? " (+" + halb + "× ½)" : "");
  });
  inhalt.append(habitsTitel, eintragsListe(habitZeilen));

  // Reflexion: pro Woche gespeichert
  const reflexionTitel = document.createElement("h3");
  reflexionTitel.textContent = "Was behalte ich bei? Was ändere ich?";
  const feld = document.createElement("textarea");
  feld.rows = 4;
  feld.value = laden("wochen-reflexion", {})[montag] || "";
  feld.addEventListener("input", function () {
    const alle = laden("wochen-reflexion", {});
    alle[montag] = feld.value;
    speichern("wochen-reflexion", alle);
  });
  inhalt.append(reflexionTitel, feld);
}

// Kilometer dieser Woche und der Vorwoche, dazu die längste Einheit (Strava und Garmin abgeglichen)
function sportKmZeilen(montag, bis) {
  const code = neuesterAppCode();
  const auto = laden("mail-daten", {}).auto;
  // Die automatische Datei kennt auch die Vorwoche, darum bevorzugt
  const einheiten = (auto && auto.strava) || (code && code.strava) || [];
  const inWoche = function (von, bisTag) {
    return einheiten.filter(function (e) { return e.datum >= von && e.datum <= bisTag; });
  };
  const diese = inWoche(montag, bis);
  const vorher = inWoche(verschiebeTag(montag, -7), verschiebeTag(montag, -1));
  if (diese.length === 0 && vorher.length === 0) return [];

  const km = function (liste) {
    return Math.round(liste.reduce(function (summe, e) { return summe + (e.km || 0); }, 0) * 10) / 10;
  };
  const minuten = diese.reduce(function (summe, e) { return summe + (e.minuten || 0); }, 0);
  const zeilen = ["Gesamt: " + deutscheZahl(km(diese)) + " km · " + Math.floor(minuten / 60) + " h " + (minuten % 60) + " min" +
    (vorher.length > 0 ? " (Vorwoche " + deutscheZahl(km(vorher)) + " km)" : "")];
  const laengste = diese.slice().sort(function (a, b) { return (b.minuten || 0) - (a.minuten || 0); })[0];
  if (laengste) {
    zeilen.push("Längste Einheit: " + laengste.typ + ", " + laengste.minuten + " min" +
      (laengste.km ? ", " + deutscheZahl(laengste.km) + " km" : "") + " (" + kurzesDatum(laengste.datum) + ")");
  }
  return zeilen;
}

// Wochenschnitte aus dem Garmin-Verlauf, mit Vorwoche zum Vergleich
function koerperWocheZeilen(montag, bis) {
  const auto = laden("mail-daten", {}).auto;
  const verlauf = (auto && auto.verlauf) || [];
  const schnittVon = function (feld, von, bisTag) {
    const werte = verlauf
      .filter(function (t) { return t.datum >= von && t.datum <= bisTag && typeof t[feld] === "number"; })
      .map(function (t) { return t[feld]; });
    if (werte.length === 0) return null;
    return werte.reduce(function (a, b) { return a + b; }, 0) / werte.length;
  };
  const zeilen = [];
  const felder = [["schlaf_h", "Schlaf", " h", 1], ["hrv_nacht_ms", "HRV", " ms", 0], ["ruhepuls", "Ruhepuls", "", 0]];
  for (const [feld, name, einheit, stellen] of felder) {
    const diese = schnittVon(feld, montag, bis);
    if (diese === null) continue;
    const vorher = schnittVon(feld, verschiebeTag(montag, -7), verschiebeTag(montag, -1));
    zeilen.push("Ø " + name + " " + zahlText(diese, stellen) + einheit +
      (vorher === null ? "" : " (Vorwoche " + zahlText(vorher, stellen) + einheit + ")"));
  }
  return zeilen;
}

document.getElementById("woche-zurueck").addEventListener("click", function () {
  rueckblickMontag = verschiebeTag(rueckblickMontag, -7);
  zeigeWochenrueckblick();
});
document.getElementById("woche-vor").addEventListener("click", function () {
  rueckblickMontag = verschiebeTag(rueckblickMontag, 7);
  zeigeWochenrueckblick();
});


// --- App-Code aus der Mail ---
// Die Morgen- und Abend-Mail enthalten eine Zeile „TAGESAPP1.…“. Dahinter steckt
// JSON (Termine, Wetter, Geburtstage, Antwort-Mails, Strava, Wecker), verpackt in
// Base64 – einer Schreibweise nur aus Buchstaben, Zahlen, - und _, damit es eine
// einzige Zeile ohne Leerzeichen ist. Gespeichert wird nur auf diesem Gerät.
// Das genaue Format steht in APP-CODE.md.

// Base64url → normales Base64 → Bytes → Text (UTF-8, damit Umlaute stimmen) → JSON
function entpacke(code) {
  let base64 = code.replace(/-/g, "+").replace(/_/g, "/");
  while (base64.length % 4 !== 0) base64 += "=";
  const zeichen = atob(base64);
  const bytes = Uint8Array.from(zeichen, function (z) { return z.charCodeAt(0); });
  return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
}

// Liest eine Code-Zeile mit dem Anfang „praefix“ (z. B. "TAGESAPP1.") aus einem Text.
// Gibt das JSON-Objekt dahinter zurück oder wirft einen Fehler.
function leseCode(text, praefix) {
  // Unsichtbare Zeichen entfernen, die Mail-Apps in lange Wörter einbauen
  // (weiches Trennzeichen, Null-Breite-Leerzeichen u. Ä.)
  text = text.replace(/[­​-‍⁠﻿]/g, "").replace(/ /g, " ");
  const start = text.indexOf(praefix);
  if (start === -1) throw new Error("Kein Code gefunden");

  // Manche Mail-Apps brechen lange Zeilen um. Darum sammeln wir den Code-Anfang und
  // die direkt folgenden Zeilen, die nur aus Code-Zeichen bestehen …
  const zeilen = text.slice(start + praefix.length).split(/\r?\n/);
  const stuecke = [];
  for (const zeile of zeilen) {
    const teil = zeile.trim();
    if (!/^[A-Za-z0-9_-]+$/.test(teil)) {
      if (stuecke.length === 0) stuecke.push(teil.match(/^[A-Za-z0-9_-]*/)[0]);
      break;
    }
    stuecke.push(teil);
  }

  // … und probieren dann von der längsten Variante abwärts, welche sich entpacken lässt.
  // So stört es nicht, wenn direkt darunter z. B. ein einzelnes Wort steht.
  for (let anzahl = stuecke.length; anzahl >= 1; anzahl--) {
    try {
      return entpacke(stuecke.slice(0, anzahl).join(""));
    } catch (fehler) {
      continue; // passt nicht – eine Zeile weniger probieren
    }
  }
  throw new Error("Code beschädigt");
}

// Liest den App-Code der Morgen-/Abend-Mail
function leseAppCode(text) {
  const daten = leseCode(text, "TAGESAPP1.");
  if (daten.v !== 1 || (daten.art !== "morgen" && daten.art !== "abend")) {
    throw new Error("Unbekannte Code-Version");
  }
  return daten;
}

// Welches Habit hakt eine Strava-Einheit ab?
const STRAVA_HABIT = { laufen: "laufen", kraft: "krafttraining", schwimmen: "schwimmen" };

// Speichert den Code und übernimmt Strava-Einheiten und Weckzeit
function uebernehmeAppCode(daten) {
  const mail = laden("mail-daten", {});
  mail[daten.art] = daten;
  speichern("mail-daten", mail);

  hakeEinheitenAb(daten.strava);

  // Abends bringt die Mail die passende Weckzeit für morgen mit
  if (daten.art === "abend" && daten.wecker) {
    speichern("wecker", daten.wecker);
  }
}

// Strava/Garmin: Habit für den Tag abhaken – aber nie etwas überschreiben, was du selbst eingetragen hast
function hakeEinheitenAb(einheiten) {
  const alleTage = laden("habits-tage", {});
  for (const einheit of einheiten || []) {
    const id = STRAVA_HABIT[einheit.typ];
    if (!id || einheit.datum > heute()) continue;
    alleTage[einheit.datum] = alleTage[einheit.datum] || {};
    if (!alleTage[einheit.datum][id]) {
      alleTage[einheit.datum][id] = "x";
    }
  }
  speichern("habits-tage", alleTage);
}

// Der neueste Code (morgens oder abends), z. B. für die Strava-Kilometer
function neuesterAppCode() {
  const mail = laden("mail-daten", {});
  const codes = [mail.morgen, mail.abend, mail.auto].filter(Boolean);
  codes.sort(function (a, b) { return a.erstellt < b.erstellt ? 1 : -1; });
  return codes[0] || null;
}

// "2026-10-18" → "Sa., 18.10."
function kurzesDatum(datum) {
  return new Date(datum + "T00:00").toLocaleDateString("de-DE", {
    weekday: "short", day: "2-digit", month: "2-digit"
  });
}

// Ein Kasten nur zum Lesen (kein Knopf)
function infoKasten(titel, text, eintraege) {
  const kasten = document.createElement("div");
  kasten.className = "heute-kasten neutral";
  const ueberschrift = document.createElement("strong");
  ueberschrift.textContent = titel;
  const beschreibung = document.createElement("span");
  beschreibung.textContent = text;
  kasten.append(ueberschrift, beschreibung, eintragsListe(eintraege));
  return kasten;
}

function wetterText(wetter) {
  if (!wetter) return "";
  return wetter.ort + ": " + wetter.min + "–" + wetter.max + " °C · Regen " + wetter.regen + " %";
}

function terminZeilen(termine) {
  return (termine || []).map(function (t) {
    const zeit = t.start ? t.start + (t.ende ? "–" + t.ende : "") + " " : "Ganztägig: ";
    let warnung = "";
    if (t.ueberschneidung) warnung = "Achtung: Überschneidung – ";
    else if (t.knapp) warnung = "Knapp (unter 15 min bis zum nächsten): ";
    return warnung + zeit + t.titel;
  });
}

// Kasten „Heute laut Mail“ (Morgen-Code von heute)
function mailHeuteKasten() {
  const code = laden("mail-daten", {}).morgen;
  if (!code || code.fuer !== heute()) return null;

  // Zuerst die bis zu drei wichtigsten Punkte des Tages, dann alle Termine
  const zeilen = (code.wichtig || []).map(function (w) { return "Wichtig: " + w; });
  zeilen.push(...terminZeilen(code.termine));
  for (const m of code.antwortMails || []) {
    zeilen.push("Antworten: " + m.von + " – " + m.betreff);
  }
  for (const g of code.geburtstage || []) {
    zeilen.push("Geburtstag " + kurzesDatum(g.datum) + ": " + g.name);
  }
  if (zeilen.length === 0) zeilen.push("Keine Termine heute");

  return infoKasten("📬 Heute laut Mail · Stand " + code.erstellt.slice(11, 16), wetterText(code.wetter), zeilen);
}

// Kasten „Morgen laut Mail“ (Abend-Code, der sich auf morgen bezieht)
function mailMorgenKasten() {
  const code = laden("mail-daten", {}).abend;
  if (!code || code.fuer !== verschiebeTag(heute(), 1)) return null;

  const zeilen = terminZeilen(code.termine);
  for (const g of code.geburtstage || []) {
    zeilen.push("Geburtstag: " + g.name + " – Nachricht oder Geschenk bereit?");
  }
  for (const v of code.vorbereiten || []) {
    zeilen.push("Heute Abend vorbereiten: " + v);
  }
  for (const m of code.antwortMails || []) {
    zeilen.push("Noch antworten: " + m.von + " – " + m.betreff);
  }
  if (zeilen.length === 0) zeilen.push("Keine Termine morgen");

  return infoKasten("🌙 Morgen laut Mail · Stand " + code.erstellt.slice(11, 16), wetterText(code.wetter), zeilen);
}

// --- Körperdaten (Garmin, kommt fertig ausgewertet im Mail-Code mit) ---

// Die Mail rechnet Ampel, Fazit und Hinweise aus. Die App zeigt sie nur an.
const AMPEL_EMOJI = { gruen: "🟢", gelb: "🟡", rot: "🔴" };
const HRV_STATUS = { BALANCED: "ausgeglichen", UNBALANCED: "unausgeglichen", LOW: "niedrig", POOR: "schlecht" };
const READINESS_STUFE = { PRIME: "top", HIGH: "hoch", MODERATE: "mittel", LOW: "niedrig", POOR: "schlecht" };

// Zahl mit deutschem Komma; fehlt der Wert, kommt null zurück
function zahlText(wert, stellen) {
  if (typeof wert !== "number") return null;
  return wert.toFixed(stellen || 0).replace(".", ",");
}

// Pfeil im Vergleich zum eigenen 7-Tage-Schnitt: ↑ deutlich höher, ↓ deutlich niedriger, → etwa gleich
function vergleichsPfeil(wert, schnitt, spielraum) {
  if (typeof wert !== "number" || typeof schnitt !== "number") return "";
  if (wert > schnitt + spielraum) return " ↑";
  if (wert < schnitt - spielraum) return " ↓";
  return " →";
}

// Nimmt nur die Teile, die einen Wert haben, und verbindet sie mit „ · “
function verbinde(teile) {
  return teile.filter(Boolean).join(" · ");
}

// Der jüngste Körperdaten-Block aus Morgen-, Abend-Code oder automatisch geholt (morgens fehlt er oft,
// weil die Uhr noch nicht synchronisiert hat). Älter als gestern: nicht mehr zeigen.
function neuesteKoerperdaten() {
  const mail = laden("mail-daten", {});
  const bloecke = [mail.morgen, mail.abend, mail.auto]
    .filter(function (code) { return code && code.koerper; })
    .map(function (code) { return { koerper: code.koerper, erstellt: code.erstellt }; });
  bloecke.sort(function (a, b) { return a.erstellt < b.erstellt ? 1 : -1; });
  const neuester = bloecke[0];
  if (!neuester || neuester.koerper.datum < verschiebeTag(heute(), -1)) return null;
  return neuester;
}

// Schmaler Kasten auf „Heute“: Ampel und ein Satz. Ein Tipp öffnet den Reiter „Body“.
function koerperKasten() {
  const neueste = neuesteKoerperdaten();
  if (!neueste) return null;
  const k = neueste.koerper;
  const stand = k.datum === heute() ? "Stand " + neueste.erstellt.slice(11, 16) : "von gestern";
  const kasten = infoKasten((k.schlaf_fehlt ? "⏳" : AMPEL_EMOJI[k.ampel] || "🫀") + " Body · " + stand, k.fazit || "", (k.hinweise || []).slice(0, 2));
  kasten.classList.add("antippbar");
  kasten.addEventListener("click", function () {
    zeigeBereich("body");
  });
  return kasten;
}

// ===== Reiter „Body“: Körperdaten mit Verlauf =====
// Die Werte kommen fertig aus der automatisch geholten Datei (mail-daten.auto):
// "koerper" = heutige Einschätzung, "verlauf" = Tageswerte der letzten 60 Tage.
// Diagramme zeichnet die App selbst als SVG (kleine Zeichenanweisungen, keine Bibliothek).

// Jede Kennzahl: Feld im Verlauf, Name, Einheit, Nachkommastellen, Farbe (CSS-Variable),
// Diagrammart und ob „höher“ gut oder schlecht ist (für den Pfeil-Text)
// Optional: "feldUnten" = zweiter Wert für eine Spanne (Body Battery: tiefster bis höchster Wert),
// "skala" = feste Achse (z. B. 0–100), "stufen" = Bewertung wie in Garmin Connect.
const BODY_KENNZAHLEN = [
  { feld: "schlaf_h", name: "Schlaf", einheit: "h", stellen: 1, farbe: "--body-schlaf", art: "balken", hoeherGut: true },
  { feld: "schlaf_score", name: "Sleep Score", einheit: "", stellen: 0, farbe: "--body-schlaf", art: "balken", hoeherGut: true,
    skala: [0, 100], stufen: [[90, "Ausgezeichnet"], [80, "Gut"], [60, "Mittelmäßig"], [0, "Schlecht"]] },
  { feld: "body_battery_max", feldUnten: "body_battery_min", name: "Body Battery", einheit: "", stellen: 0,
    farbe: "--body-battery", art: "spanne", hoeherGut: true, skala: [0, 100] },
  { feld: "hrv_nacht_ms", name: "HRV", einheit: "ms", stellen: 0, farbe: "--body-hrv", art: "linie", hoeherGut: true },
  { feld: "ruhepuls", name: "Ruhepuls", einheit: "bpm", stellen: 0, farbe: "--body-puls", art: "linie", hoeherGut: false },
  { feld: "readiness", name: "Readiness", einheit: "", stellen: 0, farbe: "--body-readiness", art: "balken", hoeherGut: true },
  { feld: "stress_avg", name: "Stress", einheit: "", stellen: 0, farbe: "--body-stress", art: "balken", hoeherGut: false },
  { feld: "schritte", name: "Schritte", einheit: "", stellen: 0, farbe: "--body-schritte", art: "balken", hoeherGut: true },
  { feld: "vo2max", name: "VO2max", einheit: "", stellen: 1, farbe: "--body-vo2", art: "linie", hoeherGut: true },
  { feld: "atmung_schlaf", name: "Atmung", einheit: "/min", stellen: 1, farbe: "--body-readiness", art: "linie", hoeherGut: null },
  { feld: "spo2_schlaf", name: "SpO2", einheit: "%", stellen: 0, farbe: "--body-hrv", art: "linie", hoeherGut: null }
];

// Bewertungswort zu einem Wert, z. B. Sleep Score 81 → "Gut"
function bodyStufe(kennzahl, wert) {
  if (!kennzahl.stufen) return "";
  const stufe = kennzahl.stufen.find(function (s) { return wert >= s[0]; });
  return stufe ? stufe[1] : "";
}

// Text für einen Tageswert: "81 (Gut)" oder bei einer Spanne "30 bis 85"
function bodyWertText(kennzahl, p) {
  const einheit = kennzahl.einheit ? " " + kennzahl.einheit : "";
  if (typeof p.unten === "number") return bodyZahl(p.unten, kennzahl.stellen) + " bis " + bodyZahl(p.wert, kennzahl.stellen) + einheit;
  const stufe = bodyStufe(kennzahl, p.wert);
  return bodyZahl(p.wert, kennzahl.stellen) + einheit + (stufe ? " (" + stufe + ")" : "");
}

const BODY_ZEITRAEUME = [7, 30, 60];
let bodyTage = 30;            // gewählter Zeitraum
let bodyAuswahl = "schlaf_h"; // welche Kennzahl groß gezeigt wird

// Kurzes Datum für Achsen: "2026-12-07" → "07.12."
function achsenDatum(datum) {
  return datum.slice(8, 10) + "." + datum.slice(5, 7) + ".";
}

// Zahl mit Tausenderpunkt und deutschem Komma
function bodyZahl(wert, stellen) {
  if (typeof wert !== "number") return "–";
  return wert.toLocaleString("de-DE", { minimumFractionDigits: stellen, maximumFractionDigits: stellen });
}

function svgElement(name, eigenschaften) {
  const el = document.createElementNS("http://www.w3.org/2000/svg", name);
  for (const schluessel in eigenschaften) el.setAttribute(schluessel, eigenschaften[schluessel]);
  return el;
}

// Kleine Linie ohne Achsen (für die Kacheln)
function miniLinie(punkte, farbe) {
  const svg = svgElement("svg", { viewBox: "0 0 100 28", class: "body-mini", "aria-hidden": "true", preserveAspectRatio: "none" });
  if (punkte.length < 2) return svg;
  const werte = punkte.map(function (p) { return p.wert; });
  const min = Math.min(...werte);
  const max = Math.max(...werte);
  const spanne = max - min || 1;
  const pfad = punkte.map(function (p, i) {
    const x = (i / (punkte.length - 1)) * 100;
    const y = 25 - ((p.wert - min) / spanne) * 22;
    return (i === 0 ? "M" : "L") + x.toFixed(1) + " " + y.toFixed(1);
  }).join(" ");
  svg.append(svgElement("path", { d: pfad, fill: "none", stroke: "var(" + farbe + ")", "stroke-width": 2,
    "stroke-linecap": "round", "stroke-linejoin": "round", "vector-effect": "non-scaling-stroke" }));
  return svg;
}

// Großes Diagramm: Balken oder Linie, gestrichelte Linie = Durchschnitt.
// Antippen (oder mit dem Finger darüberfahren) zeigt den Wert des Tages oben an.
function grossesDiagramm(punkte, kennzahl) {
  const huelle = document.createElement("div");
  huelle.className = "body-diagramm";
  const anzeige = document.createElement("div");
  anzeige.className = "body-diagramm-wert";
  huelle.append(anzeige);

  const breite = 340, hoehe = 170, links = 6, rechts = 40, oben = 10, unten = 22;
  const svg = svgElement("svg", { viewBox: "0 0 " + breite + " " + hoehe, role: "img",
    "aria-label": kennzahl.name + ", Verlauf der letzten " + bodyTage + " Tage" });
  huelle.append(svg);

  if (punkte.length === 0) {
    anzeige.textContent = "Noch keine Werte in diesem Zeitraum.";
    return huelle;
  }

  const werte = punkte.map(function (p) { return p.wert; });
  const schnitt = werte.reduce(function (a, b) { return a + b; }, 0) / werte.length;
  // Balken starten bei 0, Linien nutzen den Bereich der Werte (mit etwas Luft)
  let min = kennzahl.art === "linie" ? Math.min(...werte) : 0;
  let max = Math.max(...werte);
  if (kennzahl.skala) {
    min = kennzahl.skala[0];
    max = kennzahl.skala[1];
  } else if (kennzahl.art === "linie") {
    const luft = (max - min) * 0.15 || 1;
    min -= luft;
    max += luft;
  }
  const spanne = max - min || 1;
  const plotBreite = breite - links - rechts;
  const plotHoehe = hoehe - oben - unten;
  const yVon = function (wert) { return oben + plotHoehe - ((wert - min) / spanne) * plotHoehe; };

  // Zeitachse: jeder Kalendertag hat seinen Platz, auch wenn ein Wert fehlt
  const ersterTag = verschiebeTag(heute(), -(bodyTage - 1));
  const tagIndex = function (datum) {
    return Math.round((new Date(datum + "T00:00") - new Date(ersterTag + "T00:00")) / 86400000);
  };
  const schritt = plotBreite / bodyTage;
  const xVon = function (datum) { return links + tagIndex(datum) * schritt + schritt / 2; };

  // Hilfslinien: oben, Mitte, unten (zurückhaltend)
  for (const wert of [max, (max + min) / 2, min]) {
    const y = yVon(wert);
    svg.append(svgElement("line", { x1: links, x2: breite - rechts, y1: y, y2: y, class: "body-gitter" }));
    const text = svgElement("text", { x: breite - rechts + 6, y: y + 4, class: "body-achse" });
    text.textContent = bodyZahl(wert, kennzahl.stellen > 0 && spanne < 10 ? 1 : 0);
    svg.append(text);
  }

  // Datum unten: erster Tag, Mitte, heute
  const achsenTage = [[ersterTag, "start"], [verschiebeTag(ersterTag, Math.floor(bodyTage / 2)), "middle"], [heute(), "end"]];
  for (const [datum, anker] of achsenTage) {
    // erster Tag linksbündig, letzter rechtsbündig, damit nichts abgeschnitten wird
    const x = anker === "start" ? links : anker === "end" ? breite - rechts : xVon(datum);
    const text = svgElement("text", { x: x, y: hoehe - 4, class: "body-achse", "text-anchor": anker });
    text.textContent = achsenDatum(datum);
    svg.append(text);
  }

  const farbe = "var(" + kennzahl.farbe + ")";
  if (kennzahl.art === "spanne") {
    // Spanne: Balken schwebt vom tiefsten bis zum höchsten Wert des Tages, rundum abgerundet
    const balkenBreite = Math.max(2, Math.min(14, schritt - 2));
    for (const p of punkte) {
      const y = yVon(p.wert);
      const h = Math.max(2, yVon(typeof p.unten === "number" ? p.unten : min) - y);
      svg.append(svgElement("rect", { x: xVon(p.datum) - balkenBreite / 2, y: y, width: balkenBreite, height: h,
        rx: Math.min(4, balkenBreite / 2), fill: farbe }));
    }
  } else if (kennzahl.art === "balken") {
    const balkenBreite = Math.max(2, schritt - 2); // 2 px Abstand zwischen den Balken
    for (const p of punkte) {
      const y = yVon(p.wert);
      const h = Math.max(1, yVon(min) - y);
      // oben abgerundet, unten gerade auf der Grundlinie
      const r = Math.min(4, balkenBreite / 2, h);
      const x = xVon(p.datum) - balkenBreite / 2;
      const d = "M" + x + " " + (y + h) + " V" + (y + r) + " Q" + x + " " + y + " " + (x + r) + " " + y +
        " H" + (x + balkenBreite - r) + " Q" + (x + balkenBreite) + " " + y + " " + (x + balkenBreite) + " " + (y + r) +
        " V" + (y + h) + " Z";
      svg.append(svgElement("path", { d: d, fill: farbe }));
    }
  } else {
    const pfad = punkte.map(function (p, i) {
      return (i === 0 ? "M" : "L") + xVon(p.datum).toFixed(1) + " " + yVon(p.wert).toFixed(1);
    }).join(" ");
    svg.append(svgElement("path", { d: pfad, fill: "none", stroke: farbe, "stroke-width": 2,
      "stroke-linecap": "round", "stroke-linejoin": "round" }));
    const letzter = punkte[punkte.length - 1];
    svg.append(svgElement("circle", { cx: xVon(letzter.datum), cy: yVon(letzter.wert), r: 4, fill: farbe, class: "body-punkt" }));
  }

  // Durchschnitt als gestrichelte Linie
  const ySchnitt = yVon(schnitt);
  svg.append(svgElement("line", { x1: links, x2: breite - rechts, y1: ySchnitt, y2: ySchnitt, class: "body-schnitt" }));

  // Markierung für den angetippten Tag
  const markierung = svgElement("line", { y1: oben, y2: oben + plotHoehe, class: "body-markierung", visibility: "hidden" });
  svg.append(markierung);

  let standardText = "Ø " + bodyZahl(schnitt, kennzahl.stellen) + " " + kennzahl.einheit + " in " + bodyTage + " Tagen";
  if (kennzahl.art === "spanne") {
    // bei der Spanne beide Durchschnitte nennen: wie voll morgens, wie leer abends
    const unten = punkte.filter(function (p) { return typeof p.unten === "number"; }).map(function (p) { return p.unten; });
    const schnittUnten = unten.length ? unten.reduce(function (a, b) { return a + b; }, 0) / unten.length : null;
    standardText = "Ø höchster Wert " + bodyZahl(schnitt, 0) +
      (schnittUnten === null ? "" : ", Ø tiefster " + bodyZahl(schnittUnten, 0)) + " in " + bodyTage + " Tagen";
  }
  anzeige.textContent = standardText;

  // Finger/Maus: nächstgelegenen Tag suchen und seinen Wert zeigen
  function zeigeTag(ereignis) {
    const rahmen = svg.getBoundingClientRect();
    const x = (ereignis.clientX - rahmen.left) / rahmen.width * breite;
    let naechster = punkte[0];
    for (const p of punkte) {
      if (Math.abs(xVon(p.datum) - x) < Math.abs(xVon(naechster.datum) - x)) naechster = p;
    }
    markierung.setAttribute("x1", xVon(naechster.datum));
    markierung.setAttribute("x2", xVon(naechster.datum));
    markierung.setAttribute("visibility", "visible");
    anzeige.textContent = kurzesDatum(naechster.datum) + ": " + bodyWertText(kennzahl, naechster);
  }
  svg.addEventListener("pointerdown", zeigeTag);
  svg.addEventListener("pointermove", function (ereignis) {
    if (ereignis.pointerType === "mouse" || ereignis.buttons > 0) zeigeTag(ereignis);
  });
  svg.addEventListener("pointerleave", function () {
    markierung.setAttribute("visibility", "hidden");
    anzeige.textContent = standardText;
  });
  return huelle;
}

// Werte einer Kennzahl im gewählten Zeitraum
// (mit feldUnten zusätzlich der untere Wert einer Spanne)
function bodyPunkte(verlauf, feld, tage, feldUnten) {
  const ab = verschiebeTag(heute(), -(tage - 1));
  return verlauf
    .filter(function (t) { return t.datum >= ab && typeof t[feld] === "number"; })
    .map(function (t) {
      const punkt = { datum: t.datum, wert: t[feld] };
      if (feldUnten && typeof t[feldUnten] === "number") punkt.unten = t[feldUnten];
      return punkt;
    });
}

// Eine Kachel: Name, heutiger (bzw. letzter) Wert, Vergleich zum Schnitt, kleine Linie
function bodyKachel(kennzahl, verlauf) {
  const punkte = bodyPunkte(verlauf, kennzahl.feld, bodyTage, kennzahl.feldUnten);
  if (punkte.length === 0) return null;
  const letzter = punkte[punkte.length - 1];
  const vorher = punkte.slice(0, -1).map(function (p) { return p.wert; });
  const schnitt = vorher.length ? vorher.reduce(function (a, b) { return a + b; }, 0) / vorher.length : null;

  const kachel = document.createElement("button");
  kachel.className = "body-kachel" + (kennzahl.feld === bodyAuswahl ? " aktiv" : "");
  kachel.style.setProperty("--kachel-farbe", "var(" + kennzahl.farbe + ")");

  const name = document.createElement("span");
  name.className = "body-kachel-name";
  name.textContent = kennzahl.name;
  const wert = document.createElement("span");
  wert.className = "body-kachel-wert";
  wert.textContent = bodyZahl(letzter.wert, kennzahl.stellen);
  const einheit = document.createElement("small");
  einheit.textContent = kennzahl.einheit ? " " + kennzahl.einheit : "";
  wert.append(einheit);
  const vergleich = document.createElement("span");
  vergleich.className = "body-kachel-vergleich";
  // Zusatz unter dem Wert: Bewertung (Sleep Score) oder Tiefstwert (Body Battery)
  const stufe = bodyStufe(kennzahl, letzter.wert);
  const zusatz = typeof letzter.unten === "number" ? "tief " + bodyZahl(letzter.unten, 0) + " · " : stufe ? stufe + " · " : "";
  vergleich.textContent = (letzter.datum === heute() ? "" : kurzesDatum(letzter.datum) + " · ") + zusatz +
    (schnitt === null ? "" : "Ø " + bodyZahl(schnitt, kennzahl.stellen) + vergleichsPfeil(letzter.wert, schnitt, Math.abs(schnitt) * 0.05));
  kachel.append(name, wert, vergleich, miniLinie(punkte, kennzahl.farbe));

  kachel.addEventListener("click", function () {
    bodyAuswahl = kennzahl.feld;
    zeigeBody();
    document.getElementById("body-detail").scrollIntoView({ behavior: scrollArt(), block: "start" });
  });
  return kachel;
}

// Schlafphasen der letzten Nacht als ein geteilter Balken (Tief, REM, Leicht, Wach)
function schlafPhasen(tag) {
  if (!tag || typeof tag.schlaf_h !== "number" || typeof tag.schlaf_tief_min !== "number") return null;
  const tief = tag.schlaf_tief_min, rem = tag.schlaf_rem_min || 0, wach = tag.schlaf_wach_min || 0;
  const leicht = Math.max(0, Math.round(tag.schlaf_h * 60) - tief - rem);
  const phasen = [["Tief", tief, "tief"], ["REM", rem, "rem"], ["Leicht", leicht, "leicht"], ["Wach", wach, "wach"]];
  const gesamt = phasen.reduce(function (summe, p) { return summe + p[1]; }, 0) || 1;

  const karte = document.createElement("div");
  karte.className = "body-karte";
  const titel = document.createElement("h3");
  titel.textContent = "Schlafphasen letzte Nacht" +
    (typeof tag.schlaf_score === "number" ? " · Sleep Score " + tag.schlaf_score : "");
  const balken = document.createElement("div");
  balken.className = "body-phasen";
  const legende = document.createElement("div");
  legende.className = "body-legende";
  for (const [name, minuten, klasse] of phasen) {
    if (minuten <= 0) continue;
    const teil = document.createElement("span");
    teil.className = "phase-" + klasse;
    teil.style.flexGrow = minuten;
    balken.append(teil);
    const eintrag = document.createElement("span");
    const punkt = document.createElement("i");
    punkt.className = "phase-" + klasse;
    eintrag.append(punkt, name + " " + Math.floor(minuten / 60) + ":" + String(minuten % 60).padStart(2, "0") +
      " (" + Math.round(minuten / gesamt * 100) + " %)");
    legende.append(eintrag);
  }
  karte.append(titel, balken, legende);
  return karte;
}

// Kleine Karte mit Zeilen „Name … Wert“
function bodyListe(titelText, zeilen) {
  zeilen = zeilen.filter(function (z) { return z[1]; });
  if (zeilen.length === 0) return null;
  const karte = document.createElement("div");
  karte.className = "body-karte";
  const titel = document.createElement("h3");
  titel.textContent = titelText;
  karte.append(titel);
  for (const [name, wert] of zeilen) {
    const zeile = document.createElement("div");
    zeile.className = "body-zeile";
    const links = document.createElement("span");
    links.textContent = name;
    const rechts = document.createElement("strong");
    rechts.textContent = wert;
    zeile.append(links, rechts);
    karte.append(zeile);
  }
  return karte;
}

function zeigeBody() {
  const inhalt = document.getElementById("body-inhalt");
  inhalt.innerHTML = "";
  const auto = laden("mail-daten", {}).auto;
  const verlauf = (auto && auto.verlauf) || [];
  const neueste = neuesteKoerperdaten();
  const k = neueste ? neueste.koerper : null;

  document.getElementById("body-stand").textContent = auto
    ? "Garmin, Stand " + kurzesDatum(auto.erstellt.slice(0, 10)) + " " + auto.erstellt.slice(11, 16) + " Uhr"
    : "";

  if (!k && verlauf.length === 0) {
    const leer = document.createElement("p");
    leer.className = "hinweis";
    leer.textContent = "Noch keine Körperdaten. Sie kommen automatisch, sobald unter Einstellungen → „Automatisch laden“ dein Schlüssel gespeichert ist.";
    inhalt.append(leer);
    return;
  }

  // 1. Heute: Ampel, Fazit, Hinweise
  if (k) {
    const karte = document.createElement("div");
    karte.className = "body-karte body-heute ampel-" + (k.ampel || "keine");
    const titel = document.createElement("strong");
    titel.textContent = (k.schlaf_fehlt ? "⏳" : AMPEL_EMOJI[k.ampel] || "🫀") + " " + (k.fazit || "");
    karte.append(titel, eintragsListe(k.hinweise || []));
    inhalt.append(karte);
  }

  // 2. Zeitraum wählen
  const segment = document.createElement("div");
  segment.className = "segment body-zeitraum";
  for (const tage of BODY_ZEITRAEUME) {
    const knopf = document.createElement("button");
    knopf.textContent = tage + " T";
    knopf.classList.toggle("aktiv", tage === bodyTage);
    knopf.addEventListener("click", function () {
      bodyTage = tage;
      zeigeBody();
    });
    segment.append(knopf);
  }
  inhalt.append(segment);

  // 3. Kacheln
  const raster = document.createElement("div");
  raster.className = "body-raster";
  const sichtbare = [];
  for (const kennzahl of BODY_KENNZAHLEN) {
    const kachel = bodyKachel(kennzahl, verlauf);
    if (kachel) {
      raster.append(kachel);
      sichtbare.push(kennzahl);
    }
  }
  inhalt.append(raster);

  // 4. Großes Diagramm der gewählten Kennzahl
  const gewaehlt = sichtbare.find(function (z) { return z.feld === bodyAuswahl; }) || sichtbare[0];
  if (gewaehlt) {
    bodyAuswahl = gewaehlt.feld;
    const karte = document.createElement("div");
    karte.className = "body-karte";
    karte.id = "body-detail";
    const titel = document.createElement("h3");
    titel.textContent = gewaehlt.name + (gewaehlt.einheit ? " (" + gewaehlt.einheit + ")" : "");
    karte.append(titel, grossesDiagramm(bodyPunkte(verlauf, gewaehlt.feld, bodyTage, gewaehlt.feldUnten), gewaehlt));
    inhalt.append(karte);
  }

  // 5. Schlafphasen der letzten Nacht
  const letzteNacht = verlauf.length ? verlauf[verlauf.length - 1] : null;
  const phasen = schlafPhasen(letzteNacht);
  if (phasen) inhalt.append(phasen);

  // 6. Fitness und Belastung (ändern sich langsam)
  if (k) {
    const f = k.fitness || {};
    const fitness = bodyListe("Fitness", [
      ["VO2max", zahlText(f.vo2max, 1) && zahlText(f.vo2max, 1) +
        (f.vo2max_trend ? " (" + (f.vo2max_trend > 0 ? "+" : "") + zahlText(f.vo2max_trend, 1) + " in 4 Wo.)" : "")],
      ["Fitnessalter", zahlText(f.fitnessalter)],
      ["Trainingsstatus", f.trainingsstatus_text],
      ["Belastung akut / gewohnt", zahlText(f.belastung_akut) && f.belastung_akut + " / " + (f.belastung_chronisch ?? "–")],
      ["Verhältnis (gut 0,8–1,3)", zahlText(f.belastung_verhaeltnis, 1)]
    ]);
    if (fitness) inhalt.append(fitness);

    const b = k.bewegung || {};
    const bewegung = bodyListe("Bewegung", [
      ["Intensitätsminuten diese Woche", zahlText(b.intensitaet_woche) && b.intensitaet_woche + " von " + (b.ziel || 150)],
      ["Schritte gestern", zahlText(b.schritte_gestern) && bodyZahl(b.schritte_gestern, 0)]
    ]);
    if (bewegung) inhalt.append(bewegung);
  }

  // 7. Sport-Einheiten dieser Woche
  const montag = montagVon(heute());
  const einheiten = ((auto && auto.strava) || []).filter(function (e) { return e.datum >= montag; });
  if (einheiten.length > 0) {
    const sport = bodyListe("Sport diese Woche", einheiten.map(function (e) {
      return [kurzesDatum(e.datum) + " · " + e.typ, e.minuten + " min" + (e.km ? " · " + deutscheZahl(e.km) + " km" : "")];
    }));
    inhalt.append(sport);
  }

  const hinweis = document.createElement("p");
  hinweis.className = "hinweis body-fuss";
  hinweis.textContent = "Antippen einer Kachel zeigt ihren Verlauf. Gestrichelt: dein Durchschnitt im Zeitraum. " +
    "Hinweise aus deinen eigenen Werten, keine medizinische Beratung.";
  inhalt.append(hinweis);
}

// Knopf im Body-Reiter: sofort neu holen, ohne Wartezeit
document.getElementById("body-aktualisieren").addEventListener("click", async function () {
  const stand = document.getElementById("body-stand");
  stand.textContent = "Lade …";
  try {
    await holeAutoDaten(true);
    speichern("auto-fehler", "");
    zeigeHabits();
    zeigeHeute();
  } catch (fehler) {
    speichern("auto-fehler", fehler.message);
  }
  zeigeBody();
  beendeKoerperLaden();
  const fehler = laden("auto-fehler", "");
  if (fehler) stand.textContent = fehler;
});

// --- Automatisch laden (Variante B) ---
// Der GitHub-Workflow im privaten Repo garmin-sync legt mehrmals am Tag data/app.json ab
// (Körperdaten und Einheiten der Woche). Die App holt die Datei beim Öffnen selbst.
// Dafür braucht sie einen GitHub-Schlüssel, der NUR dieses Repo lesen darf. Er liegt nur
// auf dem Handy (Schlüssel „github-schluessel“) und kommt bewusst nicht ins Backup.
const AUTO_ORDNER = "https://api.github.com/repos/vctwkb2zb8-debug/garmin-sync/contents/data/";
// app.json: Körperdaten und Sport (GitHub-Workflow, 3× täglich)
// mail-morgen.json / mail-abend.json: Termine, Wetter, Geburtstage, Weckzeit (die Mail-Routinen)
const AUTO_DATEIEN = ["app.json", "mail-morgen.json", "mail-abend.json"];
const AUTO_PAUSE_MINUTEN = 1; // beim Öffnen fast immer frisch holen (GitHub erlaubt 5000 Abrufe pro Stunde)

// Speichert die geholten Daten wie einen dritten Mail-Code (Art „auto“)
function uebernehmeAutoDaten(daten) {
  const mail = laden("mail-daten", {});
  // Morgens hat die Uhr die Nacht oft noch nicht hochgeladen: dann die alten Körperdaten behalten
  if (!daten.koerper && mail.auto && mail.auto.koerper) {
    daten.koerper = mail.auto.koerper;
  }
  mail.auto = daten;
  speichern("mail-daten", mail);
  hakeEinheitenAb(daten.strava);
}

// Holt eine Datei aus dem Ordner data/. Gibt null zurück, wenn es sie (noch) nicht gibt.
async function holeDatei(name, schluessel) {
  let antwort;
  try {
    antwort = await fetch(AUTO_ORDNER + name, {
      headers: { Authorization: "Bearer " + schluessel, Accept: "application/vnd.github.raw+json" },
      cache: "no-store"
    });
  } catch (fehler) {
    throw new Error("Kein Netz. Die App zeigt die zuletzt geholten Werte.");
  }
  if (antwort.status === 401) throw new Error("Schlüssel ungültig oder abgelaufen. Bitte bei GitHub einen neuen erstellen.");
  if (antwort.status === 403) throw new Error("Der Schlüssel darf garmin-sync nicht lesen. Beim Erstellen das Repo und „Contents: Read“ wählen.");
  if (antwort.status === 404) return null;
  if (!antwort.ok) throw new Error("GitHub antwortet nicht richtig (" + antwort.status + "). Später nochmal.");
  return antwort.json();
}

// Ein Mail-Code aus dem Repo: nur übernehmen, wenn er neuer ist als der gespeicherte
// (sonst würde z. B. die Weckzeit bei jedem Öffnen wieder zurückgesetzt).
function uebernehmeMailDatei(daten) {
  if (!daten || daten.v !== 1 || (daten.art !== "morgen" && daten.art !== "abend")) return false;
  const bisher = laden("mail-daten", {})[daten.art];
  if (bisher && bisher.erstellt >= daten.erstellt) return false;
  uebernehmeAppCode(daten);
  return true;
}

// Holt alle Dateien. Gibt true zurück, wenn neue Daten da sind; wirft einen Fehler mit
// verständlichem Text, wenn etwas schiefgeht.
async function holeAutoDaten(vonHand) {
  const schluessel = laden("github-schluessel", "");
  if (!schluessel) return false;
  const zuletzt = laden("auto-geholt-um", 0);
  if (!vonHand && Date.now() - zuletzt < AUTO_PAUSE_MINUTEN * 60 * 1000) return false;

  // Platzhalter im Reiter „Body“, solange wir warten. Beim stillen Laden im Hintergrund nur,
  // wenn noch nichts da ist – sonst würden die schon sichtbaren Werte kurz verschwinden.
  if (vonHand || !laden("mail-daten", {}).auto) zeigeKoerperLaden();

  // Alle drei gleichzeitig anfragen, dann der Reihe nach übernehmen
  const [app, morgen, abend] = await Promise.all(AUTO_DATEIEN.map(function (name) {
    return holeDatei(name, schluessel);
  }));
  if (!app) throw new Error("Der Schlüssel darf garmin-sync nicht lesen. Beim Erstellen das Repo und „Contents: Read“ wählen.");
  if (app.v !== 1 || app.art !== "auto") throw new Error("Die Datei hat ein unbekanntes Format.");
  uebernehmeAutoDaten(app);
  uebernehmeMailDatei(morgen);
  uebernehmeMailDatei(abend);
  speichern("auto-geholt-um", Date.now());
  return true;
}

// Graue Platzhalter in der Form des Body-Reiters (Karte, Zeitraum, vier Kacheln)
function zeigeKoerperLaden() {
  starteSkelett(document.getElementById("body-inhalt"),
    ["sk-karte", "sk-leiste", "sk-kachel", "sk-kachel", "sk-kachel", "sk-kachel"]);
}

// Laden fertig: Platzhalter abräumen und den Inhalt aufdecken
function beendeKoerperLaden() {
  deckeAuf(document.getElementById("body-inhalt"));
}

// Beim Öffnen der App: still im Hintergrund laden, Fehler nur in den Einstellungen zeigen
function ladeAutomatisch() {
  holeAutoDaten(false)
    .then(function (neu) {
      if (neu) {
        speichern("auto-fehler", "");
        zeigeHabits();
        zeigeHeute();
        zeigeBody();
      }
      zeigeMailKnopf();
      beendeKoerperLaden();
    })
    .catch(function (fehler) {
      beendeKoerperLaden();
      speichern("auto-fehler", fehler.message);
      zeigeMailKnopf(); // bei Problemen wieder von Hand einfügen können
    });
}

// Mit Schlüssel und ohne Fehler braucht es den Knopf „Aus Mail einfügen“ nicht mehr
function zeigeMailKnopf() {
  const automatisch = Boolean(laden("github-schluessel", "")) && !laden("auto-fehler", "");
  document.getElementById("mailcode-knopf").classList.toggle("versteckt", automatisch);
}

function zeigeAutoStatus() {
  zeigeMailKnopf();
  const meldung = document.getElementById("auto-meldung");
  const hatSchluessel = Boolean(laden("github-schluessel", ""));
  document.getElementById("auto-schluessel").placeholder = hatSchluessel ? "Schlüssel ist gespeichert" : "github_pat_…";
  document.getElementById("auto-entfernen").classList.toggle("versteckt", !hatSchluessel);
  const fehler = laden("auto-fehler", "");
  const zuletzt = laden("auto-geholt-um", 0);
  if (!hatSchluessel) {
    meldung.textContent = "Aus: Daten kommen nur über den Code aus der Mail.";
  } else if (fehler) {
    meldung.textContent = fehler;
  } else if (zuletzt) {
    meldung.textContent = "Zuletzt geholt: " + new Date(zuletzt).toLocaleString("de-DE", {
      weekday: "short", hour: "2-digit", minute: "2-digit" }) + " Uhr";
  } else {
    meldung.textContent = "";
  }
  meldung.classList.toggle("fehler", Boolean(hatSchluessel && fehler));
}

document.getElementById("auto-speichern").addEventListener("click", async function () {
  const feld = document.getElementById("auto-schluessel");
  const schluessel = feld.value.trim();
  if (schluessel) {
    // Nur „fine-grained“ Schlüssel: die lassen sich auf ein Repo und „nur lesen“ beschränken.
    // Klassische Schlüssel (ghp_…) dürften alle deine Repos ändern, die nehmen wir nicht.
    if (!schluessel.startsWith("github_pat_")) {
      zeigeAutoStatus();
      const meldung = document.getElementById("auto-meldung");
      meldung.textContent = "Bitte einen „fine-grained“ Schlüssel nehmen (beginnt mit github_pat_).";
      meldung.classList.add("fehler");
      return;
    }
    speichern("github-schluessel", schluessel);
    feld.value = "";
  }
  document.getElementById("auto-meldung").textContent = "Lade …";
  try {
    await holeAutoDaten(true);
    speichern("auto-fehler", "");
    zeigeHabits();
    zeigeHeute();
  } catch (fehler) {
    speichern("auto-fehler", fehler.message);
  }
  zeigeBody();
  beendeKoerperLaden();
  zeigeAutoStatus();
});

halteZumBestaetigen(document.getElementById("auto-entfernen"), "Schlüssel entfernen", function () {
  const schluessel = laden("github-schluessel", "");
  const fehler = laden("auto-fehler", "");
  localStorage.removeItem("github-schluessel");
  localStorage.removeItem("auto-fehler");
  zeigeAutoStatus();
  zeigeRueckgaengig("Schlüssel entfernt", function () {
    speichern("github-schluessel", schluessel);
    if (fehler) speichern("auto-fehler", fehler);
    zeigeAutoStatus();
  });
});

// Knopf „Aus Mail einfügen“: erst die Zwischenablage versuchen, sonst ein Textfeld zeigen
function zeigeMailMeldung(text, istFehler) {
  const meldung = document.getElementById("mailcode-meldung");
  meldung.textContent = text;
  meldung.classList.toggle("fehler", Boolean(istFehler));
  if (text) {
    document.activeElement.blur(); // Tastatur schließen, damit die Meldung nicht verdeckt ist
    meldung.scrollIntoView({ block: "center", behavior: scrollArt() });
  }
}

function verarbeiteMailText(text) {
  const daten = leseAppCode(text); // wirft einen Fehler, wenn der Text keinen gültigen Code enthält
  uebernehmeAppCode(daten);
  document.getElementById("mailcode-feld").classList.add("versteckt");
  document.getElementById("mailcode-text").value = "";
  zeigeMailMeldung("Übernommen ✓ " + (daten.art === "morgen" ? "Morgen" : "Abend") +
    "-Mail von " + daten.erstellt.slice(11, 16) + " Uhr");
  zeigeHabits();
  zeigeHeute();
}

document.getElementById("mailcode-knopf").addEventListener("click", async function () {
  try {
    // Zwischenablage lesen – iOS fragt dabei kurz „Einfügen?“
    const text = await navigator.clipboard.readText();
    verarbeiteMailText(text);
  } catch (fehler) {
    // Keine Erlaubnis oder kein Code in der Zwischenablage → zum Einfügen per Hand
    document.getElementById("mailcode-feld").classList.remove("versteckt");
    zeigeMailMeldung("");
  }
});

document.getElementById("mailcode-uebernehmen").addEventListener("click", function () {
  try {
    verarbeiteMailText(document.getElementById("mailcode-text").value);
  } catch (fehler) {
    const text = document.getElementById("mailcode-text").value;
    let hinweis;
    if (text.trim() === "") {
      hinweis = "Das Feld ist leer. Erst den Code aus der Mail kopieren und hier einfügen.";
    } else if (!text.includes("TAGESAPP1.")) {
      hinweis = "Kein App-Code gefunden. Er beginnt mit „TAGESAPP1.“ und steht ganz unten in der Mail unter „📲 APP-CODE“.";
    } else {
      hinweis = "Der Code ist unvollständig (" + text.length + " Zeichen eingefügt). Bitte die ganze Zeile ab „TAGESAPP1.“ kopieren.";
    }
    zeigeMailMeldung(hinweis, true);
  }
});


// --- Startseite zusammenbauen ---

// Mindestanforderungen am Tag: Ist all das abgehakt, wird der Habits-Kasten grün.
const MINDEST_HABITS = ["fruehstueck", "mittagessen", "abendessen", "reflektieren", "medikamente", "affirmationen"];

function zeigeHeute() {
  document.getElementById("heute-datum").textContent = langesDatum(heute());
  const kaesten = document.getElementById("heute-kaesten");
  kaesten.innerHTML = "";
  const tagHabits = habitTag(heute());

  // 0. Aus der Morgen-Mail: Termine, Wetter, Geburtstage, Antwort-Mails
  const mailHeute = mailHeuteKasten();
  if (mailHeute && kastenAn("mail")) kaesten.append(mailHeute);

  // 0b. Körperdaten von der Garmin-Uhr (Ampel, Fazit, alle Werte aufklappbar)
  const koerper = koerperKasten();
  if (koerper && kastenAn("koerper")) kaesten.append(koerper);

  // 0b. Morgenroutine-Challenge (nur 16.–29.10.)
  const routine = morgenroutineKasten(tagHabits);
  if (routine && kastenAn("routine")) kaesten.append(routine);

  // 1. Affirmationen: heute schon gelesen?
  const gelesen = tagHabits["affirmationen"] === "x";
  if (kastenAn("affirmationen")) kaesten.append(heuteKasten(
    "Affirmationen",
    gelesen ? "Heute gelesen" : "Noch nicht gelesen",
    [],
    "tagebuch",
    gelesen
  ));

  // 2. Habits: grün, sobald die Mindestanforderungen erfüllt sind. Alle anderen Habits
  //    sind eher eine Wochenübersicht und zählen hier nur in der Gesamtzahl mit.
  const habits = ladeHabits();
  const mindest = habits.filter(function (h) { return MINDEST_HABITS.includes(h.id); });
  const mindestOffen = mindest.filter(function (h) { return tagHabits[h.id] !== "x"; });
  const gesamtErledigt = habits.filter(function (h) { return tagHabits[h.id] === "x"; }).length;
  const happy = laden("happy", {})[heute()];
  if (kastenAn("habits")) kaesten.append(heuteKasten(
    "Habits",
    "Mindestens " + (mindest.length - mindestOffen.length) + " von " + mindest.length +
      " · gesamt " + gesamtErledigt + " von " + habits.length +
      (happy === undefined ? "" : " · Happy: " + deutscheZahl(happy)),
    mindestOffen.map(function (h) { return tagHabits[h.id] === "/" ? h.name + " (½)" : h.name; }),
    "habits",
    mindestOffen.length === 0
  ));

  // 2b. Gym: wenn heute trainiert wurde, oder wenn das Wochenziel noch nicht erreicht ist
  const gymTage = laden("gym", {});
  const wochenStart = montagVon(heute());
  const gymDieseWoche = Object.keys(gymTage).filter(function (d) {
    return d >= wochenStart && d <= heute() && gymTrainiert(d);
  }).length;
  const trainiert = gymTrainiert(heute());
  if (kastenAn("training") && (trainiert || gymDieseWoche < gymProWoche())) {
    const gymPlan = ladeGymPlan();
    const einheitHeute = gymEinheit(heute());
    kaesten.append(heuteKasten(
      "Heute: " + gymName(gymPlan, einheitHeute),
      trainiert
        ? "Training eingetragen"
        : "Noch nicht eingetragen · diese Woche " + gymDieseWoche + " von " + gymProWoche(),
      [],
      "gym",
      trainiert
    ));
  }

  // 3. Tagebuch: grün, sobald bei „geleistet“ mindestens 2 Einträge stehen (Dankbar = Zusatz)
  const tag = laden("tagebuch", {})[heute()] || leererTagebuchTag();
  const gefuellt = function (liste) {
    return (liste || []).filter(function (z) { return z.trim() !== ""; }).length;
  };
  const anzahlDankbar = gefuellt(tag.dankbar);
  const anzahlFuerMich = gefuellt(tag.fuerMich);
  if (kastenAn("tagebuch")) kaesten.append(heuteKasten(
    "Tagebuch",
    "Geleistet: " + anzahlFuerMich + " (Ziel: mind. " + TAGEBUCH_MIN_GELEISTET + ") · Dankbar: " + anzahlDankbar,
    [],
    "tagebuch",
    anzahlFuerMich >= TAGEBUCH_MIN_GELEISTET
  ));

  // 4. Sport diese Woche
  if (kastenAn("sport")) kaesten.append(sportKasten());

  // 5. Aus der Abend-Mail: was morgen ansteht
  const mailMorgen = mailMorgenKasten();
  if (mailMorgen && kastenAn("mail")) kaesten.append(mailMorgen);

  // 6. Schlafenszeit (ab 17 Uhr)
  const schlaf = schlafKasten();
  if (schlaf && kastenAn("schlaf")) kaesten.append(schlaf);

  // 7. Wochenrückblick: immer die aktuelle Woche; sonntags automatisch aufgeklappt
  document.getElementById("wochenrueckblick").classList.toggle("versteckt", !kastenAn("wochenrueckblick"));
  rueckblickMontag = montagVon(heute());
  if (wochentag(heute()) === 6) {
    document.getElementById("wochenrueckblick").open = true;
  }
  zeigeWochenrueckblick();
}


// ===== Backup (Daten sichern und wieder einspielen) =====
// Alle Einträge liegen nur im localStorage dieses Handys. Wird die App gelöscht oder das
// Handy gewechselt, wären sie weg. Darum kann man sie hier als Datei (JSON) sichern.
// Die Datei entsteht direkt auf dem Gerät, es wird nichts ins Netz geschickt.

// Welche Speicher-Schlüssel ins Backup kommen. Bewusst eine feste Liste: „Mein Tag“ und
// die Gym-App liegen auf derselben Adresse und teilen sich den localStorage, ihre Daten
// sollen hier weder mitgesichert noch beim Einspielen überschrieben werden.
// Neuer Speicher-Schlüssel in der App? Dann hier ergänzen!
const BACKUP_SCHLUESSEL = [
  "checkliste-punkte", "habits-tage", "happy", "mindest-habits", "sport-ziele",
  "tagebuch", "affirmationen-text", "wochen-reflexion",
  "gym-plan", "gym", "gym-review-ok",
  "einstellungen", "wecker", "name", "mail-daten", "todos",
  // kleine Merker, damit einmalige Umstellungen nach dem Einspielen nicht erneut laufen
  "habits-vorlage-eingerichtet", "habits-morgen-ergaenzt", "gym-dehnen-ergaenzt", "tagebuch-bereinigt"
];

// Packt alle Einträge in ein Objekt: { app, format, erstellt, daten: { schluessel: wert } }
function erstelleBackup() {
  const daten = {};
  for (const schluessel of BACKUP_SCHLUESSEL) {
    const text = localStorage.getItem(schluessel);
    if (text !== null) {
      daten[schluessel] = JSON.parse(text);
    }
  }
  return {
    app: "tages-app",
    format: 1,
    version: APP_VERSION,
    erstellt: new Date().toISOString(),
    daten: daten
  };
}

// „Backup speichern“: macht aus dem Objekt eine Datei und bietet sie zum Speichern an
document.getElementById("backup-speichern").addEventListener("click", function () {
  const meldung = document.getElementById("backup-meldung");
  const backup = erstelleBackup();
  const dateiname = "tages-app-backup-" + heute() + ".json";
  // Blob = ein Stück Daten im Speicher, das sich wie eine Datei verhält
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
  const anzahl = Object.keys(backup.daten).length;

  // Auf dem Handy: das Teilen-Menü öffnen („In Dateien sichern“). Das klappt in der
  // installierten App zuverlässiger als ein Download.
  const datei = new File([blob], dateiname, { type: "application/json" });
  if (navigator.canShare && navigator.canShare({ files: [datei] })) {
    navigator.share({ files: [datei], title: dateiname })
      .then(function () { meldung.textContent = "Backup erstellt (" + anzahl + " Bereiche)."; })
      .catch(function () { meldung.textContent = "Abgebrochen, es wurde nichts gespeichert."; });
    return;
  }

  // Sonst (z. B. am PC): ganz normal herunterladen
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = dateiname;
  link.click();
  URL.revokeObjectURL(link.href);
  meldung.textContent = "Backup heruntergeladen: " + dateiname + " (" + anzahl + " Bereiche).";
});

// „Backup einspielen“: öffnet die Dateiauswahl
document.getElementById("backup-einspielen").addEventListener("click", function () {
  document.getElementById("backup-datei").click();
});

// Datei gewählt: lesen, prüfen, nachfragen, dann alle Einträge ersetzen
document.getElementById("backup-datei").addEventListener("change", function (ereignis) {
  const meldung = document.getElementById("backup-meldung");
  const datei = ereignis.target.files[0];
  ereignis.target.value = ""; // damit man dieselbe Datei später nochmal wählen kann
  if (!datei) return;

  datei.text().then(function (text) {
    let backup;
    try {
      backup = JSON.parse(text);
    } catch (fehler) {
      meldung.textContent = "Das ist keine gültige Backup-Datei.";
      return;
    }
    if (!backup || backup.app !== "tages-app" || backup.format !== 1 || typeof backup.daten !== "object") {
      meldung.textContent = "Das ist kein Backup der Tages-App.";
      return;
    }

    const vom = new Date(backup.erstellt).toLocaleString("de-DE");
    const ok = confirm("Backup vom " + vom + " einspielen?\n\n" +
      "Alle jetzigen Einträge werden dadurch ersetzt. Tipp: vorher selbst ein Backup speichern.");
    if (!ok) {
      meldung.textContent = "Abgebrochen, es wurde nichts verändert.";
      return;
    }

    // Ersetzen: was im Backup steht, wird gespeichert, alles andere aus der Liste gelöscht.
    // So sieht die App danach genau so aus wie beim Sichern.
    for (const schluessel of BACKUP_SCHLUESSEL) {
      if (schluessel in backup.daten) {
        speichern(schluessel, backup.daten[schluessel]);
      } else {
        localStorage.removeItem(schluessel);
      }
    }
    meldung.textContent = "Backup eingespielt, lade neu …";
    location.reload();
  });
});


// ===== App-Version und Aktualisieren =====
// Bei jeder Änderung die Nummer hier UND in service-worker.js (LAGER) erhöhen.
const APP_VERSION = "v26";

// Zeigt die laufende Version und – wenn du online bist – die neueste im Netz.
// Während der Abfrage steht ein Platzhalter da (bewegung.js).
function zeigeAppVersion() {
  const anzeige = document.getElementById("app-version");
  anzeige.textContent = "Installiert: " + APP_VERSION;
  starteSkelett(anzeige, ["sk-zeile"]);
  fetch("service-worker.js", { cache: "no-store" })
    .then(function (antwort) { return antwort.text(); })
    .then(function (text) {
      const treffer = text.match(/tages-app-(v\d+)/);
      if (treffer) {
        anzeige.textContent = "Installiert: " + APP_VERSION + " · Neueste online: " + treffer[1] +
          (treffer[1] === APP_VERSION ? " (aktuell)" : " (Update verfügbar)");
      }
    })
    .catch(function () { /* offline: nur die installierte Version zeigen */ })
    .then(function () { deckeAuf(anzeige); });
}

// „App aktualisieren“: holt alle Programm-Dateien frisch aus dem Netz, räumt die alte Kopie
// (Service Worker und Lager) weg und lädt neu. Deine Einträge liegen im localStorage und
// werden dabei NICHT angefasst. Der Knopf wird dabei zum Fortschrittsbalken: gezählt werden
// die wirklich fertig geladenen Dateien und Schritte.
const aktualisierenBalken = fortschrittsKnopf(document.getElementById("app-aktualisieren"));

document.getElementById("app-aktualisieren").addEventListener("click", function () {
  if (aktualisierenBalken.laeuft) return; // Doppelklicks gesperrt
  const meldung = document.getElementById("app-aktualisieren-meldung");
  const dateien = ["index.html", "style.css", "bewegung.js", "klimmzug.js", "app.js", "service-worker.js", "manifest.json"];
  const schritte = dateien.length + 2; // + Service Worker abmelden + Lager leeren
  let erledigt = 0;
  let abgebrochen = false; // Nachzügler eines gescheiterten Versuchs dürfen nichts mehr anzeigen
  const einSchritt = function () {
    if (abgebrochen) return;
    erledigt++;
    aktualisierenBalken.setze(erledigt / schritte, "Aktualisiere … " + erledigt + " von " + schritte);
  };
  meldung.textContent = "";
  aktualisierenBalken.start("Verbinde …");

  // Erst prüfen, dass alles aus dem Netz kommt – sonst bliebe die App ohne Kopie zurück
  Promise.all(dateien.map(function (datei) {
    return fetch(datei, { cache: "reload" }).then(function (antwort) {
      if (!antwort.ok) throw new Error(datei);
      return antwort.blob(); // erst wenn der Inhalt ganz da ist, zählt der Schritt
    }).then(einSchritt);
  })).then(function () {
    const abmelden = "serviceWorker" in navigator
      ? navigator.serviceWorker.getRegistrations().then(function (liste) {
          return Promise.all(liste.map(function (eintrag) { return eintrag.unregister(); }));
        })
      : Promise.resolve();
    return abmelden.then(einSchritt);
  }).then(function () {
    const leeren = window.caches
      ? caches.keys().then(function (namen) {
          return Promise.all(namen
            .filter(function (name) { return name.startsWith("tages-app-"); })
            .map(function (name) { return caches.delete(name); }));
        })
      : Promise.resolve();
    return leeren.then(einSchritt);
  }).then(function () {
    aktualisierenBalken.ende(true, "Fertig ✓");
    // kurz den Erfolg zeigen, dann neu laden – aber nicht mitten ins Tippen hinein
    setTimeout(function () {
      // Ein offenes Übungs-Formular ist noch nicht gespeichert: dann nicht neu laden
      if (document.querySelector(".gym-edit-form")) {
        meldung.textContent = "Geladen. Im Gym ist noch eine Übung offen: erst speichern, die neue Version startet beim nächsten Öffnen.";
        return;
      }
      const sofort = wennNichtGetippt(function () {
        merkeEntwurf();
        location.href = location.pathname + "?neu=" + Date.now();
      });
      if (!sofort) meldung.textContent = "Lädt neu, sobald du fertig getippt hast.";
    }, 900);
  }).catch(function () {
    abgebrochen = true;
    aktualisierenBalken.ende(false, "Fehlgeschlagen");
    meldung.textContent = "Das ging nicht – bist du online? Es wurde nichts verändert.";
  });
});


// ===== Navigation =====

// Zeigt nur den Bereich mit diesem Namen, z. B. zeigeBereich("habits")
function zeigeBereich(name) {
  // Die Einstellungen sind ein Blatt, das sich über „Heute“ legt
  const einstellungen = name === "einstellungen";

  // 1. Alle Bereiche verstecken (das Blatt kümmert sich um sich selbst)
  for (const bereich of document.querySelectorAll("section:not(#einstellungen)")) {
    bereich.classList.add("versteckt");
  }

  // 2. Nur den gewählten Bereich wieder zeigen
  document.getElementById(einstellungen ? "heute" : name).classList.remove("versteckt");
  document.getElementById("einstellungen-knopf")
    .classList.toggle("versteckt", !einstellungen && name !== "heute");
  rolleEinstellungen(einstellungen);

  // 3. Den passenden Knopf unten hervorheben
  for (const knopf of document.querySelectorAll("nav button")) {
    knopf.classList.toggle("aktiv", knopf.dataset.bereich === name);
  }
  bewegePille(true); // Markierung zum aktiven Reiter gleiten lassen (bewegung.js)
  schliesseMenue();

  // 4. Die Startseite jedes Mal neu berechnen – in den anderen Bereichen kann sich ja was geändert haben
  if (name === "heute") {
    zeigeHeute();
  }
  if (name === "body") {
    zeigeBody();
  }
  if (name === "einstellungen") {
    zeigeEinstellungen();
  }
  window.scrollTo(0, 0);
}

// Wenn die App wieder in den Vordergrund kommt (z. B. am nächsten Morgen),
// alles neu aufbauen – sonst stünde noch der gestrige Tag da.
document.addEventListener("visibilitychange", function () {
  if (document.visibilityState === "visible") {
    waehleTag(heute()); // zeigt Habits und Tagebuch wieder für heute
    zeigeTagebuchArchiv();
    zeigeAffirmationen();
    zeigeHeute();
    ladeAutomatisch();
  }
});

// Beim Start einmal versuchen (ohne Schlüssel passiert nichts)
zeigeMailKnopf();
ladeAutomatisch();

// Jeder Knopf in der Leiste ruft beim Antippen zeigeBereich auf
const knoepfe = document.querySelectorAll("nav button");
for (const knopf of knoepfe) {
  knopf.addEventListener("click", function () {
    zeigeBereich(knopf.dataset.bereich);
  });
}

// Beim Start: ausgeschaltete Bereiche ausblenden, Datumsleisten auf heute stellen
// und die Tagesansicht zeigen
wendeReiterAn();
waehleTag(heute());
zeigeBereich(holeEntwurfZurueck() || "heute"); // nach „App aktualisieren“ dort weitermachen


// ===== Offline =====
// Den „Hausmeister“ (service-worker.js) anmelden, falls der Browser das kann
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("service-worker.js", { updateViaCache: "none" });
}
