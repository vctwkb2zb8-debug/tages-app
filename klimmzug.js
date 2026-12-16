// ===== Klimmzug: die Animation am Ende der Satzpause =====
// Ein Strichmännchen kommt von ganz unten, greift den oberen Bildschirmrand, macht einen
// Klimmzug und zieht dabei mit den Füßen die neue Seite hoch. Unter dem Text taucht dann
// ein zweites Männchen auf und stemmt zweimal eine Langhantel über den Kopf.
//
// Der Trick: Von selbst bewegen sich nur wenige Zahlen – die Höhe der Schultern und
// beim Gewichtheber „wie weit aufgetaucht“ und „wie weit oben die Stange ist“.
// Alles andere (Hände, Ellbogen, Knie, Seite) wird daraus ausgerechnet.
// Jede Zahl hängt an einer „Feder“: Man sagt ihr nur, wohin sie will, und sie
// schwingt weich dorthin. Auch mitten in der Bewegung, ohne Ruckeln.
// (Gezählt wird wie immer am Bildschirm: 0 ist oben, größere Zahlen sind weiter unten.)

const KLIMMZUG_RAND = 7; // so weit unter dem oberen Rand liegen die Hände (sonst halb abgeschnitten)

// Die zwei Wiederholungen: ab wann (Sekunden nach dem Auftauchen) die Stange wohin will
const HEBEN = [
  { ab: 0.45, ziel: 1 }, { ab: 0.95, ziel: 0 },  // 1. Wiederholung: hoch, runter
  { ab: 1.35, ziel: 1 }, { ab: 1.85, ziel: 0 }   // 2. Wiederholung
];
const HEBEN_ENDE = 2.35; // danach geht die Seite wieder weg

let klimmzugBild = null;  // das nächste Einzelbild, das der Browser zeichnen soll
let klimmzug = null;      // alles über den laufenden Durchgang (Maße, Federn …)

// nachricht = der Text auf der Seite, fertig = Funktion für danach
function zeigeKlimmzug(nachricht, fertig) {
  cancelAnimationFrame(klimmzugBild);

  const fenster = document.getElementById("klimmzug");
  document.getElementById("klimmzug-text").textContent = nachricht;
  fenster.classList.remove("versteckt", "zu");

  // Alle Maße richten sich nach dem Bildschirm, damit es auf jedem Handy passt
  const breite = fenster.clientWidth;
  const hoehe = fenster.clientHeight;
  for (const bild of fenster.querySelectorAll("svg")) {
    bild.setAttribute("viewBox", "0 0 " + breite + " " + hoehe);
  }

  klimmzug = {
    fertig: fertig,
    breite: breite,
    hoehe: hoehe,
    arm: hoehe * 0.17,
    rumpf: hoehe * 0.14,
    bein: hoehe * 0.21,
    kopf: Math.min(hoehe * 0.025, 19),      // Radius
    griff: Math.min(breite * 0.13, 52),     // Abstand jeder Hand von der Mitte
    stand: Math.min(breite * 0.075, 30),    // Abstand jedes Fußes von der Mitte
    oben: hoehe,                            // Oberkante der neuen Seite (am Anfang ganz unten)
    durchhang: 0                            // wie weit die Ecken hinterherhängen
  };

  // Ab wann (Sekunden) wollen die Schultern wohin?
  // dauer = wie flott die Feder ist, daempfung = 1 ohne Nachfedern, kleiner federt nach
  const haengen = Math.sqrt(klimmzug.arm * klimmzug.arm - klimmzug.griff * klimmzug.griff) + KLIMMZUG_RAND;
  const stationen = [
    { ab: 0,    ziel: hoehe + klimmzug.kopf * 0.4,    dauer: 0.35, daempfung: 0.8 },  // lugt von unten hervor
    { ab: 0.3,  ziel: haengen,                        dauer: 0.55, daempfung: 0.74 }, // springt an den Rand
    { ab: 1.05, ziel: klimmzug.kopf + KLIMMZUG_RAND,  dauer: 0.5,  daempfung: 1 },    // Klimmzug
    { ab: 1.75, ziel: -(klimmzug.rumpf + klimmzug.bein) - 80, dauer: 0.55, daempfung: 1 } // drüber
  ];

  // Am Anfang ist er ganz unter dem Bildschirm
  const schultern = { x: hoehe + klimmzug.arm + 20, v: 0 };
  Object.assign(schultern, stationen[0]);

  // Die zwei Federn des Gewichthebers: 0 → 1
  const auftritt = { x: 0, v: 0, ziel: 1, dauer: 0.5, daempfung: 0.85 };
  const hub = { x: 0, v: 0, ziel: 0, dauer: 0.42, daempfung: 0.9 };

  let naechste = 1;
  let zeit = 0;
  let heberStart = null; // wann der Gewichtheber losgelegt hat
  let letzte = performance.now();

  function naechstesBild(jetzt) {
    const dt = Math.min(0.05, Math.max(0, (jetzt - letzte) / 1000)); // Sekunden seit dem letzten Bild
    letzte = jetzt;
    zeit += dt;
    if (naechste < stationen.length && zeit >= stationen[naechste].ab) {
      Object.assign(schultern, stationen[naechste]); // neues Ziel, der Schwung bleibt
      naechste++;
    }
    klimmzugFeder(schultern, dt);
    const fuss = schultern.x + klimmzug.rumpf + klimmzug.bein;
    zeichneMaennchen(schultern.x);

    // Die Seite beginnt bei den Füßen (nie tiefer als der Bildschirm, nie höher)
    ziehSeite(Math.max(-3, Math.min(klimmzug.hoehe, fuss)), dt);

    // Ist die Seite fast oben, taucht der Gewichtheber auf
    if (heberStart === null && naechste === stationen.length && klimmzug.oben < klimmzug.hoehe * 0.15) {
      heberStart = zeit;
    }
    if (heberStart !== null) {
      const seit = zeit - heberStart;
      for (const schritt of HEBEN) {
        if (seit >= schritt.ab) hub.ziel = schritt.ziel; // der letzte passende Schritt gilt
      }
      klimmzugFeder(auftritt, dt);
      klimmzugFeder(hub, dt);
      zeichneHeber(auftritt.x, hub.x);
      if (seit >= HEBEN_ENDE) {
        schliesseKlimmzug();
        return;
      }
    }
    klimmzugBild = requestAnimationFrame(naechstesBild);
  }

  zeichneMaennchen(schultern.x);
  zeichneHeber(0, 0);
  zeichneSeite();
  klimmzugBild = requestAnimationFrame(naechstesBild);
}

// Rechnet eine Feder um dt Sekunden weiter (x = Ort, v = Geschwindigkeit)
function klimmzugFeder(feder, dt) {
  const w = 2 * Math.PI / feder.dauer;
  for (let rest = dt; rest > 0; rest -= 0.004) { // in kleinen Häppchen, das bleibt stabil
    const h = Math.min(rest, 0.004);
    const kraft = -w * w * (feder.x - feder.ziel) - 2 * feder.daempfung * w * feder.v;
    feder.v += kraft * h;
    feder.x += feder.v * h;
  }
}

// Setzt die Oberkante der Seite neu. Je schneller sie gezogen wird, desto mehr
// hängen die Ecken hinterher – wie bei einem Tuch, das man in der Mitte anhebt.
function ziehSeite(oben, dt) {
  const tempo = dt > 0 ? (klimmzug.oben - oben) / dt : 0; // Pixel pro Sekunde nach oben
  const wunsch = Math.max(-30, Math.min(70, tempo * 0.05));
  klimmzug.durchhang += (wunsch - klimmzug.durchhang) * Math.min(1, dt * 14);
  klimmzug.oben = oben;
  zeichneSeite();
}

// Zeichnet die Seite und setzt den Text darauf
function zeichneSeite() {
  const k = klimmzug;
  const links = -4, rechts = k.breite + 4, unten = k.hoehe + 4; // etwas über den Rand hinaus

  // M = Stift absetzen, Q = Bogen (über einen Zugpunkt), L = Linie, Z = schließen
  document.querySelector(".klimmzug-seite").setAttribute("d",
    "M" + links + " " + (k.oben + k.durchhang) +
    " Q" + k.breite / 2 + " " + (k.oben - k.durchhang) + " " + rechts + " " + (k.oben + k.durchhang) +
    " L" + rechts + " " + unten + " L" + links + " " + unten + " Z");

  // Vom Klimmzug-Männchen ist nur zu sehen, was über der Kante ist
  document.getElementById("klimmzug-figur").style.clipPath =
    "inset(0 0 " + Math.max(0, k.hoehe - k.oben - 6) + "px 0)";

  // Der Text fährt fest auf der Seite mit (im oberen Drittel) und wird dabei etwas größer
  const anteil = 1 - Math.max(0, k.oben) / k.hoehe; // 0 = unten, 1 = ganz oben
  const y = Math.max(0, k.oben) + k.hoehe * 0.34;
  document.getElementById("klimmzug-text").style.transform =
    "translateY(" + (y - k.hoehe / 2) + "px) scale(" + (0.85 + 0.15 * anteil) + ")";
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

function zeichneMaennchen(schulter) {
  const k = klimmzug;
  const mitte = k.breite / 2;
  const huefte = schulter + k.rumpf;
  const fuss = huefte + k.bein;
  // Die Hände greifen nach oben bis zur Kante und bleiben dort,
  // bis er so weit drüber ist, dass sie mitmüssen.
  const hand = Math.min(Math.max(KLIMMZUG_RAND, schulter - k.arm), schulter + k.arm);

  // Linienzug als Text: M = Stift absetzen, L = Linie ziehen
  let linien = "M" + mitte + " " + schulter + " L" + mitte + " " + huefte; // Rumpf
  for (const seite of [-1, 1]) {
    const handX = mitte + seite * k.griff;
    const ellbogen = gelenk(mitte, schulter, handX, hand, k.arm / 2, seite);
    linien += " M" + mitte + " " + schulter +
      " L" + ellbogen.x + " " + ellbogen.y +
      " L" + handX + " " + hand;

    const fussX = mitte + seite * k.stand;
    const knie = gelenk(mitte, huefte, fussX, fuss, k.bein * 0.52, seite);
    linien += " M" + mitte + " " + huefte +
      " L" + knie.x + " " + knie.y +
      " L" + fussX + " " + fuss +
      " l" + (seite * 9) + " 0"; // kleiner Fuß, der die Seite festhält
  }

  const figur = document.getElementById("klimmzug-figur");
  for (const pfad of figur.querySelectorAll("path")) {
    pfad.setAttribute("d", linien);
  }
  for (const kreis of figur.querySelectorAll("circle")) {
    kreis.setAttribute("cx", mitte);
    kreis.setAttribute("cy", schulter - k.kopf);
    kreis.setAttribute("r", k.kopf);
  }
}

// Der Gewichtheber. auftritt: 0 = unter dem Bildschirm, 1 = an seinem Platz.
// hub: 0 = Stange an den Schultern, 1 = Stange über dem Kopf (Arme gestreckt).
function zeichneHeber(auftritt, hub) {
  const k = klimmzug;
  const g = Math.min(k.hoehe * 0.27, k.breite * 0.6); // seine „Größe“, alle Teile hängen daran
  const mitte = k.breite / 2;
  const boden = k.hoehe * 0.77 + (1 - auftritt) * (k.hoehe * 0.23 + g * 1.2);
  const huefte = boden - g * (0.31 + 0.025 * hub);    // beim Drücken streckt er die Beine
  const schulter = huefte - g * 0.3;
  const stange = schulter - g * 0.02 - g * 0.268 * hub;
  const arm = g * 0.36;
  const griff = g * 0.216;
  const halb = g * 0.5;                               // halbe Stangenlänge

  let linien = "M" + mitte + " " + schulter + " L" + mitte + " " + huefte;
  for (const seite of [-1, 1]) {
    const handX = mitte + seite * griff;
    const ellbogen = gelenk(mitte, schulter, handX, stange, arm / 2, seite);
    linien += " M" + mitte + " " + schulter +
      " L" + ellbogen.x + " " + ellbogen.y +
      " L" + handX + " " + stange;

    const fussX = mitte + seite * g * 0.13;
    const knie = gelenk(mitte, huefte, fussX, boden, g * 0.18, seite);
    linien += " M" + mitte + " " + huefte +
      " L" + knie.x + " " + knie.y +
      " L" + fussX + " " + boden +
      " l" + (seite * 9) + " 0";
  }
  linien += " M" + (mitte - halb) + " " + stange + " L" + (mitte + halb) + " " + stange;

  // An jedem Ende eine große und eine kleine Scheibe
  let scheiben = "";
  for (const seite of [-1, 1]) {
    for (const [abstand, hoch] of [[halb, g * 0.1], [halb - g * 0.06, g * 0.065]]) {
      scheiben += " M" + (mitte + seite * abstand) + " " + (stange - hoch) + " l0 " + hoch * 2;
    }
  }

  const heber = document.getElementById("klimmzug-heber");
  heber.querySelector(".klimmzug-koerper").setAttribute("d", linien);
  heber.querySelector(".klimmzug-scheiben").setAttribute("d", scheiben);
  const kopf = heber.querySelector("circle");
  kopf.setAttribute("cx", mitte);
  kopf.setAttribute("cy", schulter - g * 0.085 - 2);
  kopf.setAttribute("r", g * 0.085);
}

// Die Seite verschwindet auf demselben Weg, auf dem sie kam: nach unten
function schliesseKlimmzug() {
  const fenster = document.getElementById("klimmzug");
  if (!klimmzug || fenster.classList.contains("zu")) return;
  cancelAnimationFrame(klimmzugBild);
  fenster.classList.add("zu"); // Männchen verblassen, Tippen geht schon wieder „durch“
  if (klimmzug.fertig) klimmzug.fertig();

  // Los geht es genau dort, wo die Seite gerade ist (auch mitten im Klimmzug)
  const kante = { x: klimmzug.oben, v: 0, ziel: klimmzug.hoehe + 80, dauer: 0.5, daempfung: 1 };
  let letzte = performance.now();

  function naechstesBild(jetzt) {
    const dt = Math.min(0.05, Math.max(0, (jetzt - letzte) / 1000));
    letzte = jetzt;
    klimmzugFeder(kante, dt);
    ziehSeite(kante.x, dt);
    if (kante.x < klimmzug.hoehe + 30) {
      klimmzugBild = requestAnimationFrame(naechstesBild);
    } else {
      fenster.classList.add("versteckt");
    }
  }
  klimmzugBild = requestAnimationFrame(naechstesBild);
}

// Antippen schließt sofort
document.getElementById("klimmzug").addEventListener("click", schliesseKlimmzug);
