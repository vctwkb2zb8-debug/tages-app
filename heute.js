// ===== Startseite „Heute“: Tageslauf oben, Wochenbild darunter =====
// Aufbau: Szene (Himmel, Sonne/Mond, Hügel) → Umschalter Morgen/Tag/Abend → Inhalt zur Tageszeit
//         → „Gym diese Woche“ → „Deine Woche“ → „Auf einen Blick“ (Termine, Mails …: infos.js).
//
// Die wichtigste Regel hier: EIN HAKEN EXISTIERT NUR EINMAL. Nichts auf dieser Seite merkt sich selbst,
// ob etwas erledigt ist. Jeder Kreis fragt hakenStand(schluessel), und der liest immer aus dem Speicher
// (habits-tage, todo-liste, tagebuch, gym). Nach jedem Tipp fragen alle Kreise neu (aktualisiereHaken).
// Darum stimmen die Kreise oben, das Wochenbild und die anderen Reiter immer überein.
//
// Diese Datei lädt VOR app.js: hier stehen nur Funktionen und Listener. Beim Laden darf noch nichts
// aus app.js aufgerufen werden (laden, speichern, heute …).

// --- Welcher Tag und welche Tageszeit? ---

const NEUER_TAG_UM = 4;   // bis 4 Uhr nachts gehört der Abend noch zum Vortag

// Der Tag, um den es auf dieser Seite geht (zwischen 0 und 4 Uhr: gestern)
function heuteTag() {
  return new Date().getHours() < NEUER_TAG_UM ? verschiebeTag(heute(), -1) : heute();
}

// "morgen" (4–11 Uhr), "tag" (11–18 Uhr) oder "abend" (18–4 Uhr)
function zeitNachUhr() {
  const stunde = new Date().getHours();
  if (stunde < NEUER_TAG_UM || stunde >= 18) return "abend";
  return stunde < 11 ? "morgen" : "tag";
}

const ZEITEN = [["morgen", "Morgen"], ["tag", "Tag"], ["abend", "Abend"]];
const HIMMEL = { morgen: "#5b2f24", tag: "#1f5068", abend: "#1c2448" };   // auch für die Statusleiste

let zeitWahl = null;      // von Hand gewählt (Umschalter); null = nach der Uhr
let naechstesTodoUhr = null;

function heuteZeit() {
  return zeitWahl || zeitNachUhr();
}

// Beim nächsten Öffnen der App gilt wieder die Uhrzeit (ruft app.js auf)
function vergissZeitWahl() {
  zeitWahl = null;
}

// Die Farben der Tageszeit gelten für die ganze App: style.css liest sie an <html data-zeit="…">,
// die Statusleiste oben bekommt die Himmelsfarbe.
function setzeTageszeit() {
  document.documentElement.dataset.zeit = heuteZeit();
  document.querySelector('meta[name="theme-color"]').content = HIMMEL[heuteZeit()];
}

// Jeder Reiter trägt oben eine kleine Landschaft. Das Bild (Sonne und Hügel) ist dasselbe wie auf „Heute“.
for (const kopf of document.querySelectorAll(".szene-klein")) {
  kopf.prepend(document.querySelector("#szene .szene-bild").cloneNode(true));
}


// --- Haken: der Stand kommt immer frisch aus dem Speicher ---
// Schlüssel: "habit:<id>", "todo:<id>", "todos", "tagebuch", "gym"

// Gym zählt, wenn etwas eingetragen wurde ODER das Habit „Krafttraining“ abgehakt ist
function gymErledigt(datum) {
  return gymTrainiert(datum) || habitTag(datum).krafttraining === "x";
}

function tagebuchErledigt(datum) {
  const tag = laden("tagebuch", {})[datum];
  if (!tag) return false;
  return [].concat(tag.dankbar || [], tag.fuerMich || []).some(function (z) { return z && z.trim() !== ""; });
}

// To-dos haben kein Datum. Darum merkt sich „todo-tage“, an welchen Tagen alle erledigt waren,
// z. B. { "2027-01-01": "x" }. Ruft speichereTodos() in todos.js auf und die Startseite beim Anzeigen.
function merkeTodoTag() {
  const liste = ladeTodos();
  if (liste.length === 0) return;   // aufgeräumt: was für heute gemerkt ist, bleibt
  const fertig = liste.every(function (t) { return t.erledigt; });
  const tage = laden("todo-tage", {});
  const tag = heuteTag();
  if (fertig === (tage[tag] === "x")) return;
  if (fertig) tage[tag] = "x"; else delete tage[tag];
  speichern("todo-tage", tage);
}

// Gibt "x" (erledigt), "/" (teilweise, nur Habits) oder "" (offen) zurück
function hakenStand(schluessel, datum) {
  const tag = datum || heuteTag();
  const teile = schluessel.split(":");
  const id = teile.slice(1).join(":");
  if (teile[0] === "habit") return habitTag(tag)[id] || "";
  if (teile[0] === "gym") return gymErledigt(tag) ? "x" : "";
  if (teile[0] === "tagebuch") return tagebuchErledigt(tag) ? "x" : "";
  if (teile[0] === "todo") {
    const todo = ladeTodos().find(function (t) { return t.id === id; });
    return todo && todo.erledigt ? "x" : "";
  }
  if (teile[0] === "todos") {
    if (tag !== heuteTag()) return laden("todo-tage", {})[tag] || "";
    const liste = ladeTodos();
    return liste.length > 0 && liste.every(function (t) { return t.erledigt; }) ? "x" : "";
  }
  return "";
}

// Ein Tipp: offen → erledigt → offen. Habits gehen wie im Reiter: leer → ✓ → ½ → leer
// (nur die Affirmation nicht: gelesen oder nicht gelesen)
function kippeHaken(schluessel) {
  const teile = schluessel.split(":");
  const id = teile.slice(1).join(":");
  const stand = hakenStand(schluessel);
  const neu = teile[0] === "habit" && id !== "affirmationen"
    ? { "": "x", "x": "/", "/": "" }[stand]
    : stand === "x" ? "" : "x";

  if (teile[0] === "todos") return oeffneBereichAmTag("todos");
  if (teile[0] === "tagebuch") return oeffneBereichAmTag("tagebuch");

  if (teile[0] === "todo") {
    const liste = ladeTodos();
    const todo = liste.find(function (t) { return t.id === id; });
    if (!todo) return;
    todo.erledigt = neu === "x";
    speichereTodos(liste);
    planeNaechstesTodo();
  } else if (teile[0] === "gym") {
    // Stehen schon Sätze im Gym, löscht ein Tipp sie nicht: er zeigt sie
    if (gymTrainiert(heuteTag())) return oeffneBereichAmTag("gym");
    setzeHabit(heuteTag(), "krafttraining", neu);
  } else {
    setzeHabit(heuteTag(), id, neu);
  }

  aktualisiereHaken();
  // Die anderen Reiter zeigen denselben Haken
  zeigeHabits();
  if (id === "affirmationen") zeigeAffirmationen();
  zeigeInfos();   // z. B. „Laufen 1 von 2“
}

// Öffnet einen Reiter und stellt ihn auf den Tag dieser Seite
function oeffneBereichAmTag(bereich) {
  zeigeBereich(bereich);
  if (gewaehlterTag !== heuteTag()) waehleTag(heuteTag());
}


// --- Lebendige Teile: alles, was sich nach einem Haken ändern kann ---
// lebendig(element, zeichne) führt zeichne() sofort aus und nach jedem Haken wieder. Die Elemente
// bleiben dabei stehen, nur ihre Klassen und Texte ändern sich. So laufen die Übergänge weich.
let lebendige = [];

function lebendig(element, zeichne) {
  lebendige.push({ element: element, zeichne: zeichne });
  zeichne();
  return element;
}

function aktualisiereHaken() {
  lebendige = lebendige.filter(function (l) { return l.element.isConnected; });   // Abgebautes vergessen
  for (const l of lebendige) l.zeichne();
}

// Kleine Hilfe: Element mit Klasse und Text
function baue(art, klasse, text) {
  const element = document.createElement(art);
  if (klasse) element.className = klasse;
  if (text !== undefined) element.textContent = text;
  if (art === "button") element.type = "button";
  return element;
}

// Steckt im Namen ein Wort mit mehr als so vielen Buchstaben? Dann wird die Schrift etwas kleiner.
function langesWort(name, grenze) {
  return name.split(/\s+/).some(function (wort) { return wort.length > grenze; });
}

// Ein Knopf, der einen Haken zeigt und umschaltet. Klassen: „an“ = erledigt, „halb“ = teilweise
function hakenKnopf(klasse, schluessel, beschriftung) {
  const knopf = baue("button", klasse);
  if (beschriftung) knopf.setAttribute("aria-label", beschriftung);
  knopf.addEventListener("click", function () { kippeHaken(schluessel); });
  return lebendig(knopf, function () {
    const stand = hakenStand(schluessel);
    knopf.classList.toggle("an", stand === "x");
    knopf.classList.toggle("halb", stand === "/");
    knopf.setAttribute("aria-pressed", stand === "x" ? "true" : stand === "/" ? "mixed" : "false");
  });
}


// --- Was steht im Wochenbild? ---

// Habits, die eine eigene Zeile haben. Affirmationen und Krafttraining sind auch Habits,
// stehen aber schon als „Affirmation“ und „Gym“ da: sonst gäbe es denselben Haken doppelt.
function heuteHabits() {
  if (!kastenAn("habits")) return [];
  const doppelt = [];
  if (affirmationZeigen()) doppelt.push("affirmationen");
  if (kastenAn("training")) doppelt.push("krafttraining");
  return ladeHabits().filter(function (h) { return !doppelt.includes(h.id); });
}

// Affirmationen zählen erst, wenn es einen Text gibt oder das Habit in der Liste steht
function affirmationZeigen() {
  return kastenAn("affirmationen") && (affirmationsSaetze().length > 0 ||
    ladeHabits().some(function (h) { return h.id === "affirmationen"; }));
}

// Wie oft war etwas diese Woche schon (Montag bis heute)?
function zaehleWoche(schluessel) {
  let anzahl = 0;
  for (let d = montagVon(heuteTag()); d <= heuteTag(); d = verschiebeTag(d, 1)) {
    if (hakenStand(schluessel, d) === "x") anzahl++;
  }
  return anzahl;
}

// Die Zeilen von oben nach unten. ziel = Wochenziel (sonst täglich)
function wochenZeilen() {
  const zeilen = [];
  if (affirmationZeigen()) zeilen.push({ schluessel: "habit:affirmationen", name: "Affirmation" });

  const ziele = {};
  for (const z of sportZiele()) ziele[z.id] = z.soll;
  for (const h of heuteHabits()) {
    zeilen.push({ schluessel: "habit:" + h.id, name: h.name, ziel: ziele[h.id] });
  }
  if (kastenAn("todos") && ladeTodos().length > 0) zeilen.push({ schluessel: "todos", name: "To-dos" });
  if (kastenAn("tagebuch")) zeilen.push({ schluessel: "tagebuch", name: "Tagebuch" });
  if (kastenAn("training")) zeilen.push({ schluessel: "gym", name: "Gym", ziel: gymProWoche() });
  return zeilen;
}

// Die kleine Zeile unter dem Namen: „täglich“, „1 von 3“ oder „2 offen“
function zeilenStand(zeile) {
  if (zeile.schluessel === "todos") {
    const offen = ladeTodos().filter(function (t) { return !t.erledigt; }).length;
    return offen === 0 ? "erledigt" : offen + " offen";
  }
  return zeile.ziel ? zaehleWoche(zeile.schluessel) + " von " + zeile.ziel : "täglich";
}

// Zählt eine Zeile heute mit? Ein erreichtes Wochenziel ist keine offene Aufgabe mehr.
function zaehltHeute(zeile) {
  return !zeile.ziel || hakenStand(zeile.schluessel) === "x" || zaehleWoche(zeile.schluessel) < zeile.ziel;
}

function wochenText() {
  const zeilen = wochenZeilen().filter(zaehltHeute);
  if (zeilen.length === 0) return "Für heute ist nichts offen.";
  const offen = zeilen.filter(function (z) { return hakenStand(z.schluessel) !== "x"; }).length;
  return offen === 0 ? "Für heute ist alles erledigt." : "Heute noch " + offen + " von " + zeilen.length + " offen.";
}


// --- 1. Szene: genau ein Hauptinhalt ---

// Alle Sätze aus dem Affirmationen-Text (ohne Überschriften „#“ und Zeichen am Anfang)
function affirmationsSaetze() {
  return laden("affirmationen-text", "").split("\n")
    .map(function (zeile) { return zeile.trim().replace(/^[-*•]\s*/, ""); })
    .filter(function (zeile) { return zeile !== "" && !zeile.startsWith("#"); })
    .map(function (zeile) { return zeile.replace(/^!+\s*/, ""); })
    .filter(Boolean);
}

// Jeden Tag ein anderer Satz, der Reihe nach. Derselbe Tag zeigt immer denselben.
function satzDesTages() {
  const saetze = affirmationsSaetze();
  if (saetze.length === 0) return null;
  return saetze[tageZwischen("2027-01-01", heuteTag()) < 0 ? 0 : tageZwischen("2027-01-01", heuteTag()) % saetze.length];
}

// Die große Überschrift. Lange Texte werden kleiner, damit sie in die Szene passen.
// stufen = ab so vielen Zeichen eine Stufe kleiner
function szenenTitel(text, stufen) {
  const titel = baue("h2", "szene-titel", text);
  const stufe = stufen.filter(function (grenze) { return text.length > grenze; }).length;
  if (stufe > 0) titel.classList.add("stufe-" + stufe);
  return titel;
}

// Weißer Knopf mit Haken: „Gelesen“ → „Gelesen ✓“
function szenenHaken(schluessel, offen, fertig) {
  const knopf = hakenKnopf("szene-knopf", schluessel);
  return lebendig(knopf, function () {
    knopf.textContent = hakenStand(schluessel) === "x" ? fertig : offen;
  });
}

function szeneMorgen() {
  const satz = kastenAn("affirmationen") ? satzDesTages() : null;
  if (satz) return [szenenTitel(satz, [60, 110, 180]), szenenHaken("habit:affirmationen", "Gelesen", "Gelesen ✓")];

  const teile = [szenenTitel("Guten Morgen", [60])];
  if (kastenAn("affirmationen")) {
    const knopf = baue("button", "szene-knopf", "Affirmation eintragen");
    knopf.addEventListener("click", function () {
      zeigeBereich("tagebuch");
      setzeDetails(document.getElementById("affirmationen"), true);
      setzeDetails(document.getElementById("affirmationen-bearbeiten"), true);
      document.getElementById("affirmationen-eingabe").focus();
    });
    teile.push(knopf);
  }
  return teile;
}

function szeneTag() {
  const stufen = [26, 50, 90];   // neben der Sonne ist weniger Platz
  // Training ist dran, solange das Wochenziel offen ist (oder wenn heute schon trainiert wurde)
  const gymDran = kastenAn("training") && (gymErledigt(heuteTag()) || zaehleWoche("gym") < gymProWoche());
  if (gymDran) {
    return [
      szenenTitel("Heute ist " + gymName(ladeGymPlan(), gymEinheit(heuteTag())) + " dran.", stufen),
      szenenHaken("gym", "Training abhaken", "Erledigt ✓")
    ];
  }

  const todo = kastenAn("todos") ? ladeTodos().find(function (t) { return !t.erledigt; }) : null;
  if (!todo) return [szenenTitel("Für heute ist nichts offen.", stufen)];
  const knopf = szenenHaken("todo:" + todo.id, "Erledigt", "Erledigt ✓");
  knopf.dataset.todo = todo.id;   // daran erkennt planeNaechstesTodo(), was oben steht
  return [szenenTitel(todo.text, stufen), knopf];
}

// Ist das große To-do oben erledigt: kurz den Haken zeigen, dann kommt das nächste
function planeNaechstesTodo() {
  clearTimeout(naechstesTodoUhr);
  naechstesTodoUhr = setTimeout(function () {
    const knopf = document.querySelector("#szene-inhalt [data-todo]");
    if (knopf && hakenStand("todo:" + knopf.dataset.todo) === "x") zeigeSzene(true);
  }, 900);
}

// „Was war heute gut?“ ist der erste Eintrag bei „Wofür ich dankbar bin“ im Tagebuch
function szeneAbend() {
  if (!kastenAn("tagebuch")) return [szenenTitel("Guten Abend", [60])];
  const feld = baue("textarea", "szene-feld");
  feld.placeholder = "Ein Satz reicht.";
  feld.setAttribute("aria-label", "Tagebuch: Was war heute gut?");
  feld.enterKeyHint = "done";
  const datum = heuteTag();   // der Tag, an dem das Feld geöffnet wurde, auch wenn es beim Tippen 4 Uhr wird
  const gespeichert = laden("tagebuch", {})[datum];
  feld.value = (gespeichert && gespeichert.dankbar && gespeichert.dankbar[0]) || "";
  feld.addEventListener("keydown", function (ereignis) {
    if (ereignis.key === "Enter" && !ereignis.isComposing) { ereignis.preventDefault(); feld.blur(); }   // fertig: Tastatur zu
  });
  feld.addEventListener("input", function () {
    const tagebuch = laden("tagebuch", {});
    const tag = tagebuch[datum] || leererTagebuchTag();
    if (!tag.dankbar || tag.dankbar.length === 0) tag.dankbar = [""];
    tag.dankbar[0] = feld.value.replace(/\s*\n\s*/g, " ");   // im Tagebuch ist es ein einzeiliges Feld
    tagebuch[datum] = tag;
    speichern("tagebuch", tagebuch);
    aktualisiereHaken();
    zeigeTagebuch();   // der Reiter Tagebuch zeigt denselben Text
  });
  feld.addEventListener("change", zeigeTagebuchArchiv);
  return [szenenTitel("Was war heute gut?", [60]), feld];
}

// Baut den Hauptinhalt. weich = neuer Inhalt blendet ein (nach einem Tipp)
function zeigeSzene(weich) {
  const inhalt = document.getElementById("szene-inhalt");
  // Wer gerade tippt, wird nicht gestört (z. B. wenn im Hintergrund Daten ankommen)
  if (!weich && inhalt.contains(document.activeElement) && document.activeElement.matches("textarea")) return;
  const bauen = { morgen: szeneMorgen, tag: szeneTag, abend: szeneAbend }[heuteZeit()];
  inhalt.replaceChildren.apply(inhalt, bauen());
  if (weich) blendeEin(inhalt);
}

function blendeEin(element) {
  element.animate(
    wenigBewegung.matches ? [{ opacity: 0 }, { opacity: 1 }]
      : [{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }],
    { duration: wenigBewegung.matches ? 120 : ZEIT, easing: WECHSEL_KURVE });
}


// --- 2. Umschalter „Morgen, Tag, Abend“ ---

function zeigeZeitWahl() {
  const leiste = document.getElementById("zeit-wahl");
  leiste.replaceChildren();
  for (const [zeit, name] of ZEITEN) {
    const knopf = baue("button", "", name);
    knopf.setAttribute("aria-pressed", zeit === heuteZeit() ? "true" : "false");
    knopf.addEventListener("click", function () { waehleZeit(zeit); });
    leiste.append(knopf);
  }
}

function waehleZeit(zeit) {
  if (zeit === heuteZeit()) return;
  const seite = document.getElementById("heute");
  // Was darunter steht, gleitet an seinen neuen Platz, falls der Inhalt höher oder niedriger wird
  const orte = merkeOrte([document.getElementById("gym-woche"), document.getElementById("wochenbild"),
    document.getElementById("heute-mehr")]);
  zeitWahl = zeit;
  seite.classList.add("weich");   // ab jetzt wechseln die Farben weich (beim Öffnen stehen sie sofort)
  setzeTageszeit();
  document.querySelectorAll("#zeit-wahl button").forEach(function (knopf, i) {
    knopf.setAttribute("aria-pressed", ZEITEN[i][0] === zeit ? "true" : "false");
  });
  zeigeSzene(true);
  zeigeTagInhalt(true);
  gleiteNach(orte);
}


// --- 3. Inhalt passend zur Tageszeit ---

// Symbol zu einem Habit: das erste Wort, das im Namen vorkommt, gewinnt
const HABIT_BILDER = [
  [/wasser|trinken/, "wasser"], [/handy|bildschirm|social media/, "handy"], [/affirm|aufsteh/, "sonne"],
  [/fr(ü|ue)hst|mittag|abendess|essen|kochen|mahlzeit/, "besteck"], [/lesen|buch/, "lesen"],
  [/lernen|schreiben/, "stift"], [/laufen|joggen|spazier|schritte/, "schuh"],
  [/dehn|mobility|yoga|haltung/, "dehnen"], [/schwimm/, "stress"], [/radfahren|fahrrad/, "rad"],
  [/gym|kraft|training/, "hantel"], [/schlaf|bett/, "mond"], [/medikament|medizin|tablette|vitamin/, "pille"],
  [/achtsam|meditat|atmen/, "wind"], [/sozial|freund|famil/, "personen"], [/reflekt|gedanken/, "blase"]
];

// Gibt es kein passendes Symbol, steht der erste Buchstabe im Kreis
function habitBild(name) {
  const klein = name.toLowerCase();
  const treffer = HABIT_BILDER.find(function (paar) { return paar[0].test(klein); });
  if (treffer) return symbol(treffer[1]);
  return baue("span", "kreis-buchstabe", (name.match(/\p{L}/u) || [name.charAt(0)])[0].toUpperCase());
}

// Runde Habits. Bis vier stehen nebeneinander, mehr lassen sich seitlich schieben (Herz-Habits zuerst).
function habitKreise() {
  const alle = heuteHabits();
  if (alle.length === 0) {
    if (!kastenAn("habits")) return [];
    const knopf = baue("button", "heute-textknopf", "Erstes Habit anlegen");
    knopf.addEventListener("click", function () { zeigeBereich("habits"); });
    return [baue("p", "heute-gross", "Noch keine Habits"), knopf];
  }
  const mindest = ladeEinstellungen().mindest;
  const istHerz = function (h) { return mindest.includes(h.id); };
  const sortiert = alle.filter(istHerz).concat(alle.filter(function (h) { return !istHerz(h); }));

  const reihe = baue("div", "habit-kreise" + (sortiert.length > 4 ? " viele" : ""));
  for (const h of sortiert) {
    const knopf = hakenKnopf("habit-kreis", "habit:" + h.id);
    const kreis = baue("span", "kreis");
    kreis.append(habitBild(h.name), baue("span", "kreis-halb", "½"));
    knopf.append(kreis, baue("span", "kreis-name" + (langesWort(h.name, 10) ? " lang" : ""), h.name));
    reihe.append(knopf);
  }
  return [reihe];
}

const TODOS_AUF_HEUTE = 5;

// Offene To-dos zum direkten Abhaken. Ist der Reiter To-dos aus, stehen hier die Habits.
function todoZeilen() {
  if (!kastenAn("todos")) return habitKreise();
  const offen = ladeTodos().filter(function (t) { return !t.erledigt; });
  if (offen.length === 0) {
    return [baue("p", "heute-gross", ladeTodos().length ? "Alle To-dos erledigt" : "Keine To-dos offen")];
  }
  const liste = baue("div", "heute-todos");
  for (const t of offen.slice(0, TODOS_AUF_HEUTE)) {
    const knopf = hakenKnopf("heute-todo", "todo:" + t.id);
    const ring = baue("span", "ring");
    ring.append(symbol("haken"));
    knopf.append(ring, baue("span", "", t.text));
    liste.append(knopf);
  }
  if (offen.length > TODOS_AUF_HEUTE) {
    const mehr = baue("button", "heute-textknopf", "Noch " + (offen.length - TODOS_AUF_HEUTE) + " weitere");
    mehr.addEventListener("click", function () { zeigeBereich("todos"); });
    liste.append(mehr);
  }
  return [liste];
}

function abendZeilen() {
  const teile = [];
  const habits = heuteHabits();
  if (habits.length > 0) {
    const zahl = baue("p", "heute-gross");
    teile.push(lebendig(zahl, function () {
      const fertig = habits.filter(function (h) { return hakenStand("habit:" + h.id) === "x"; }).length;
      zahl.textContent = fertig + " von " + habits.length + " Habits geschafft";
    }));
    // Sind alle Herz-Habits (Mindestanforderungen) erledigt, ist der Tag ein Erfolg
    const mindest = ladeEinstellungen().mindest;
    const herzen = ladeHabits().filter(function (h) { return mindest.includes(h.id); });
    if (herzen.length > 0) {
      const erfolg = baue("p", "heute-neben", "Alle Herz-Habits geschafft. Ein erfolgreicher Tag.");
      teile.push(lebendig(erfolg, function () {
        erfolg.classList.toggle("versteckt",
          !herzen.every(function (h) { return hakenStand("habit:" + h.id) === "x"; }));
      }));
    }
  }
  if (kastenAn("schlaf")) {
    const ohneNull = function (uhrzeit) { return uhrzeit.replace(/^0(\d)/, "$1"); };   // "07:00" → "7:00"
    const wecker = laden("wecker", "08:00");
    teile.push(baue("p", "heute-neben", "Wecker " + ohneNull(wecker) + ". Für acht Stunden Schlaf um " +
      ohneNull(lichtAus(wecker)) + " ins Bett."));
  }
  return teile;
}

function zeigeTagInhalt(weich) {
  const inhalt = document.getElementById("tag-inhalt");
  // Beim stillen Neuaufbau bleibt die Habit-Reihe dort, wohin man sie geschoben hat
  const alteReihe = inhalt.querySelector(".habit-kreise");
  const geschoben = !weich && alteReihe ? alteReihe.scrollLeft : 0;
  const bauen = { morgen: habitKreise, tag: todoZeilen, abend: abendZeilen }[heuteZeit()];
  inhalt.replaceChildren.apply(inhalt, bauen());
  const reihe = inhalt.querySelector(".habit-kreise");
  if (reihe) reihe.scrollLeft = geschoben;
  if (weich) blendeEin(inhalt);
}


// --- 4. „Gym diese Woche“ ---

function zeigeGymWoche() {
  const bereich = document.getElementById("gym-woche");
  bereich.replaceChildren();
  bereich.classList.toggle("versteckt", !kastenAn("training"));
  if (!kastenAn("training")) return;

  const kopf = baue("div", "gym-woche-kopf");
  const stand = baue("span");
  kopf.append(baue("span", "", "Gym diese Woche"), stand);
  lebendig(stand, function () { stand.textContent = zaehleWoche("gym") + " von " + gymProWoche(); });

  const tage = baue("div", "gym-woche-tage");
  const montag = montagVon(heuteTag());
  WOCHENTAG_KURZ.forEach(function (name, i) {
    const datum = verschiebeTag(montag, i);
    const kreis = baue("span", "gym-tag" + (datum === heuteTag() ? " heute" : ""), name);
    kreis.setAttribute("role", "img");
    tage.append(lebendig(kreis, function () {
      const an = datum <= heuteTag() && gymErledigt(datum);
      kreis.classList.toggle("an", an);
      kreis.setAttribute("aria-label", name + (an ? ": trainiert" : ": kein Training"));
    }));
  });
  bereich.append(kopf, tage);
}


// --- 5. „Deine Woche“: das Wochenbild ---

function zeigeWochenbild() {
  const bereich = document.getElementById("wochenbild");
  bereich.replaceChildren();
  const zeilen = kastenAn("wochenrueckblick") ? wochenZeilen() : [];
  bereich.classList.toggle("versteckt", zeilen.length === 0);
  if (zeilen.length === 0) return;

  const text = baue("p", "woche-text");
  lebendig(text, function () { text.textContent = wochenText(); });

  const montag = montagVon(heuteTag());
  const heuteNr = wochentag(heuteTag());   // 0 = Montag … 6 = Sonntag
  const tafel = baue("div", "woche-tafel");
  // Spalten: Name, dann sieben Tage; die heutige ist breiter und farbig hinterlegt
  tafel.style.setProperty("--spalten", "minmax(0, 1fr) " + WOCHENTAG_KURZ.map(function (name, i) {
    return i === heuteNr ? "var(--spalte-heute)" : "var(--spalte)";
  }).join(" "));

  const farbe = baue("div", "woche-reihe woche-farbe");
  farbe.setAttribute("aria-hidden", "true");
  const saeule = baue("span");
  saeule.style.gridColumn = String(heuteNr + 2);
  farbe.append(saeule);

  const kopf = baue("div", "woche-reihe woche-kopf");
  kopf.append(baue("span"));
  WOCHENTAG_KURZ.forEach(function (name, i) {
    const tag = baue("span", i === heuteNr ? "heute" : "");
    tag.append(name, document.createElement("br"), String(Number(verschiebeTag(montag, i).slice(8, 10))));
    kopf.append(tag);
  });
  tafel.append(farbe, kopf);

  for (const zeile of zeilen) {
    const reihe = baue("div", "woche-reihe");
    const links = baue("span", "woche-name");
    const stand = baue("span", "woche-stand");
    lebendig(stand, function () { stand.textContent = zeilenStand(zeile); });
    links.append(baue("span", "woche-titel" + (langesWort(zeile.name, 12) ? " lang" : ""), zeile.name), stand);
    reihe.append(links);

    for (let i = 0; i < 7; i++) {
      if (i === heuteNr) {
        const oeffnet = zeile.schluessel === "todos" || zeile.schluessel === "tagebuch";
        const knopf = hakenKnopf("woche-heute", zeile.schluessel, zeile.name + (oeffnet ? " öffnen" : " heute abhaken"));
        const ring = baue("span", "ring");
        ring.append(symbol("haken"), baue("span", "halb-zeichen", "½"));
        knopf.append(ring);
        reihe.append(knopf);
        continue;
      }
      // Andere Tage: großer Punkt = erledigt, mittlerer = teilweise, kleiner = nicht oder noch nicht dran
      const punkt = baue("span", "punkt");
      if (i > heuteNr) {
        punkt.classList.add("kommt");
        punkt.setAttribute("aria-hidden", "true");
      } else {
        const war = hakenStand(zeile.schluessel, verschiebeTag(montag, i));
        if (war === "x") punkt.classList.add("an");
        if (war === "/") punkt.classList.add("halb");
        punkt.setAttribute("role", "img");
        punkt.setAttribute("aria-label", WOCHENTAG_KURZ[i] + ": " +
          (war === "x" ? "erledigt" : war === "/" ? "teilweise" : "nicht erledigt"));
      }
      reihe.append(punkt);
    }
    tafel.append(reihe);
  }
  bereich.append(baue("h2", "", "Deine Woche"), text, tafel);
}


// --- Alles zusammen (ruft zeigeHeute in app.js auf) ---

function zeigeTageslauf() {
  merkeTodoTag();
  const seite = document.getElementById("heute");
  seite.classList.remove("weich");
  setzeTageszeit();
  document.getElementById("heute-datum").textContent = new Date(heuteTag() + "T00:00")
    .toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" });
  zeigeWetter();
  zeigeSzene(false);
  zeigeZeitWahl();
  zeigeTagInhalt(false);
  zeigeGymWoche();
  zeigeWochenbild();
  aktualisiereHaken();   // vergisst nebenbei die Teile der alten Seite
}
