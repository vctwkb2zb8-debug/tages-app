// ===== Bewegung: die fünf Animationen der App =====
// Diese Datei lädt VOR app.js und stellt nur Werkzeuge bereit; app.js benutzt sie.
// Alle Bewegungen laufen über transform, opacity oder clip-path (das kann das Handy flüssig),
// lassen sich jederzeit unterbrechen und werden bei „Bewegung reduzieren“ stark zurückgenommen.

// Hat man im Handy „Bewegung reduzieren“ eingeschaltet?
const wenigBewegung = window.matchMedia("(prefers-reduced-motion: reduce)");


// --- 1. Gedrückt halten zum Bestätigen (Löschen) ---
// Der Knopf füllt sich 1,5 Sekunden lang von links nach rechts (Aussehen im CSS, Klasse „haelt“).
// Lässt man früher los, läuft die Füllung zurück und nichts passiert.
const HALTE_DAUER = 1500; // Millisekunden, passend zur transition im CSS

function halteZumBestaetigen(knopf, beschreibung, aktion) {
  knopf.classList.add("halten");
  knopf.setAttribute("aria-label", beschreibung + " – 1,5 Sekunden gedrückt halten");
  let uhr = null;

  const start = function () {
    if (uhr !== null) return; // läuft schon
    knopf.classList.add("haelt");
    uhr = setTimeout(function () {
      uhr = null;
      knopf.classList.remove("haelt");
      aktion();
    }, HALTE_DAUER);
  };
  const abbrechen = function () {
    clearTimeout(uhr);
    uhr = null;
    knopf.classList.remove("haelt");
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
  for (const art of ["pointerup", "pointerleave", "pointercancel", "blur"]) {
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
    abbrechen();
  });
  // langes Drücken soll auf dem Handy kein Kontextmenü öffnen
  knopf.addEventListener("contextmenu", function (ereignis) { ereignis.preventDefault(); });
}


// --- 2. Die Markierung hinter dem aktiven Reiter ---
// Sie ist so breit wie die ganze Leiste und wird mit clip-path auf den aktiven Knopf zugeschnitten.
// Beim Wechsel läuft die vordere Kante zuerst los, die hintere folgt: die Markierung dehnt sich kurz.
let pillenBewegung = null;

// Liest aus „inset(0px 12px 0px 40px round 14px)“ den linken und rechten Abstand
function lesePille(clipPath) {
  const treffer = clipPath.match(/inset\(([^)]*?)( round|\))/);
  if (!treffer) return null;
  const w = treffer[1].trim().split(/\s+/).map(parseFloat); // oben rechts unten links
  const rechts = w.length > 1 ? w[1] : w[0];
  const links = w.length > 3 ? w[3] : rechts;
  return { links: links, rechts: rechts };
}

function pillenForm(links, rechts) {
  return "inset(0px " + rechts + "px 0px " + links + "px round 14px)";
}

function bewegePille(animiert) {
  const pille = document.querySelector(".nav-pille");
  const knopf = document.querySelector("nav button.aktiv:not(.versteckt)");
  if (!knopf) { // z. B. in den Einstellungen: kein Reiter aktiv
    pille.classList.remove("da");
    return;
  }

  const ziel = {
    links: knopf.offsetLeft + 6,
    rechts: pille.offsetWidth - knopf.offsetLeft - knopf.offsetWidth + 6
  };
  // Wo ist sie gerade? (auch mitten in einer Bewegung – so ist sie unterbrechbar)
  const jetzt = lesePille(getComputedStyle(pille).clipPath);
  const warSichtbar = pille.classList.contains("da");
  if (pillenBewegung) pillenBewegung.cancel();
  pille.style.clipPath = pillenForm(ziel.links, ziel.rechts);
  pille.classList.add("da");

  if (!animiert || !warSichtbar || !jetzt) return;
  if (Math.abs(jetzt.links - ziel.links) < 1) return; // derselbe Reiter
  if (wenigBewegung.matches) {
    pillenBewegung = pille.animate([{ opacity: 0.3 }, { opacity: 1 }], { duration: 120 });
    return;
  }

  const nachRechts = ziel.links > jetzt.links;
  const bremsen = function (t) { return 1 - Math.pow(1 - t, 3); }; // schnell los, sanft an
  const bilder = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    const vorne = bremsen(Math.min(1, t / 0.7));             // startet sofort
    const hinten = bremsen(Math.max(0, (t - 0.22) / 0.78));  // folgt kurz danach
    const anteilLinks = nachRechts ? hinten : vorne;
    const anteilRechts = nachRechts ? vorne : hinten;
    bilder.push({
      clipPath: pillenForm(
        jetzt.links + (ziel.links - jetzt.links) * anteilLinks,
        jetzt.rechts + (ziel.rechts - jetzt.rechts) * anteilRechts)
    });
  }
  pillenBewegung = pille.animate(bilder, { duration: 420, easing: "linear" });
}

window.addEventListener("resize", function () { bewegePille(false); });


// --- 3. Lade-Platzhalter (Skeleton) mit Übergabe an den echten Inhalt ---
// Der Inhalt braucht eine Hülle <div class="lade-huelle">. Platzhalter und Inhalt liegen darin
// übereinander, darum springt beim Wechsel nichts.
function raeumeSkelettAb(inhalt) {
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
}

// Daten sind da: ein letzter Schimmer fährt von links nach rechts und deckt den Inhalt auf
function deckeAuf(inhalt) {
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
  const art = { duration: 600, easing: "ease-in-out", fill: "forwards" };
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
const ENTWURF_FELDER = ["habit-neu-name", "import-text", "mailcode-text", "gym-import-text", "affirmationen-eingabe"];

function merkeEntwurf() {
  const felder = {};
  for (const id of ENTWURF_FELDER) {
    const feld = document.getElementById(id);
    if (feld && feld.value) felder[id] = feld.value;
  }
  const offen = document.querySelector("section:not(.versteckt)");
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
  menue.inert = false;
  menue.classList.add("offen");
  knopf.setAttribute("aria-expanded", "true");
  offenesMenue = { knopf: knopf, menue: menue };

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
  const leiste = document.querySelector("nav").offsetHeight;
  const platzUnten = window.innerHeight - leiste - r.bottom - 12;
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
  offenesMenue = null;
  menue.inert = true;
  menue.classList.remove("offen");           // läuft rückwärts (im CSS etwas schneller)
  menue.uhr = setTimeout(function () { menue.remove(); }, 200);
}

// Tippen daneben oder Escape schließt das Menü; Pfeiltasten wandern darin
document.addEventListener("pointerdown", function (ereignis) {
  if (offenesMenue && !offenesMenue.menue.contains(ereignis.target) && ereignis.target !== offenesMenue.knopf) {
    schliesseMenue();
  }
});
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
