// ===== Klimmzug: die Animation am Ende der Satzpause =====
// Ein Strichmännchen springt aus der Timer-Leiste, greift den oberen Bildschirmrand,
// macht einen Klimmzug und zieht dabei die Leiste mit den Füßen zur ganzen Seite hoch.
//
// Der Trick: Von selbst bewegt sich nur EINE Zahl – die Höhe der Schultern.
// Hände, Ellbogen, Knie, Füße und die Seite werden daraus ausgerechnet.
// Die Zahl hängt an einer „Feder“: Man sagt ihr nur, wohin sie will, und sie
// schwingt weich dorthin. Auch mitten in der Bewegung, ohne Ruckeln.
// (Gezählt wird wie immer am Bildschirm: 0 ist oben, größere Zahlen sind weiter unten.)

const KLIMMZUG_ANZEIGE = 3; // so viele Sekunden bleibt die Nachricht stehen

let klimmzugBild = null;  // das nächste Einzelbild, das der Browser zeichnen soll
let klimmzugUhr = null;   // der „Wecker“, der die Seite wieder schließt
let klimmzug = null;      // alles über den laufenden Durchgang (Maße, Federn …)

// nachricht = der Text auf der Seite, fertig = Funktion für danach
function zeigeKlimmzug(nachricht, fertig) {
  clearTimeout(klimmzugUhr);
  cancelAnimationFrame(klimmzugBild);

  const fenster = document.getElementById("klimmzug");
  const schrift = document.getElementById("klimmzug-text");
  schrift.textContent = nachricht;
  fenster.classList.remove("versteckt", "angekommen", "zu");

  // Wo ist die Timer-Leiste gerade? Von dort geht alles aus.
  const leiste = document.getElementById("pause").getBoundingClientRect();
  const leisteText = document.getElementById("pause-text").getBoundingClientRect();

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
    arm: hoehe * 0.22,
    rumpf: hoehe * 0.18,
    bein: hoehe * 0.27,
    kopf: Math.min(hoehe * 0.032, 25),      // Radius
    griff: Math.min(breite * 0.17, 70),     // Abstand jeder Hand von der Mitte
    stand: Math.min(breite * 0.1, 40),      // Abstand jedes Fußes von der Mitte
    start: leiste.top,                      // Oberkante der Timer-Leiste
    startUnten: leiste.bottom,
    textX: leisteText.left + leisteText.width / 2,
    textGroesse: 22 / parseFloat(getComputedStyle(schrift).fontSize), // so klein wie in der Leiste
    oben: leiste.top,                       // Oberkante der Seite
    durchhang: 0                            // wie weit die Ecken hinterherhängen
  };

  // Ab wann (Sekunden) wollen die Schultern wohin?
  // dauer = wie flott die Feder ist, daempfung = 1 ohne Nachfedern, kleiner federt nach
  const haengen = Math.sqrt(klimmzug.arm * klimmzug.arm - klimmzug.griff * klimmzug.griff);
  const stationen = [
    { ab: 0,    ziel: klimmzug.start + klimmzug.kopf, dauer: 0.3,  daempfung: 0.8 },  // lugt aus der Leiste
    { ab: 0.45, ziel: haengen,                        dauer: 0.5,  daempfung: 0.72 }, // springt an den Rand
    { ab: 1.25, ziel: klimmzug.kopf,                  dauer: 0.5,  daempfung: 1 },    // Klimmzug
    { ab: 2.0,  ziel: -(klimmzug.rumpf + klimmzug.bein) - 80, dauer: 0.55, daempfung: 1 } // drüber
  ];

  // Am Anfang steckt er ganz in der Leiste
  const schultern = { x: klimmzug.start + klimmzug.arm + 20, v: 0 };
  Object.assign(schultern, stationen[0]);
  let naechste = 1;
  let zeit = 0;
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

    // Die Seite beginnt bei den Füßen (nie tiefer als die Leiste, nie höher als der Bildschirm)
    ziehSeite(Math.max(0, Math.min(klimmzug.start, fuss)), dt);

    if (fuss < -20 && Math.abs(klimmzug.durchhang) < 1) {
      fenster.classList.add("angekommen");
      klimmzugUhr = setTimeout(schliesseKlimmzug, KLIMMZUG_ANZEIGE * 1000);
    } else {
      klimmzugBild = requestAnimationFrame(naechstesBild);
    }
  }

  zeichneMaennchen(schultern.x);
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

// Zeichnet die Seite und setzt den Text in ihre Mitte
function zeichneSeite() {
  const k = klimmzug;
  const hochgezogen = Math.max(0, k.start - k.oben);
  // Unten ist sie erst so tief wie die Leiste, beim Hochziehen reicht sie bis ganz unten
  const unten = k.startUnten + (k.hoehe - k.startUnten) * Math.min(1, hochgezogen / 100);

  // M = Stift absetzen, Q = Bogen (über einen Zugpunkt), L = Linie, Z = schließen
  document.querySelector(".klimmzug-seite").setAttribute("d",
    "M0 " + (k.oben + k.durchhang) +
    " Q" + k.breite / 2 + " " + (k.oben - k.durchhang) + " " + k.breite + " " + (k.oben + k.durchhang) +
    " L" + k.breite + " " + unten + " L0 " + unten + " Z");

  // Von ihm ist nur zu sehen, was über der Kante ist (so kommt er aus der Leiste heraus)
  document.getElementById("klimmzug-figur").style.clipPath =
    "inset(0 0 " + (k.hoehe - k.oben - 6) + "px 0)";

  // Der Text wandert von seinem Platz in der Leiste in die Bildschirmmitte und wird groß
  const anteil = Math.min(1, hochgezogen / k.start); // 0 = Leiste, 1 = ganze Seite
  const x = k.textX + (k.breite / 2 - k.textX) * Math.min(1, anteil * 3);
  const y = (k.oben + unten) / 2;
  const groesse = k.textGroesse + (1 - k.textGroesse) * anteil;
  document.getElementById("klimmzug-text").style.transform =
    "translate(" + (x - k.breite / 2) + "px, " + (y - k.hoehe / 2) + "px) scale(" + groesse + ")";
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
  // Die Hände greifen nach oben bis zur Kante (0) und bleiben dort,
  // bis er so weit drüber ist, dass sie mitmüssen.
  const hand = Math.min(Math.max(0, schulter - k.arm), schulter + k.arm);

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
      " l" + (seite * 12) + " 0"; // kleiner Fuß, der die Seite festhält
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

// Die Seite verschwindet auf demselben Weg, auf dem sie kam: nach unten
function schliesseKlimmzug() {
  const fenster = document.getElementById("klimmzug");
  if (!klimmzug || fenster.classList.contains("zu")) return;
  clearTimeout(klimmzugUhr);
  cancelAnimationFrame(klimmzugBild);
  fenster.classList.add("zu"); // Männchen verblasst, Tippen geht schon wieder „durch“
  if (klimmzug.fertig) klimmzug.fertig();

  // Los geht es genau dort, wo die Seite gerade ist (auch mitten im Klimmzug)
  const kante = { x: klimmzug.oben, v: 0, ziel: klimmzug.hoehe + 80, dauer: 0.5, daempfung: 1 };
  klimmzug.start = klimmzug.hoehe;
  klimmzug.startUnten = klimmzug.hoehe;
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
