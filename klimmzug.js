// ===== Klimmzug: die Animation am Ende der Satzpause =====
// Ein Strichmännchen springt an den oberen Bildschirmrand, macht einen Klimmzug
// und zieht dabei mit den Füßen eine neue Seite hoch. Darauf ploppt die Nachricht auf.
//
// Der Trick: Von selbst bewegt sich nur EINE Zahl – die Höhe der Schultern.
// Hände, Ellbogen, Knie, Füße und die neue Seite werden daraus ausgerechnet.
// (Gezählt wird wie immer am Bildschirm: 0 ist oben, größere Zahlen sind weiter unten.)

const KLIMMZUG_ANZEIGE = 3; // so viele Sekunden bleibt die Nachricht stehen

let klimmzugBild = null;  // das nächste Einzelbild, das der Browser zeichnen soll
let klimmzugUhr = null;   // der „Wecker“, der die Nachricht wieder schließt
let klimmzugFertig = null; // wird aufgerufen, wenn alles vorbei ist

// nachricht = der Text auf der neuen Seite, fertig = Funktion für danach
function zeigeKlimmzug(nachricht, fertig) {
  const fenster = document.getElementById("klimmzug");
  clearTimeout(klimmzugUhr);
  cancelAnimationFrame(klimmzugBild);
  klimmzugFertig = fertig;

  document.getElementById("klimmzug-text").textContent = nachricht;
  fenster.classList.remove("versteckt", "angekommen");

  // Alle Maße richten sich nach dem Bildschirm, damit es auf jedem Handy passt
  const breite = fenster.clientWidth;
  const hoehe = fenster.clientHeight;
  fenster.querySelector("svg").setAttribute("viewBox", "0 0 " + breite + " " + hoehe);

  const mass = {
    breite: breite,
    hoehe: hoehe,
    arm: hoehe * 0.30,
    rumpf: hoehe * 0.28,
    bein: hoehe * 0.42,
    kopf: Math.min(hoehe * 0.045, 34),      // Radius
    griff: Math.min(breite * 0.2, 100),     // Abstand jeder Hand von der Mitte
    stand: Math.min(breite * 0.12, 60)      // Abstand jedes Fußes von der Mitte
  };

  // Wann sollen die Schultern wo sein? (Zeit in Millisekunden)
  const haengen = Math.sqrt(mass.arm * mass.arm - mass.griff * mass.griff);
  const stationen = [
    { zeit: 0,    schulter: hoehe * 1.4 },               // unten, noch nicht zu sehen
    { zeit: 500,  schulter: haengen },                   // hochgesprungen, hängt am Rand
    { zeit: 750,  schulter: haengen },                   // kurz Luft holen
    { zeit: 1550, schulter: mass.kopf },                 // Klimmzug: Kinn über die Kante
    { zeit: 1800, schulter: mass.kopf },
    // drüber – die Seite ist ganz oben (die 20 extra, damit auch die Füße weg sind)
    { zeit: 2500, schulter: -(mass.rumpf + mass.bein) - 20 }
  ];
  const ende = stationen[stationen.length - 1].zeit;

  let start = null;
  function naechstesBild(jetzt) {
    if (start === null) start = jetzt;
    const zeit = jetzt - start;
    zeichneMaennchen(schulterHoehe(stationen, zeit), mass);
    if (zeit < ende) {
      klimmzugBild = requestAnimationFrame(naechstesBild);
    } else {
      fenster.classList.add("angekommen"); // jetzt ploppt die Nachricht auf (style.css)
      klimmzugUhr = setTimeout(schliesseKlimmzug, KLIMMZUG_ANZEIGE * 1000);
    }
  }
  zeichneMaennchen(stationen[0].schulter, mass);
  klimmzugBild = requestAnimationFrame(naechstesBild);
}

// Sucht die zwei Stationen rund um „zeit“ und rechnet den Wert dazwischen aus
function schulterHoehe(stationen, zeit) {
  for (let i = 1; i < stationen.length; i++) {
    const von = stationen[i - 1];
    const bis = stationen[i];
    if (zeit <= bis.zeit) {
      let anteil = (zeit - von.zeit) / (bis.zeit - von.zeit); // 0 bis 1
      // sanft anfahren und sanft bremsen statt ruckartig
      anteil = anteil < 0.5 ? 2 * anteil * anteil : 1 - 2 * (1 - anteil) * (1 - anteil);
      return von.schulter + (bis.schulter - von.schulter) * anteil;
    }
  }
  return stationen[stationen.length - 1].schulter;
}

// Wo sitzt Ellbogen oder Knie? Ein Gelenk zwischen zwei Punkten, das nach außen knickt.
// laenge = Länge eines Teilstücks (z. B. Oberarm), seite = -1 links, 1 rechts
function gelenk(x1, y1, x2, y2, laenge, seite) {
  const abstand = Math.hypot(x2 - x1, y2 - y1) || 1;
  const halb = abstand / 2;
  const knick = Math.sqrt(Math.max(0, laenge * laenge - halb * halb)); // Satz des Pythagoras
  let nachX = -(y2 - y1) / abstand; // Richtung quer zur Verbindungslinie
  let nachY = (x2 - x1) / abstand;
  if (nachX * seite < 0) {          // zeigt sie nach innen? Dann umdrehen
    nachX = -nachX;
    nachY = -nachY;
  }
  return { x: (x1 + x2) / 2 + nachX * knick, y: (y1 + y2) / 2 + nachY * knick };
}

function zeichneMaennchen(schulter, mass) {
  const mitte = mass.breite / 2;
  const huefte = schulter + mass.rumpf;
  const fuss = huefte + mass.bein;
  // Die Hände greifen nach oben bis zur Kante (0) und bleiben dort,
  // bis er so weit drüber ist, dass sie mitmüssen.
  const hand = Math.min(Math.max(0, schulter - mass.arm), schulter + mass.arm);

  // Linienzug als Text: M = Stift absetzen, L = Linie ziehen
  let linien = "M" + mitte + " " + schulter + " L" + mitte + " " + huefte; // Rumpf
  for (const seite of [-1, 1]) {
    const handX = mitte + seite * mass.griff;
    const ellbogen = gelenk(mitte, schulter, handX, hand, mass.arm / 2, seite);
    linien += " M" + mitte + " " + schulter +
      " L" + ellbogen.x + " " + ellbogen.y +
      " L" + handX + " " + hand;

    const fussX = mitte + seite * mass.stand;
    const knie = gelenk(mitte, huefte, fussX, fuss, mass.bein * 0.52, seite);
    linien += " M" + mitte + " " + huefte +
      " L" + knie.x + " " + knie.y +
      " L" + fussX + " " + fuss +
      " l" + (seite * 16) + " 0"; // kleiner Fuß, der die Seite festhält
  }

  const fenster = document.getElementById("klimmzug");
  for (const pfad of fenster.querySelectorAll("path")) {
    pfad.setAttribute("d", linien);
  }
  for (const kreis of fenster.querySelectorAll("circle")) {
    kreis.setAttribute("cx", mitte);
    kreis.setAttribute("cy", schulter - mass.kopf);
    kreis.setAttribute("r", mass.kopf);
  }

  // Die neue Seite beginnt bei den Füßen
  const oben = Math.max(0, Math.min(mass.hoehe, fuss));
  const seiteUnten = fenster.querySelector("rect");
  seiteUnten.setAttribute("y", oben);
  seiteUnten.setAttribute("width", mass.breite);
  seiteUnten.setAttribute("height", mass.hoehe - oben);
}

function schliesseKlimmzug() {
  clearTimeout(klimmzugUhr);
  cancelAnimationFrame(klimmzugBild);
  document.getElementById("klimmzug").classList.add("versteckt");
  const fertig = klimmzugFertig;
  klimmzugFertig = null;
  if (fertig) fertig();
}

// Antippen schließt sofort
document.getElementById("klimmzug").addEventListener("click", schliesseKlimmzug);
