// ===== Bewegung: die Animationen der App =====
// Diese Datei lädt VOR app.js und stellt nur Werkzeuge bereit; app.js benutzt sie.
// Alle Bewegungen laufen über transform, opacity oder clip-path (das kann das Handy flüssig),
// lassen sich jederzeit unterbrechen und werden bei „Bewegung reduzieren“ stark zurückgenommen.

// Ohne diese (leere) Zeile zeigt Safari auf dem iPhone beim Antippen keine Rückmeldung (:active)
document.addEventListener("touchstart", function () {}, { passive: true });

// Hat man im Handy „Bewegung reduzieren“ eingeschaltet?
const wenigBewegung = window.matchMedia("(prefers-reduced-motion: reduce)");

// Gemeinsame Zeiten (Millisekunden) und Kurven für Bewegungen, die in JavaScript laufen.
// Sie sind dieselben wie die CSS-Variablen --zeit-kurz, --zeit, --zeit-lang, --kurve-raus
// ganz oben in style.css; wer eine ändert, ändert beide.
const ZEIT_KURZ = 200;
const ZEIT = 350;
const ZEIT_LANG = 500;
const KURVE_RAUS = "cubic-bezier(0.5, 0, 0.75, 0)";

// Für scrollIntoView: weich scrollen, außer bei „Bewegung reduzieren“
function scrollArt() {
  return wenigBewegung.matches ? "auto" : "smooth";
}


// --- Kleine Leiste über der Navigation: kurzer Hinweis oder „Rückgängig“ ---
let leisteUhr = null;

function holeLeiste() {
  let leiste = document.querySelector(".melde-leiste");
  if (!leiste) {
    leiste = document.createElement("div");
    leiste.className = "melde-leiste";
    leiste.setAttribute("role", "status");
    const text = document.createElement("span");
    const knopf = document.createElement("button");
    knopf.type = "button";
    knopf.textContent = "Rückgängig";
    knopf.addEventListener("click", function () {
      const aktion = leiste.aktion;
      versteckeLeiste();
      if (aktion) aktion();
    });
    leiste.append(text, knopf);
    document.body.append(leiste);
    leiste.getBoundingClientRect(); // Startzustand festhalten, sonst gäbe es keine Bewegung
  }
  return leiste;
}

// aktion = Funktion zum Rückgängigmachen oder null (dann nur ein Hinweis)
function zeigeLeiste(text, aktion, dauer) {
  const leiste = holeLeiste();
  clearTimeout(leisteUhr);
  leiste.aktion = aktion;
  leiste.querySelector("span").textContent = text;
  leiste.querySelector("button").classList.toggle("versteckt", !aktion);
  leiste.classList.add("da");
  leisteUhr = setTimeout(versteckeLeiste, dauer);
}

function versteckeLeiste() {
  const leiste = holeLeiste();
  clearTimeout(leisteUhr);
  leiste.aktion = null;
  leiste.classList.remove("da");
}

function zeigeRueckgaengig(text, aktion) {
  zeigeLeiste(text, aktion, 5000);
}


// --- 1. Gedrückt halten zum Bestätigen (Löschen) ---
// Die ganze Zeile füllt sich 1 Sekunde lang von links nach rechts (so sieht man es neben dem Daumen).
// Lässt man früher los, läuft die Füllung zurück und nichts passiert. Danach gibt es „Rückgängig“.
const HALTE_DAUER = 1000; // Millisekunden, passend zur transition im CSS

function halteZumBestaetigen(knopf, beschreibung, aktion) {
  knopf.classList.add("halten");
  knopf.setAttribute("aria-label", beschreibung + " – 1 Sekunde gedrückt halten");
  let uhr = null;
  let flaeche = null; // was sich füllt: die Zeile, sonst der Knopf selbst

  const start = function () {
    if (uhr !== null) return; // läuft schon
    flaeche = knopf.closest("li, .gym-edit-zeile, .tagebuch-zeile") || knopf;
    flaeche.classList.add("halte-flaeche");
    flaeche.getBoundingClientRect(); // erst den leeren Zustand festhalten
    flaeche.classList.add("haelt");
    uhr = setTimeout(function () {
      uhr = null;
      flaeche.classList.remove("haelt");
      aktion();
    }, HALTE_DAUER);
  };
  const abbrechen = function () {
    clearTimeout(uhr);
    uhr = null;
    if (flaeche) flaeche.classList.remove("haelt");
  };
  // Selbst zu früh losgelassen (nicht durch Scrollen): erklären, wie es geht
  const losgelassen = function () {
    if (uhr === null) return;
    abbrechen();
    const leiste = document.querySelector(".melde-leiste.da");
    if (!leiste || !leiste.aktion) { // ein offenes „Rückgängig“ nicht verdrängen
      zeigeLeiste("Zum Entfernen gedrückt halten", null, 2000);
    }
  };
  const istTaste = function (ereignis) { return ereignis.key === "Enter" || ereignis.key === " "; };

  knopf.addEventListener("pointerdown", function (ereignis) {
    if (ereignis.button === 0) start();
  });
  // Finger oder Maus rutscht vom Knopf herunter → abbrechen
  knopf.addEventListener("pointermove", function (ereignis) {
    const r = knopf.getBoundingClientRect();
    if (ereignis.clientX < r.left || ereignis.clientX > r.right || ereignis.clientY < r.top || ereignis.clientY > r.bottom) {
      abbrechen();
    }
  });
  knopf.addEventListener("pointerup", losgelassen);
  for (const art of ["pointerleave", "pointercancel", "blur"]) {
    knopf.addEventListener(art, abbrechen);
  }
  // Tastatur: Enter oder Leertaste gedrückt halten
  knopf.addEventListener("keydown", function (ereignis) {
    if (!istTaste(ereignis)) return;
    ereignis.preventDefault();
    if (!ereignis.repeat) start();
  });
  knopf.addEventListener("keyup", function (ereignis) {
    if (!istTaste(ereignis)) return;
    ereignis.preventDefault();
    losgelassen();
  });
  // langes Drücken soll auf dem Handy kein Kontextmenü öffnen
  knopf.addEventListener("contextmenu", function (ereignis) { ereignis.preventDefault(); });
}


// --- 2. Die Markierung hinter dem aktiven Reiter ---
// Sie ist so breit wie die ganze Leiste und wird mit clip-path auf den aktiven Knopf zugeschnitten.
// Beide Kanten hängen an je einer Feder. Die vordere ist straffer als die hintere, darum dehnt sich
// die Markierung kurz, und mit FEDER_ZETA < 1 schwingt sie am Ziel ein winziges Stück über und federt
// zurück. Wechselt man mitten in der Bewegung, behält jede Kante ihre Geschwindigkeit und dreht weich
// um, statt schlagartig stehen zu bleiben.
const FEDER_VORNE = 0.26;  // Sekunden: kleiner = schneller am Ziel
const FEDER_HINTEN = 0.45;
const FEDER_KURZ = 0.18;
const FEDER_ZETA = 0.7;    // < 1: schwingt ein wenig über (kleines Federn); 1 = ohne Nachwippen
const PILLE_RAND = 2;      // so viele px bleiben zwischen Markierung und Rand des Knopfs frei
const pillenKanten = {
  links: { x: 0, v: 0, ziel: 0, zeit: FEDER_VORNE, zeta: FEDER_ZETA },
  rechts: { x: 0, v: 0, ziel: 0, zeit: FEDER_VORNE, zeta: FEDER_ZETA }
};
let pillenBild = null; // laufendes requestAnimationFrame
let pillenZeit = 0;
let pillenLeiste = 0; // Breite der Leiste beim letzten Stellen

function pillenForm(links, rechts) {
  return "inset(0px " + rechts + "px 0px " + links + "px round 25px)";
}

// Rechnet eine Kante um dt Sekunden weiter (x = Ort, v = Geschwindigkeit)
// zeta (optional) < 1: schwingt über das Ziel hinaus und federt zurück; sonst ohne Nachwippen
function federSchritt(kante, dt) {
  const w = 2 * Math.PI / kante.zeit;
  const abstand = kante.x - kante.ziel;
  if (kante.zeta && kante.zeta < 1) {
    const a = kante.zeta * w, wd = w * Math.sqrt(1 - kante.zeta * kante.zeta);
    const B = (kante.v + a * abstand) / wd;
    const e = Math.exp(-a * dt), co = Math.cos(wd * dt), si = Math.sin(wd * dt);
    kante.x = kante.ziel + e * (abstand * co + B * si);
    kante.v = e * ((B * wd - a * abstand) * co - (abstand * wd + a * B) * si);
    return;
  }
  const c = kante.v + w * abstand;
  const abklingen = Math.exp(-w * dt);
  kante.x = kante.ziel + (abstand + c * dt) * abklingen;
  kante.v = (kante.v - w * c * dt) * abklingen;
}

function setzeKante(kante) {
  kante.x = kante.ziel;
  kante.v = 0;
}

function zeichnePille() {
  const pille = document.querySelector(".nav-pille");
  const links = pillenKanten.links.x;
  const rechts = Math.max(pillenKanten.rechts.x, links + 24);
  pille.style.clipPath = pillenForm(links, pille.offsetWidth - rechts);
}

function laufePille(jetzt) {
  const dt = Math.min(0.05, Math.max(0, (jetzt - pillenZeit) / 1000));
  pillenZeit = jetzt;
  const kanten = [pillenKanten.links, pillenKanten.rechts];
  for (const kante of kanten) federSchritt(kante, dt);
  const ruht = kanten.every(function (k) { return Math.abs(k.x - k.ziel) < 0.5 && Math.abs(k.v) < 5; });
  if (ruht) kanten.forEach(setzeKante);
  zeichnePille();
  pillenBild = ruht ? null : requestAnimationFrame(laufePille);
}

function bewegePille(animiert) {
  const pille = document.querySelector(".nav-pille");
  const knopf = document.querySelector("nav button.aktiv:not(.versteckt)");
  if (!knopf) { // z. B. in den Einstellungen: kein Reiter aktiv
    pille.classList.remove("da");
    return;
  }

  const links = knopf.offsetLeft + PILLE_RAND;
  const rechts = knopf.offsetLeft + knopf.offsetWidth - PILLE_RAND;
  const warSichtbar = pille.classList.contains("da");
  pille.classList.add("da");
  pillenLeiste = pille.offsetWidth;
  const k = pillenKanten;
  if (animiert && warSichtbar && links === k.links.ziel && rechts === k.rechts.ziel) return; // derselbe Reiter

  const nachRechts = links > k.links.x;
  k.links.ziel = links;
  k.rechts.ziel = rechts;
  if (!animiert || !warSichtbar) {
    cancelAnimationFrame(pillenBild);
    pillenBild = null;
    setzeKante(k.links);
    setzeKante(k.rechts);
    zeichnePille();
    return;
  }

  if (wenigBewegung.matches) { // „Bewegung reduzieren“: nur kurz hinübergleiten, ohne Dehnung und Federn
    k.links.zeit = k.rechts.zeit = FEDER_KURZ;
    k.links.zeta = k.rechts.zeta = 1;
  } else {
    k.links.zeit = nachRechts ? FEDER_HINTEN : FEDER_VORNE;
    k.rechts.zeit = nachRechts ? FEDER_VORNE : FEDER_HINTEN;
    k.links.zeta = k.rechts.zeta = FEDER_ZETA;
    // Das Symbol des neuen Reiters federt kurz mit (klein: von 88 % auf 100 %, mit leichtem Überschwingen)
    const symbol = knopf.querySelector("svg");
    if (symbol && symbol.animate) {
      symbol.animate([{ transform: "scale(0.88)" }, { transform: "scale(1)" }],
        { duration: 420, easing: "cubic-bezier(0.34, 1.7, 0.64, 1)" });
    }
  }
  if (pillenBild === null) {
    pillenZeit = performance.now();
    pillenBild = requestAnimationFrame(laufePille);
  }
}

// Nur neu stellen, wenn sich die Breite ändert. Safari meldet „resize“ auch, wenn bloß seine
// Werkzeugleiste auf- oder zugeht – das darf die laufende Bewegung nicht abbrechen.
window.addEventListener("resize", function () {
  if (document.querySelector(".nav-pille").offsetWidth !== pillenLeiste) bewegePille(false);
});


// --- 3. Lade-Platzhalter (Skeleton) mit Übergabe an den echten Inhalt ---
// Der Inhalt braucht eine Hülle <div class="lade-huelle">. Platzhalter und Inhalt liegen darin
// übereinander, darum springt beim Wechsel nichts.
const SKELETT_WARTEN = 200; // ms: was schneller da ist, braucht keinen Platzhalter

function raeumeSkelettAb(inhalt) {
  clearTimeout(inhalt.skelettUhr);
  for (const rest of inhalt.parentElement.querySelectorAll(":scope > .skelett, :scope > .skelett-glanz")) {
    rest.remove();
  }
  for (const bewegung of inhalt.getAnimations()) bewegung.cancel();
  inhalt.classList.remove("laedt");
  inhalt.removeAttribute("aria-busy");
}

// formen: eine Liste von CSS-Klassen, ein grauer Block pro Eintrag
function starteSkelett(inhalt, formen) {
  raeumeSkelettAb(inhalt);
  inhalt.skelettUhr = setTimeout(function () {
    const skelett = document.createElement("div");
    skelett.className = "skelett";
    skelett.setAttribute("aria-hidden", "true");
    for (const form of formen) {
      const block = document.createElement("div");
      block.className = "skelett-block " + form;
      skelett.append(block);
    }
    inhalt.classList.add("laedt");
    inhalt.setAttribute("aria-busy", "true");
    inhalt.parentElement.append(skelett);
  }, SKELETT_WARTEN);
}

// Daten sind da: ein letzter Schimmer fährt von links nach rechts und deckt den Inhalt auf
function deckeAuf(inhalt) {
  clearTimeout(inhalt.skelettUhr); // war schnell genug: es gab nie einen Platzhalter
  const huelle = inhalt.parentElement;
  const skelett = huelle.querySelector(":scope > .skelett");
  if (!skelett || !inhalt.classList.contains("laedt")) return;
  inhalt.classList.remove("laedt");
  inhalt.removeAttribute("aria-busy");

  if (wenigBewegung.matches) {
    skelett.remove();
    inhalt.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150 });
    return;
  }

  const glanz = document.createElement("div");
  glanz.className = "skelett-glanz";
  huelle.append(glanz);
  const art = { duration: 300, easing: "ease-out", fill: "forwards" };
  const auf = inhalt.animate([{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)" }], art);
  skelett.animate([{ clipPath: "inset(0 0 0 0%)" }, { clipPath: "inset(0 0 0 100%)" }], art);
  glanz.animate([{ transform: "translateX(-100%)" }, { transform: "translateX(0%)" }], art);
  auf.onfinish = function () {
    skelett.remove();
    glanz.remove();
    auf.cancel(); // Zuschnitt wieder wegnehmen
  };
}


// --- 4. Knopf, der zum Fortschrittsbalken wird ---
// Braucht im HTML .knopf-text und .fortschritt-fuellung.
// „unbestimmt“ = man weiß nicht, wie weit es ist (wandernder Balken statt erfundener Prozente).
function fortschrittsKnopf(knopf) {
  const text = knopf.querySelector(".knopf-text");
  const fuellung = knopf.querySelector(".fortschritt-fuellung");
  const ruheText = text.textContent;
  let uhr = null;

  const zurueck = function () {
    knopf.classList.remove("laeuft", "unbestimmt", "erfolg", "fehler");
    knopf.removeAttribute("aria-busy");
    knopf.removeAttribute("aria-disabled");
    fuellung.style.transform = "";
    text.textContent = ruheText;
  };

  const balken = {
    laeuft: false,
    start: function (meldung) {
      clearTimeout(uhr);
      zurueck();
      balken.laeuft = true; // sperrt weitere Klicks
      knopf.classList.add("laeuft", "unbestimmt");
      knopf.setAttribute("aria-busy", "true");
      knopf.setAttribute("aria-disabled", "true");
      text.textContent = meldung;
    },
    setze: function (anteil, meldung) {
      if (!balken.laeuft) return;
      knopf.classList.remove("unbestimmt");
      fuellung.style.transform = "scaleX(" + anteil + ")";
      text.textContent = meldung;
    },
    unbestimmt: function (meldung) {
      if (!balken.laeuft) return;
      knopf.classList.add("unbestimmt");
      fuellung.style.transform = "";
      text.textContent = meldung;
    },
    // ok = true/false: kurz melden, dann wieder ein normaler Knopf
    ende: function (ok, meldung) {
      balken.laeuft = false;
      knopf.classList.remove("laeuft", "unbestimmt");
      knopf.removeAttribute("aria-busy");
      knopf.removeAttribute("aria-disabled");
      knopf.classList.add(ok ? "erfolg" : "fehler");
      fuellung.style.transform = "scaleX(1)";
      text.textContent = meldung;
      uhr = setTimeout(zurueck, 2200);
    }
  };
  return balken;
}

// Angefangene Eingaben über ein Neuladen retten (nur bis die App geschlossen wird)
// ----- Runder Plus-Knopf in Eingabezeilen (To-dos, Habits, Sportarten) -----
// Blass, solange nichts getippt ist. Sobald Text da ist, füllt er sich. Beim Hinzufügen dreht sich
// das Plus (es sieht danach wieder gleich aus, zeigt aber: angekommen). Ist das Feld leer,
// springt der Cursor hinein, statt eine Fehlermeldung zu zeigen.
function aktualisierePlusKnoepfe() {
  for (const form of document.querySelectorAll("form.neu-form")) {
    const eingabe = form.querySelector("input");
    const knopf = form.querySelector(".plus-knopf");
    if (eingabe && knopf) knopf.classList.toggle("bereit", eingabe.value.trim() !== "");
  }
}

// Das Plus dreht sich wie das Zahnrad der Einstellungen: EINE Zahl (x) hängt an einer Feder
// (federSchritt). Jedes Hinzufügen setzt das Ziel um 1 höher = 180° weiter. Tippt man mitten in der
// Drehung nochmal, dreht es ohne Ruck weiter (die Geschwindigkeit bleibt erhalten). Schnelle Drehung
// macht das Plus kurz etwas kleiner, wie beim Zahnrad.
function drehePlus(knopf) {
  const bild = knopf.querySelector(".symbol");
  if (!bild || wenigBewegung.matches) return;
  const dreh = knopf.plusDreh || (knopf.plusDreh = { x: 0, v: 0, ziel: 0, zeit: 0.55, bild: null, zeitpunkt: 0 });
  dreh.ziel += 1;
  if (dreh.bild !== null) return;   // die Schleife läuft schon und nimmt das neue Ziel mit
  dreh.zeitpunkt = performance.now();
  const schritt = function (jetzt) {
    const dt = Math.min(0.05, Math.max(0, (jetzt - dreh.zeitpunkt) / 1000));
    dreh.zeitpunkt = jetzt;
    federSchritt(dreh, dt);
    const ruht = Math.abs(dreh.x - dreh.ziel) < 0.002 && Math.abs(dreh.v) < 0.05;
    if (ruht) { dreh.x = dreh.ziel = 0; dreh.v = 0; }   // 180° ist wieder das gleiche Bild: bei 0 anfangen
    const klein = 1 - Math.min(0.2, Math.abs(dreh.v) * 0.07);
    bild.style.transform = ruht ? "" : "rotate(" + 180 * dreh.x + "deg) scale(" + klein + ")";
    dreh.bild = ruht ? null : requestAnimationFrame(schritt);
  };
  dreh.bild = requestAnimationFrame(schritt);
}

function richtePlusKnoepfeEin() {
  for (const form of document.querySelectorAll("form.neu-form")) {
    const eingabe = form.querySelector("input");
    const knopf = form.querySelector(".plus-knopf");
    if (!eingabe || !knopf) continue;
    eingabe.addEventListener("input", aktualisierePlusKnoepfe);
    // Dieser Listener ist der erste: er sieht den Text noch, bevor die App das Feld leert
    form.addEventListener("submit", function () {
      if (eingabe.value.trim() === "") { eingabe.focus(); return; }
      drehePlus(knopf);
      setTimeout(aktualisierePlusKnoepfe, 0);   // nachdem die App das Feld geleert hat
    });
  }
  aktualisierePlusKnoepfe();
}

// Etwas weich ausblenden (kleiner Schritt zur Seite, dann weg). Gibt ein Versprechen zurück,
// das erfüllt ist, sobald alle fertig sind; danach darf die Liste neu aufgebaut werden.
function weichAusblenden(elemente) {
  const liste = Array.from(elemente).filter(Boolean);
  const kurz = wenigBewegung.matches;
  return Promise.all(liste.map(function (element, i) {
    const bewegung = element.animate(
      kurz ? [{ opacity: 1 }, { opacity: 0 }]
           : [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateX(-16px)" }],
      { duration: kurz ? 120 : ZEIT_KURZ + 20, delay: kurz ? 0 : i * 30, easing: KURVE_RAUS, fill: "forwards" });
    return bewegung.finished.catch(function () {});
  }));
}

const ENTWURF_FELDER = ["habit-neu-name", "todo-neu-text", "import-text", "mailcode-text", "gym-import-text", "affirmationen-eingabe"];

function merkeEntwurf() {
  const felder = {};
  for (const id of ENTWURF_FELDER) {
    const feld = document.getElementById(id);
    if (feld && feld.value) felder[id] = feld.value;
  }
  // sind die Einstellungen ausgerollt, liegt „Heute“ nur darunter
  const offen = document.querySelector("#einstellungen.offen") ||
    document.querySelector("section:not(.versteckt)");
  sessionStorage.setItem("tages-app-entwurf", JSON.stringify({ bereich: offen.id, felder: felder }));
}

// Gibt den vorher offenen Bereich zurück (oder null)
function holeEntwurfZurueck() {
  const text = sessionStorage.getItem("tages-app-entwurf");
  if (!text) return null;
  sessionStorage.removeItem("tages-app-entwurf");
  const entwurf = JSON.parse(text);
  for (const id in entwurf.felder) {
    const feld = document.getElementById(id);
    if (feld) feld.value = entwurf.felder[id];
  }
  aktualisierePlusKnoepfe();   // wiederhergestellter Text füllt den Plus-Knopf
  return entwurf.bereich;
}

// Führt die Aktion aus, sobald gerade in kein Feld getippt wird
function wennNichtGetippt(aktion) {
  const feld = document.activeElement;
  if (feld && feld.matches("textarea, input:not([type=checkbox]):not([type=range])")) {
    feld.addEventListener("blur", function () {
      setTimeout(function () { wennNichtGetippt(aktion); }, 200);
    }, { once: true });
    return false;
  }
  aktion();
  return true;
}


// --- 5. Auswahlmenü, das aus seinem Knopf herauswächst ---
let offenesMenue = null; // { knopf, menue }

// Baut den Knopf. Er hat wie ein <select> eine Eigenschaft .value
function menueKnopf(optionen, gewaehlt) {
  const knopf = document.createElement("button");
  knopf.type = "button";
  knopf.className = "menue-knopf";
  knopf.setAttribute("aria-haspopup", "menu");
  knopf.setAttribute("aria-expanded", "false");
  knopf.value = gewaehlt;
  knopf.textContent = optionen[gewaehlt];
  knopf.addEventListener("click", function () {
    if (offenesMenue && offenesMenue.knopf === knopf) {
      schliesseMenue();
    } else {
      oeffneMenue(knopf, optionen);
    }
  });
  return knopf;
}

function oeffneMenue(knopf, optionen) {
  schliesseMenue();
  // Schließt sich dasselbe Menü gerade noch? Dann mitten in der Bewegung wieder öffnen.
  let menue = knopf.menue && knopf.menue.isConnected ? knopf.menue : null;
  if (!menue) {
    menue = document.createElement("div");
    menue.className = "menue";
    menue.setAttribute("role", "menu");
    for (const wert in optionen) {
      const eintrag = document.createElement("button");
      eintrag.type = "button";
      eintrag.setAttribute("role", "menuitemradio");
      eintrag.dataset.wert = wert;
      eintrag.textContent = optionen[wert];
      eintrag.addEventListener("click", function () {
        knopf.value = wert;
        knopf.textContent = optionen[wert];
        schliesseMenue();
        knopf.focus();
      });
      menue.append(eintrag);
    }
    document.body.append(menue);
    knopf.menue = menue;
    platziereMenue(knopf, menue);
    menue.getBoundingClientRect(); // Startzustand festhalten, sonst gäbe es keine Bewegung
  }
  clearTimeout(menue.uhr);
  // Unsichtbare Fläche hinter dem Menü: fängt das Tippen daneben ab, damit darunter nichts auslöst
  const schutz = document.createElement("div");
  schutz.className = "menue-schutz";
  schutz.addEventListener("click", schliesseMenue);
  document.body.append(schutz);
  menue.inert = false;
  menue.classList.add("offen");
  knopf.setAttribute("aria-expanded", "true");
  offenesMenue = { knopf: knopf, menue: menue, schutz: schutz };

  let ziel = null;
  for (const eintrag of menue.children) {
    const an = eintrag.dataset.wert === knopf.value;
    eintrag.setAttribute("aria-checked", an ? "true" : "false");
    if (an) ziel = eintrag;
  }
  (ziel || menue.firstElementChild).focus({ preventScroll: true });
}

// Unter den Knopf, sonst darüber; seitlich im Bildschirm halten.
// Der Ursprung der Vergrößerung liegt immer in der Mitte des Knopfs, egal wohin das Menü aufgeht.
function platziereMenue(knopf, menue) {
  const r = knopf.getBoundingClientRect();
  const leisteOben = document.querySelector("nav").getBoundingClientRect().top;   // die Leiste schwebt: ihre Oberkante zählt
  const platzUnten = leisteOben - r.bottom - 12;
  const platzOben = r.top - 12;
  menue.style.maxHeight = ""; // erst in voller Höhe messen
  const unten = menue.offsetHeight <= platzUnten || platzUnten >= platzOben;
  const hoehe = Math.min(menue.offsetHeight, unten ? platzUnten : platzOben);
  menue.style.maxHeight = hoehe + "px";

  const oben = unten ? r.bottom + 6 : r.top - hoehe - 6;
  const links = Math.max(8, Math.min(r.left, window.innerWidth - menue.offsetWidth - 8));
  menue.style.top = oben + "px";
  menue.style.left = links + "px";
  menue.style.transformOrigin = (r.left + r.width / 2 - links) + "px " + (r.top + r.height / 2 - oben) + "px";
}

function schliesseMenue() {
  if (!offenesMenue) return;
  const menue = offenesMenue.menue;
  offenesMenue.knopf.setAttribute("aria-expanded", "false");
  offenesMenue.schutz.remove();
  offenesMenue = null;
  menue.inert = true;
  menue.classList.remove("offen");           // läuft rückwärts (im CSS etwas schneller)
  menue.uhr = setTimeout(function () { menue.remove(); }, 200);
}

// Escape schließt das Menü; Pfeiltasten wandern darin (Tippen daneben: siehe „menue-schutz“)
document.addEventListener("keydown", function (ereignis) {
  if (!offenesMenue) return;
  const eintraege = Array.from(offenesMenue.menue.children);
  const stelle = eintraege.indexOf(document.activeElement);
  if (ereignis.key === "Escape") {
    const knopf = offenesMenue.knopf;
    schliesseMenue();
    knopf.focus();
  } else if (ereignis.key === "ArrowDown" || ereignis.key === "ArrowUp") {
    ereignis.preventDefault();
    const schritt = ereignis.key === "ArrowDown" ? 1 : -1;
    eintraege[(stelle + schritt + eintraege.length) % eintraege.length].focus();
  } else if (ereignis.key === "Tab") {
    schliesseMenue();
  }
});
// Beim Scrollen oder Drehen (auch wenn die Handy-Tastatur zugeht) rückt das Menü mit seinem Knopf mit
const rueckeMenueNach = function () {
  if (offenesMenue) platziereMenue(offenesMenue.knopf, offenesMenue.menue);
};
window.addEventListener("resize", rueckeMenueNach);
window.addEventListener("scroll", rueckeMenueNach, { passive: true });


// --- 6. Scroll-Perle: eigene Anzeige statt des grauen Balkens rechts ---
// Eine kleine Kapsel in der Akzentfarbe. Sie folgt dem Scrollen genau, zieht bei Tempo einen
// Schweif hinter sich her, staucht sich an den Enden und lässt sich greifen und ziehen.
const PERLE_LAENGE = 30;   // Länge in Ruhe (px)
const PERLE_SCHWEIF = 46;  // längster Schweif (px)
const PERLE_WARTEN = 900;  // Millisekunden Ruhe, dann blendet sie aus

const perleSpur = document.createElement("div");  // feine Linie: der ganze Weg
const perleBild = document.createElement("div");  // die Perle (so hoch wie der Weg, sichtbar ist ein Ausschnitt)
const perleGriff = document.createElement("div"); // unsichtbare, größere Fläche für den Finger
perleSpur.className = "scroll-spur";
perleBild.className = "scroll-perle";
perleGriff.className = "scroll-griff";
for (const teil of [perleSpur, perleBild, perleGriff]) {
  teil.setAttribute("aria-hidden", "true");
  document.body.append(teil);
}

let perleRoller = null;    // was gerade gescrollt wird: die Seite oder eine Einstellungs-Seite
let perleStelle = 0;       // Scroll-Stand beim letzten Mal (für das Tempo)
let perleBewegtUm = 0;
let perleRuheBis = 0;      // bis dahin Sprünge ignorieren (Reiterwechsel)
let perleUhr = null;
let perleLaeuft = false;
let perleGegriffen = false;
let perleAbstand = 0;      // wo der Finger die Perle gepackt hat
const perleSchweif = { x: 0, v: 0, ziel: 0, zeit: 0.22 }; // positiv = Schweif nach oben

function perleWegLaenge() {
  return perleRoller.scrollHeight - perleRoller.clientHeight;
}

function zeichnePerle() {
  if (!perleRoller) return;
  const max = perleWegLaenge();
  const stelle = perleRoller.scrollTop;
  const bahn = perleBild.offsetHeight;
  // Über den Rand hinaus gezogen (Gummiband)? Dann staucht sich die Perle.
  const ueber = stelle < 0 ? -stelle : Math.max(0, stelle - max);
  const laenge = Math.max(10, PERLE_LAENGE - ueber * 0.25);
  const oben = Math.min(1, Math.max(0, stelle / max)) * (bahn - laenge);
  const von = Math.max(0, oben - Math.max(0, perleSchweif.x));
  const bis = Math.min(bahn, oben + laenge + Math.max(0, -perleSchweif.x));
  perleBild.style.clipPath = "inset(" + von + "px 0 " + (bahn - bis) + "px " +
    (perleGegriffen ? 0 : 3) + "px round 4px)";
  perleGriff.style.transform = "translateY(" + (oben + laenge / 2 - perleGriff.offsetHeight / 2) + "px)";
}

// Lässt den Schweif weich nachfedern, bis er wieder eingezogen ist
function perleAnimiere() {
  if (perleLaeuft) return;
  perleLaeuft = true;
  let davor = performance.now();
  const schritt = function (jetzt) {
    const dt = Math.min(0.032, Math.max(0, (jetzt - davor) / 1000));
    davor = jetzt;
    if (performance.now() - perleBewegtUm > 60) perleSchweif.ziel = 0;
    federSchritt(perleSchweif, dt);
    const fertig = perleSchweif.ziel === 0 &&
      Math.abs(perleSchweif.x) < 0.5 && Math.abs(perleSchweif.v) < 5;
    if (fertig) {
      perleSchweif.x = 0;
      perleSchweif.v = 0;
      perleLaeuft = false;
    }
    zeichnePerle();
    if (!fertig) requestAnimationFrame(schritt);
  };
  requestAnimationFrame(schritt);
}

function zeigePerle() {
  for (const teil of [perleSpur, perleBild, perleGriff]) teil.classList.add("da");
  clearTimeout(perleUhr);
  if (!perleGegriffen) perleUhr = setTimeout(versteckePerle, PERLE_WARTEN);
}

function versteckePerle() {
  clearTimeout(perleUhr);
  for (const teil of [perleSpur, perleBild, perleGriff]) teil.classList.remove("da");
}

// Beim Reiterwechsel springt die Seite nach oben – dabei soll nichts aufblitzen
function ruhePerle() {
  perleRuheBis = performance.now() + 150;
  versteckePerle();
}

// „capture“: so kommen auch die Scroll-Meldungen der Einstellungs-Seiten hier an
document.addEventListener("scroll", function (ereignis) {
  let roller = null;
  if (ereignis.target === document) roller = document.scrollingElement;
  else if (ereignis.target.classList.contains("einst-seite")) roller = ereignis.target;
  if (!roller || performance.now() < perleRuheBis) return; // z. B. die Verlaufstabelle seitwärts

  const jetzt = performance.now();
  if (roller !== perleRoller) {
    perleRoller = roller;
    perleStelle = roller.scrollTop;
  }
  if (perleWegLaenge() < 60) return; // kaum etwas zu scrollen

  const tempo = (roller.scrollTop - perleStelle) / Math.max(8, jetzt - perleBewegtUm); // px pro ms
  perleStelle = roller.scrollTop;
  perleBewegtUm = jetzt;
  perleSchweif.ziel = wenigBewegung.matches || perleGegriffen ? 0
    : Math.max(-PERLE_SCHWEIF, Math.min(PERLE_SCHWEIF, tempo * 22));

  zeigePerle();
  zeichnePerle();
  perleAnimiere();
}, { capture: true, passive: true });

// Greifen und ziehen: die Perle bleibt unter dem Finger, die Seite läuft mit
perleGriff.addEventListener("pointerdown", function (ereignis) {
  ereignis.preventDefault();
  perleGriff.setPointerCapture(ereignis.pointerId);
  perleGegriffen = true;
  const r = perleGriff.getBoundingClientRect();
  perleAbstand = ereignis.clientY - (r.top + r.height / 2);
  perleSchweif.ziel = 0;
  zeigePerle();
  zeichnePerle(); // sofort dicker werden
});

perleGriff.addEventListener("pointermove", function (ereignis) {
  if (!perleGegriffen) return;
  const mitte = ereignis.clientY - perleAbstand - perleSpur.getBoundingClientRect().top;
  const anteil = (mitte - PERLE_LAENGE / 2) / (perleBild.offsetHeight - PERLE_LAENGE);
  perleRoller.scrollTop = Math.min(1, Math.max(0, anteil)) * perleWegLaenge();
});

function lassePerleLos() {
  if (!perleGegriffen) return;
  perleGegriffen = false;
  zeigePerle();
  zeichnePerle();
}
perleGriff.addEventListener("pointerup", lassePerleLos);
perleGriff.addEventListener("pointercancel", lassePerleLos);


// --- 6. Seitlicher Wechsel zwischen zwei Ansichten (z. B. Gym: Training ↔ Plan bearbeiten) ---
// Wie ein Wischen: die alte Ansicht gleitet zur Seite weg und blendet aus, die neue kommt von der
// Gegenseite herein, Zeile für Zeile leicht versetzt. Alles darunter (Knopf, Fortschritt …) rutscht
// an seinen neuen Platz, statt zu springen. Die Kurve startet schnell und setzt sich sanft, ohne
// Nachwippen (wie eine gedämpfte Feder). Wird mitten im Wechsel erneut umgeschaltet, beginnt der
// neue Wechsel dort, wo man gerade ist.
const WECHSEL_KURVE = "cubic-bezier(0.22, 1, 0.36, 1)";
let wechselBewegungen = [];
let wechselNummer = 0;

// inhalt = der Bereich, dessen Kinder sich ändern; anker = ein Element darunter, das immer sichtbar ist;
// umbauen = die Funktion, die den neuen Zustand aufbaut; richtung: 1 = wischt nach rechts, -1 = nach links
function weicherWechsel(inhalt, anker, umbauen, richtung) {
  // „Bewegung reduzieren“: derselbe Wisch, nur kurz, mit wenig Weg, ohne Staffelung und ohne weites Rutschen
  const ruhig = wenigBewegung.matches;

  // 1. Messen, solange noch alles beim Alten ist (auch mitten in einer Bewegung stimmt, was man sieht)
  const nachfolger = [];
  for (let e = inhalt.nextElementSibling; e; e = e.nextElementSibling) nachfolger.push(e);
  const warDa = nachfolger.map(function (e) { return e.offsetParent !== null; });
  const ankerAlt = anker.getBoundingClientRect().top;
  const rahmen = inhalt.getBoundingClientRect();
  const weg = ruhig ? 24 : Math.max(40, Math.min(90, Math.round(rahmen.width * 0.2))); // so weit wandert es seitlich
  const bild = inhalt.cloneNode(true);
  // Die id bleibt am Abbild, damit auch Styles wie „#habit-liste …“ für das Abbild gelten. Doppelte ids sind
  // hier harmlos: das Abbild kommt später im Dokument (vor der Leiste), getElementById findet das Original zuerst.
  bild.setAttribute("aria-hidden", "true");
  bild.inert = true;
  bild.classList.add("wechsel-bild");
  Array.from(inhalt.children).forEach(function (kind, i) {
    const stil = getComputedStyle(kind);
    bild.children[i].style.opacity = stil.opacity;
    bild.children[i].style.transform = stil.transform;
  });
  Object.assign(bild.style, {
    position: "fixed", top: rahmen.top + "px", left: rahmen.left + "px",
    width: rahmen.width + "px", margin: "0", pointerEvents: "none"
  });

  // 2. Was noch läuft, abbrechen
  for (const altes of document.querySelectorAll(".wechsel-bild")) altes.remove();
  for (const bewegung of wechselBewegungen) bewegung.cancel();
  wechselBewegungen = [];

  // 3. Umbauen – und den Anker an derselben Stelle des Bildschirms halten, statt die Seite
  // unter dem Finger wegrutschen zu lassen (z. B. wenn die Liste darüber kürzer wird)
  // Safari rechnet das Zurücksetzen der Scroll-Position teils erst im nächsten Bild, darum noch zweimal nachprüfen.
  umbauen();
  const haltAnker = function () {
    const sprung = anker.getBoundingClientRect().top - ankerAlt;
    if (Math.abs(sprung) > 0.5) window.scrollTo(window.scrollX, window.scrollY + sprung);
  };
  haltAnker();
  requestAnimationFrame(function () { haltAnker(); requestAnimationFrame(haltAnker); });

  // 4. Die neue Ansicht kommt von der Gegenseite herein, Zeile für Zeile
  Array.from(inhalt.children).forEach(function (kind, i) {
    wechselBewegungen.push(kind.animate(
      [{ opacity: 0, transform: "translateX(" + (-richtung * weg) + "px)" }, { opacity: 1, transform: "none" }],
      { duration: ruhig ? 260 : 340, delay: ruhig ? 0 : 30 + Math.min(i, 8) * 22, easing: WECHSEL_KURVE, fill: "backwards" }));
  });

  // 5. Neu Erschienenes unter der Liste blendet ein (der Rest bleibt wegen des festgehaltenen Ankers an seinem Platz)
  nachfolger.forEach(function (e, i) {
    if (!warDa[i] && e.offsetParent !== null) {
      wechselBewegungen.push(e.animate([{ opacity: 0 }, { opacity: 1 }],
        { duration: 260, delay: 100, easing: WECHSEL_KURVE, fill: "backwards" }));
    }
  });

  // 6. Das Abbild der alten Ansicht wischt weg (liegt unter der unteren Leiste)
  document.querySelector("nav").before(bild);
  bild.animate(
    [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateX(" + (richtung * weg) + "px)" }],
    { duration: ruhig ? 160 : 220, easing: WECHSEL_KURVE, fill: "forwards" })
    .onfinish = function () { bild.remove(); };

  // 7. Solange es wischt, ragt nichts über den Rand (nur der neueste Wechsel räumt auf)
  const huelle = inhalt.parentElement;
  const nummer = ++wechselNummer;
  huelle.classList.add("wechselt");
  Promise.allSettled(wechselBewegungen.map(function (b) { return b.finished; })).then(function () {
    if (nummer === wechselNummer) huelle.classList.remove("wechselt");
  });
}


// --- 7. Was sich verschoben hat, gleitet an seinen neuen Platz (statt zu springen) ---
// Vor dem Umbau merkeOrte(...), danach gleiteNach(...). Zeilen mit data-id werden auch nach einem
// kompletten Neuaufbau der Liste wiedererkannt; alles andere am Element selbst.
function ortSchluessel(element) {
  return element.dataset && element.dataset.id && element.parentElement
    ? element.parentElement.id + "|" + element.dataset.id : element;
}

function merkeOrte(elemente) {
  const orte = new Map();
  for (const element of elemente) {
    if (element.offsetParent !== null) orte.set(ortSchluessel(element), element.getBoundingClientRect().top);
  }
  return orte;
}

function gleiteNach(orte) {
  orte.forEach(function (alt, schluessel) {
    let element = schluessel;
    if (typeof schluessel === "string") {
      const teile = schluessel.split("|");
      element = document.querySelector("#" + teile[0] + ' > [data-id="' + teile[1] + '"]');
    }
    if (!element || !element.isConnected || element.offsetParent === null) return;
    const unterschied = alt - element.getBoundingClientRect().top;
    if (Math.abs(unterschied) < 1) return;
    element.animate(
      [{ transform: "translateY(" + unterschied + "px)" }, { transform: "none" }],
      { duration: wenigBewegung.matches ? 160 : ZEIT + 50, easing: WECHSEL_KURVE });
  });
}

// Alles, was unter einem Element steht (z. B. unter einer Liste), als Elementliste
function elementeDarunter(element) {
  const liste = [];
  for (let e = element.nextElementSibling; e; e = e.nextElementSibling) liste.push(e);
  return liste;
}


// --- 8. Aufklappbereiche (<details>) fahren weich auf und zu ---
// Ein Tipp auf die Überschrift (summary) lässt den Bereich in der Höhe wachsen oder schrumpfen, der Inhalt
// blendet dabei leicht mit; alles darunter rutscht mit. Auch mitten in der Bewegung umschaltbar:
// sie beginnt dort, wo man gerade ist. Aus dem Code heraus: setzeDetails(element, true/false).
const DETAILS_ZEIT = 380;

function detailsZielOffen(d) {
  return d.zielOffen === undefined ? d.open : d.zielOffen;
}

// Höhe des zugeklappten Bereichs: bis zur Unterkante der Überschrift plus Innenabstand unten
function detailsZuHoehe(d) {
  const stil = getComputedStyle(d);
  const summary = d.querySelector(":scope > summary");
  return summary.getBoundingClientRect().bottom - d.getBoundingClientRect().top +
    parseFloat(stil.paddingBottom) + parseFloat(stil.borderBottomWidth);
}

function setzeDetails(d, offen) {
  if (detailsZielOffen(d) === offen) return;
  if (d.offsetParent === null) { d.open = offen; return; }   // unsichtbar: nichts zu animieren

  const ruhig = wenigBewegung.matches;
  const start = d.getBoundingClientRect().height;   // auch mitten in einer Bewegung stimmt, was man sieht
  (d.detailsBewegungen || []).forEach(function (b) { b.cancel(); });
  const nummer = d.detailsNummer = (d.detailsNummer || 0) + 1;
  d.zielOffen = offen;
  d.classList.toggle("schliesst", !offen);   // der Pfeil dreht sofort, auch solange „open“ noch dran ist
  d.style.overflow = "hidden";
  d.style.height = start + "px";
  if (offen) d.open = true;   // der Inhalt muss da sein, um ihn zu messen (löst ggf. „toggle“ aus, z. B. Verlauf)

  const los = function () {
    if (d.detailsNummer !== nummer) return;
    d.style.height = "";
    const ende = offen ? d.getBoundingClientRect().height : detailsZuHoehe(d);
    d.style.height = start + "px";   // bis die Bewegung startet
    const dauer = ruhig ? 180 : DETAILS_ZEIT;
    const bewegungen = [d.animate([{ height: start + "px" }, { height: ende + "px" }], { duration: dauer, easing: WECHSEL_KURVE })];
    for (const kind of Array.from(d.children)) {
      if (kind.tagName === "SUMMARY") continue;
      bewegungen.push(kind.animate(
        (offen ? [0, 1] : [1, 0]).map(function (o) {
          return ruhig ? { opacity: o } : { opacity: o, transform: "translateY(" + (1 - o) * -10 + "px)" };
        }),
        { duration: dauer, easing: WECHSEL_KURVE, fill: "forwards" }));
    }
    d.detailsBewegungen = bewegungen;
    bewegungen[0].onfinish = function () {
      if (d.detailsNummer !== nummer) return;
      bewegungen.forEach(function (b) { b.cancel(); });
      d.style.height = ""; d.style.overflow = "";
      d.classList.remove("schliesst");
      d.zielOffen = undefined;
      d.detailsBewegungen = null;
      if (!offen) d.open = false;
    };
  };
  // Beim Aufklappen kurz warten, bis die App den Inhalt gefüllt hat (der Verlauf baut sich erst beim Öffnen auf)
  if (offen) setTimeout(function () { requestAnimationFrame(los); }, 0); else los();
}

// Jede Überschrift in der ganzen App: Tipp = weich auf- oder zuklappen
document.addEventListener("click", function (ereignis) {
  const summary = ereignis.target.closest("summary");
  if (!summary || !summary.parentElement || summary.parentElement.tagName !== "DETAILS") return;
  ereignis.preventDefault();
  const d = summary.parentElement;
  setzeDetails(d, !detailsZielOffen(d));
});

richtePlusKnoepfeEin();
