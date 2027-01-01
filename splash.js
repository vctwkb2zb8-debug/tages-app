// ===== Startanimation (Splash) =====
// Läuft nur beim Kaltstart (App war zuvor geschlossen), nicht nach „App aktualisieren“ (Neuladen).
// Das Bild steht schon im HTML (Block #splash), damit vom ersten Moment an etwas zu sehen ist; diese
// Datei bewegt es nur. Ablauf: Kreis → „d“ → „daily“ → zurück zum Kreis → Blinzeln → Aufstieg:
// der Kreis wandert (als kleines Zeichen) zur Überschrift, bleibt 1 s stehen, federt kurz ein, fährt nach
// oben hinaus, danach blendet die Überschrift (z. B. „Heute“) langsam ein.
// Ist die App nach dem Blinzeln noch nicht fertig, dreht sich der Kreis als Ladeanzeige weiter, bis
// beendeSplash() gerufen wird (das macht das Ende von app.js). Tippen überspringt alles.
//
// Diese Datei lädt zuerst und braucht nichts aus den anderen Dateien.

(function () {
  const overlay = document.getElementById("splash");
  if (!overlay) return;

  const MERKER = "splash-gezeigt";   // in sessionStorage: beim echten App-Start leer, beim Neuladen noch da
  const TEMPO = 1;                   // Wiedergabetempo: 1 = wie geplant (Zahlen unten in ms)
  // Zeitplan (ms): Kreis → „d“ 90–400 · Buchstaben wachsen nacheinander 320–910 · „daily“ steht ~0,3 s ·
  // Zurückziehen und Zentrieren 1230–1640 · Blinzeln 1630–1795 · danach ausblenden (~0,15 s) ≈ 1,9 s
  const BLINZELN_ENDE = 1795;        // ab hier steht das Zeichen wieder in Ausgangsform
  const LADE_START = 1900;           // erst jetzt beginnt (falls nötig) die Drehung als Ladeanzeige
  const DREHUNG = 720;               // eine Umdrehung
  const ZYKLUS = DREHUNG + 230;      // Umdrehung + kurze Pause im Stand
  const AUSBLENDEN = 150;            // ms in echter Zeit (nur wenn es keine Überschrift zum Hinwandern gibt)
  const AUSBLENDEN_TIPP = 120;

  // Aufstieg (ms ab dem Moment, in dem das Zeichen wieder als Kreis steht und die App bereit ist)
  const HINTERGRUND = [200, 800];    // der Hintergrund blendet aus: die App darunter wird sichtbar
  const FEDER = { zeta: 0.78, omega: 2 * Math.PI / 0.8 };   // Wanderung zur Überschrift: kommt mit ganz leichtem Nachschwingen an
  const EINFEDERN = [1800, 1980];    // nach ~1 s Stehen kurz nach unten ducken …
  const ABFAHRT = [1980, 2500];      // … und nach oben hinausschießen
  const TITEL_EIN = [2500, 3300];    // danach blendet die Überschrift langsam ein
  const ZIEL_GROESSE = 40;           // so groß (px) ist der Kreis, wenn er an der Überschrift steht
  const DUCKEN = 9;                  // px, die das Zeichen vor der Abfahrt nach unten federt

  // Breite jedes Buchstabens bis zum nächsten (a, i, l, y), passend zu den Pfaden im HTML
  // Die Buchstaben nach dem „d“ sind ein klein wenig kleiner als das „d“ (BUCHSTABEN_MASS), die Breiten schrumpfen mit
  const BUCHSTABEN_MASS = 0.94;
  const BREITEN = [52, 14.5, 14.5, 47].map(function (w) { return w * BUCHSTABEN_MASS; });

  const svg = overlay.querySelector("svg");
  const zeichen = overlay.querySelector("#splash-zeichen");
  const strich = overlay.querySelector("#splash-strich");
  const auge = overlay.querySelector("#splash-auge");
  const buchstaben = Array.from(overlay.querySelectorAll(".splash-buchstabe"));
  const rotor = overlay.querySelector("#splash-rotor");
  const schweife = overlay.querySelector("#splash-schweife");
  const bogenSchweif = overlay.querySelector("#splash-bogen-schweif");
  const augenSchweif = overlay.querySelector("#splash-augen-schweif");
  const bogenVerlauf = overlay.querySelector("#splash-bogen-verlauf");
  const augenVerlauf = overlay.querySelector("#splash-augen-verlauf");

  // Kreis (A, offen) und „d“ (B): je 14 Zahlen = 7 Punkte, dazwischen wird gemischt
  const A = [60, 24, 40, 24, 24, 40, 24, 60, 24, 80, 40, 96, 60, 96, 80, 96, 96, 80, 96, 60, 96, 60, 96, 60, 96, 60, 96, 60];
  const B = [76, 75, 76, 64.5, 67.5, 56, 57, 56, 46.5, 56, 38, 64.5, 38, 75, 38, 85.5, 46.5, 94, 57, 94, 67.5, 94, 76, 85.5, 76, 75, 76, 45];

  const klemme = function (x) { return Math.max(0, Math.min(1, x)); };
  const glatt = function (x) { x = klemme(x); return x * x * (3 - 2 * x); };
  const raus = function (x) { x = klemme(x); return 1 - Math.pow(1 - x, 3); };   // schnell los, sanft am Ziel (Einblenden)
  const sanft = function (x) { x = klemme(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };   // sanft los, sanft am Ziel
  const mische = function (a, b, t) { return a + (b - a) * t; };
  const phase = function (t, a, b) { return klemme((t - a) / (b - a)); };

  function pfad(m) {
    const p = A.map(function (a, i) { return mische(a, B[i], m).toFixed(3); });
    return "M" + p.slice(0, 2).join(" ") + " C" + p.slice(2, 8).join(" ") + " C" + p.slice(8, 14).join(" ") +
      " C" + p.slice(14, 20).join(" ") + " C" + p.slice(20, 26).join(" ") + " L" + p.slice(26).join(" ");
  }

  // Schweif: eine nach hinten schmaler werdende Fläche entlang des Kreises (statt harter Geisterbilder)
  function schweif(element, verlauf, radius, winkel, laenge, breite) {
    const aussen = [], innen = [];
    const xy = function (a, r) { return [60 + r * Math.cos(a * Math.PI / 180), 60 + r * Math.sin(a * Math.PI / 180)]; };
    for (let i = 0; i <= 24; i++) {
      const u = i / 24, a = winkel - laenge * u, halb = breite * Math.pow(1 - u, 1.35);
      aussen.push(xy(a, radius + halb));
      innen.push(xy(a, radius - halb));
    }
    const punkte = aussen.concat(innen.reverse()).map(function (p) { return p.map(function (x) { return x.toFixed(2); }).join(" "); });
    element.setAttribute("d", "M" + punkte.join(" L") + " Z");
    const kopf = xy(winkel, radius), ende = xy(winkel - laenge, radius);
    verlauf.setAttribute("x1", kopf[0]); verlauf.setAttribute("y1", kopf[1]);
    verlauf.setAttribute("x2", ende[0]); verlauf.setAttribute("y2", ende[1]);
  }

  const gesamtBreite = BREITEN.reduce(function (s, w) { return s + w; }, 0);
  // Hier beginnt der erste Buchstabe neben dem „d“. Rechnerisch gleich weit (80) wirkte das „d“ zu weit weg:
  // das runde „a“ neben dem geraden Strich des „d“ lässt optisch mehr Luft, also 2,5 näher heran.
  const BASIS = 77.5;

  // Schreibt ein Attribut nur, wenn sich der Wert wirklich geändert hat: jedes Schreiben lässt den
  // Browser die Grafik neu berechnen, und auf dem Handy summiert sich das.
  let letztesM = -1;
  function setze(element, name, wert) {
    const gemerkt = element.splashWerte || (element.splashWerte = {});
    if (gemerkt[name] === wert) return;
    gemerkt[name] = wert;
    element.setAttribute(name, wert);
  }

  // Zeichnet das Bild zur Zeit ms
  function zeichne(ms) {
    const m = glatt(phase(ms, 90, 400)) * (1 - sanft(phase(ms, 1280, 1640)));   // 0 = Kreis, 1 = „d“
    // Jeder Buchstabe blendet ein und gleitet dabei ein kleines Stück vom „d“ weg an seinen Platz (kein Stauchen).
    // Sanfter Start UND sanftes Ende (glatt): mit schnellem Start gäbe es bei jedem der vier Buchstaben einen kleinen Ruck.
    const wachs = buchstaben.map(function (_, i) { return glatt(phase(ms, 320 + 100 * i, 660 + 100 * i)); });
    const sichtbar = BREITEN.reduce(function (s, w, i) { return s + w * wachs[i]; }, 0);
    const ganzVersatz = 150 - (35 + BASIS + gesamtBreite) / 2;
    const kreisVersatz = 150 - (18.75 + 105) / 2;
    const aufbauVersatz = 150 - (mische(18.75, 35, m) + mische(105, BASIS, m) + sichtbar) / 2;
    const einrasten = sanft(phase(ms, 1230, 1640));
    const zurueckAb = 1230;
    const versatz = ms < zurueckAb ? aufbauVersatz : mische(ganzVersatz, kreisVersatz, einrasten);

    let ort = BASIS;   // fester Platz jedes Buchstabens
    for (let i = 0; i < buchstaben.length; i++) {
      const b = buchstaben[i], p = wachs[i], w = BREITEN[i];
      if (ms < zurueckAb) {
        setze(b, "opacity", p);
        setze(b, "transform", "translate(" + (ort - 14 * (1 - p)) + " 94) scale(" + BUCHSTABEN_MASS + ")");
      } else {
        // Zurückziehen: von hinten nach vorn, jeder gleitet zur Mitte und verblasst
        const zurueck = sanft(phase(ms, zurueckAb + 35 * (3 - i), zurueckAb + 35 * (3 - i) + 300));
        const x = mische(ort + ganzVersatz, 150 - w / 2, zurueck * 0.65);
        setze(b, "opacity", 1 - zurueck);
        setze(b, "transform", "translate(" + (x - versatz) + " 94) scale(" + BUCHSTABEN_MASS + ")");
      }
      ort += w;
    }

    setze(zeichen, "transform", "translate(" + versatz + " " + mische(5, -9, m) + ")");
    // Kreis/„d“ und Auge ändern sich nur, wenn sich m ändert (nicht, solange die Buchstaben erscheinen)
    if (m !== letztesM) {
      letztesM = m;
      setze(strich, "d", pfad(m));
      setze(strich, "stroke-width", mische(10.5, 5.6, m));
      setze(auge, "cx", mische(94, 76, m));
      setze(auge, "cy", mische(24, 45, m));
      setze(auge, "opacity", 1 - glatt(phase(m, 0.12, 0.75)));
    }
    const blinzeln = glatt(phase(ms, 1630, 1695)) * (1 - glatt(phase(ms, 1705, 1795)));
    setze(auge, "rx", mische(11, 12.2, blinzeln) * (1 - 0.55 * m));
    setze(auge, "ry", mische(11, 0.85, blinzeln) * (1 - 0.55 * m));

    // Kreis und Punkt drehen als Einheit; die Schweife gibt es nur bei Bewegung
    const ladeZeit = Math.max(0, ms - LADE_START);
    const innerhalb = ladeZeit % ZYKLUS;
    const lauf = phase(innerhalb, 0, DREHUNG);
    const winkel = ms < LADE_START ? 0 : 360 * glatt(lauf);
    const tempo = ms < LADE_START ? 0 : 4 * lauf * (1 - lauf);
    setze(rotor, "transform", "rotate(" + winkel + " 60 60)");
    const einzug = 1 - 0.18 * tempo;   // der Punkt gleitet beim Drehen etwas nach innen
    if (ms >= LADE_START) {
      setze(auge, "cx", 60 + 34 * einzug);
      setze(auge, "cy", 60 - 36 * einzug);
    }
    setze(schweife, "opacity", tempo);
    if (tempo > 0) {
      schweif(bogenSchweif, bogenVerlauf, 36, 0, 42 * tempo, 4.7);
      schweif(augenSchweif, augenVerlauf, Math.hypot(34, 36) * einzug, Math.atan2(-36, 34) * 180 / Math.PI, 40 * tempo, 8.0);
    }
  }

  // Feder von 0 nach 1 (Start in Ruhe), x in Sekunden; bei zeta < 1 schwingt sie ein wenig über
  function feder(x) {
    const z = FEDER.zeta, w = FEDER.omega, wd = w * Math.sqrt(1 - z * z);
    return 1 - Math.exp(-z * w * x) * (Math.cos(wd * x) + (z * w / wd) * Math.sin(wd * x));
  }

  // Wohin wandert das Zeichen? Zur Überschrift des gerade sichtbaren Bereichs (bei „Heute“ also „Heute“).
  // Gibt null zurück, wenn es keine sichtbare Überschrift gibt: dann wird einfach ausgeblendet.
  function bereiteAufstieg() {
    const titel = document.querySelector("section:not(.versteckt):not(#einstellungen) h2");
    if (!titel) return null;
    const r = titel.getBoundingClientRect(), o = overlay.getBoundingClientRect(), b = svg.getBoundingClientRect();
    if (!r.height || r.bottom < 0 || r.top > o.height) return null;
    const mitteX = o.left + o.width / 2, mitteY = o.top + o.height / 2;
    const einheit = b.width / 300;   // so viele px ist eine Einheit der Zeichnung groß
    return {
      titel: titel.closest("#szene-inhalt") || titel,   // auf „Heute“ erscheinen Überschrift und Knopf gemeinsam
      dx: r.left + r.width / 2 - mitteX,
      dy: r.top + r.height / 2 - mitteY,
      ziel: ZIEL_GROESSE / (82 * einheit),   // der Kreis ist ~82 Einheiten groß
      oben: -40 - mitteY                      // so weit nach oben, dass er ganz draußen ist
    };
  }

  // Ein Bild des Aufstiegs, s = ms seit dem Start des Aufstiegs. Gibt true zurück, wenn alles fertig ist.
  function steige(s, a) {
    overlay.style.setProperty("--splash-hg", String(1 - glatt(phase(s, HINTERGRUND[0], HINTERGRUND[1]))));
    const an = feder(s / 1000);   // 0 → 1 (mit leichtem Überschwingen)
    const duck = sanft(phase(s, EINFEDERN[0], EINFEDERN[1]));
    const fahrt = Math.pow(phase(s, ABFAHRT[0], ABFAHRT[1]), 2.2);   // langsam los, dann immer schneller
    const unten = a.dy + DUCKEN * duck;
    const x = a.dx * an;
    const y = mische(a.dy * an, unten, duck) + (a.oben - unten) * fahrt;
    const massstab = mische(1, a.ziel, an) * (1 - 0.07 * duck * (1 - fahrt));
    svg.style.transform = "translate(" + x.toFixed(2) + "px," + y.toFixed(2) + "px) scale(" + massstab.toFixed(4) + ")";
    a.titel.style.opacity = String(glatt(phase(s, TITEL_EIN[0], TITEL_EIN[1])));
    if (s >= ABFAHRT[1]) overlay.style.display = "none";   // das Zeichen ist draußen; die Überschrift blendet noch ein
    return s >= TITEL_EIN[1];
  }

  let bild = 0, durchlauf = 0, gestartet = false, fertig = false, ueberspringen = false;

  function starte(erzwingen) {
    let schonGesehen = false;
    try { schonGesehen = !!sessionStorage.getItem(MERKER); } catch (e) { /* ohne Speicher: einfach zeigen */ }
    if (!erzwingen && (gestartet || schonGesehen)) { overlay.style.display = "none"; return; }
    gestartet = true; fertig = false; ueberspringen = false;
    try { sessionStorage.setItem(MERKER, "1"); } catch (e) { /* egal */ }

    const dieserLauf = ++durchlauf;
    cancelAnimationFrame(bild);
    overlay.style.display = ""; overlay.style.opacity = "1";
    overlay.style.setProperty("--splash-hg", "1");
    svg.style.transform = ""; svg.style.willChange = "";
    letztesM = -1;
    for (const el of overlay.querySelectorAll("*")) el.splashWerte = null;
    zeichne(0);
    // Absichtlich auch bei „Bewegung reduzieren“ (Lars' iPhone hat das an und wollte die Animation sehen):
    // sie ist kurz und ohne große Wege. Wer sie dort ruhig will: hier prefers-reduced-motion abfragen.
    let start = null, ausblendenAb = null, aufstiegAb = null, aufstieg = null;   // start = erstes Bild, nicht der Skriptstart: das App-Laden blockiert ja kurz

    function schritt(jetzt) {
      if (dieserLauf !== durchlauf) return;
      if (start === null) start = jetzt;
      const t = jetzt - start, a = t * TEMPO;

      if (ausblendenAb === null && aufstiegAb === null) {
        if (ueberspringen) {
          ausblendenAb = t;
        } else {
          zeichne(a);
          if (fertig) {
            const l = a - LADE_START;
            const imStand = (a >= BLINZELN_ENDE && a < LADE_START) ||   // noch vor dem Drehen
              (l >= DREHUNG && (l % ZYKLUS >= DREHUNG || l % ZYKLUS < 35));   // Drehung zu Ende, im Stand
            if (imStand) {
              aufstieg = bereiteAufstieg();
              if (aufstieg) {
                aufstiegAb = t;
                aufstieg.titel.style.opacity = "0";   // die Überschrift wartet, bis das Zeichen oben vorbei ist
                svg.style.willChange = "transform";
              } else {
                ausblendenAb = t;
              }
            }
          }
        }
      }
      if (aufstiegAb !== null && ausblendenAb === null) {
        if (ueberspringen) {
          ausblendenAb = t;   // Tippen: alles sofort beenden, Überschrift gleich zeigen
          aufstieg.titel.style.opacity = "";
        } else if (steige((t - aufstiegAb) * TEMPO, aufstieg)) {
          aufstieg.titel.style.opacity = "";
          svg.style.willChange = "";
          return;
        }
      }
      if (ausblendenAb !== null) {
        const dauer = ueberspringen ? AUSBLENDEN_TIPP : AUSBLENDEN;
        const p = glatt(phase(t, ausblendenAb, ausblendenAb + dauer));
        overlay.style.opacity = String(1 - p);
        if (p >= 1) { overlay.style.display = "none"; svg.style.willChange = ""; return; }
      }
      bild = requestAnimationFrame(schritt);
    }
    bild = requestAnimationFrame(schritt);
  }

  overlay.addEventListener("pointerdown", function () { ueberspringen = true; });   // Tippen überspringt

  window.starteSplash = starte;   // starteSplash(true) spielt erneut ab (zum Ausprobieren)
  window.starteSplash.bild = zeichne;   // zeichne(ms): ein einzelnes Bild, nur zum Testen
  window.beendeSplash = function () { fertig = true; };   // „die App ist bereit“ (Ende von app.js)

  starte(false);
})();
