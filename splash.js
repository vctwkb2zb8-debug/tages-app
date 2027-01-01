// ===== Startanimation (Splash) =====
// Läuft nur beim Kaltstart (App war zuvor geschlossen), nicht nach „App aktualisieren“ (Neuladen).
// Das Bild steht schon im HTML (Block #splash), damit vom ersten Moment an etwas zu sehen ist; diese
// Datei bewegt es nur. Ablauf: Kreis → „d“ → „daily“ → zurück zum Kreis → Blinzeln → Flug in die Sonne:
// der Hintergrund gibt „Heute“ frei, der Kreis fliegt zur Sonne (morgens hinter den Hügeln, mittags oben,
// abends ist es der Mond), wird dabei kleiner als sie und geht in ihrer Mitte auf. Danach erscheint die Überschrift.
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
  const AUSBLENDEN = 150;            // ms in echter Zeit (nur wenn keine Sonne zu sehen ist)
  const AUSBLENDEN_TIPP = 120;

  // Flug in die Sonne (ms ab dem Moment, in dem das Zeichen wieder als Kreis steht und die App bereit ist)
  const HINTERGRUND = [100, 700];    // der Hintergrund blendet aus: die Landschaft darunter wird sichtbar
  const FEDER = { zeta: 0.86, omega: 2 * Math.PI / 0.95 };   // Flug: kommt mit kaum merklichem Nachschwingen an
  const AUGE_REIN = [850, 1250];     // der Punkt gleitet in die Mitte und verschwindet …
  const AUFGEHEN = [1000, 1450];     // … und der Ring löst sich in der Sonne auf
  const PULS = [1000, 1700];         // die Sonne wird dabei kurz ein wenig größer
  const TITEL_EIN = [1300, 2000];    // danach erscheint die Überschrift
  const GROESSE = 0.56;              // so groß kommt das Zeichen an, gemessen an der Sonne (1 = gleich groß)
  const VERSINKEN = 0.6;             // beim Auflösen schrumpft es noch auf diesen Anteil
  const RING = 82.5;                 // Durchmesser des Kreises in Einheiten der Zeichnung (mit Strichstärke)
  const RING_LINKS = 1.875;          // so weit links von der Mitte der Zeichnung sitzt der Kreis

  // Breite jedes Buchstabens bis zum nächsten (a, i, l, y), passend zu den Pfaden im HTML
  // Die Buchstaben nach dem „d“ sind ein klein wenig kleiner als das „d“ (BUCHSTABEN_MASS), die Breiten schrumpfen mit
  const BUCHSTABEN_MASS = 0.94;
  const BREITEN = [52, 14.5, 14.5, 47].map(function (w) { return w * BUCHSTABEN_MASS; });

  const buehne = overlay.querySelector("#splash-buehne");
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

  // Wo steht die Sonne gerade? Gibt null zurück, wenn keine zu sehen ist: dann wird einfach ausgeblendet.
  function bereiteFlug() {
    const bereich = document.querySelector("section:not(.versteckt):not(#einstellungen)");
    const sonne = bereich && bereich.querySelector(".szene-scheibe");
    if (!sonne) return null;
    const r = sonne.getBoundingClientRect(), o = overlay.getBoundingClientRect(), b = svg.getBoundingClientRect();
    if (!r.width || r.bottom < 0 || r.top > o.height) return null;
    const einheit = b.width / 300;   // so viele px ist eine Einheit der Zeichnung groß
    const ziel = GROESSE * r.width / (RING * einheit);

    // Die Linie des hinteren Hügels in Bildschirm-Pixeln: dahinter verschwindet der Ring wie die Sonne
    const huegel = bereich.querySelector(".huegel"), h = huegel.ownerSVGElement.getBoundingClientRect();
    const zahlen = huegel.getAttribute("d").split("L")[0].match(/-?[\d.]+/g).map(Number);
    return {
      titel: bereich.querySelector("#szene-inhalt") || bereich.querySelector("h2"),
      sonne: sonne,
      dx: r.left + r.width / 2 - (o.left + o.width / 2),
      links: RING_LINKS * einheit,   // der Kreis sitzt etwas links in der Zeichnung: wird mit der Größe ausgeglichen
      dy: r.top + r.height / 2 - (o.top + o.height / 2),
      ziel: ziel,
      linie: zahlen.map(function (z, i) { return i % 2 ? h.top + z * h.height / 130 : h.left + z * h.width / 390; }),
      breite: o.width, hoehe: o.height
    };
  }

  // Ein Bild des Flugs, s = ms seit dem Start. Gibt true zurück, wenn alles fertig ist.
  function fliege(s, a) {
    overlay.style.setProperty("--splash-hg", String(1 - glatt(phase(s, HINTERGRUND[0], HINTERGRUND[1]))));
    const an = feder(s / 1000);   // 0 → 1
    const mass = mische(1, a.ziel, an) * mische(1, VERSINKEN, glatt(phase(s, AUFGEHEN[0], AUFGEHEN[1])));
    svg.style.transform = "translate(" + ((a.dx + a.links * mass) * an).toFixed(2) + "px," +
      (a.dy * an).toFixed(2) + "px) scale(" + mass.toFixed(4) + ")";

    // Die Hügellinie kommt von unten mit hoch und liegt bei der Ankunft genau auf dem Hügel
    const tiefer = a.hoehe * Math.max(0, 1 - an);
    const p = a.linie.map(function (z, i) { return (i % 2 ? z + tiefer : z).toFixed(1); });
    buehne.style.clipPath = 'path("M' + p.slice(0, 2).join(" ") + " C" + p.slice(2).join(" ") +
      " L" + (a.breite + 50) + " -500 L-50 -500 Z" + '")';

    const rein = glatt(phase(s, AUGE_REIN[0], AUGE_REIN[1]));
    setze(auge, "cx", mische(94, 60, rein));
    setze(auge, "cy", mische(24, 60, rein));
    setze(auge, "rx", 11 * (1 - rein));
    setze(auge, "ry", 11 * (1 - rein));
    svg.style.opacity = String(1 - glatt(phase(s, AUFGEHEN[0], AUFGEHEN[1])));
    const puls = Math.sin(Math.PI * glatt(phase(s, PULS[0], PULS[1])));
    a.sonne.style.transform = "var(--scheibe-ort) scale(" + (1 + 0.07 * puls).toFixed(4) + ")";

    a.titel.style.opacity = String(glatt(phase(s, TITEL_EIN[0], TITEL_EIN[1])));
    if (s >= AUFGEHEN[1]) overlay.style.display = "none";
    return s >= TITEL_EIN[1];
  }

  // Alles, was der Flug verstellt hat, wieder freigeben (am Ende oder beim Überspringen)
  function raeumeFlugAuf(a) {
    a.titel.style.opacity = "";
    a.sonne.style.transform = "";
    svg.style.willChange = "";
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
    svg.style.transform = ""; svg.style.opacity = ""; svg.style.willChange = ""; buehne.style.clipPath = "";
    letztesM = -1;
    for (const el of overlay.querySelectorAll("*")) el.splashWerte = null;
    zeichne(0);
    // Absichtlich auch bei „Bewegung reduzieren“ (Lars' iPhone hat das an und wollte die Animation sehen):
    // sie ist kurz und ohne große Wege. Wer sie dort ruhig will: hier prefers-reduced-motion abfragen.
    let start = null, ausblendenAb = null, flugAb = null, flug = null;   // start = erstes Bild, nicht der Skriptstart: das App-Laden blockiert ja kurz

    function schritt(jetzt) {
      if (dieserLauf !== durchlauf) return;
      if (start === null) start = jetzt;
      const t = jetzt - start, a = t * TEMPO;

      if (ausblendenAb === null && flugAb === null) {
        if (ueberspringen) {
          ausblendenAb = t;
        } else {
          zeichne(a);
          if (fertig) {
            const l = a - LADE_START;
            const imStand = (a >= BLINZELN_ENDE && a < LADE_START) ||   // noch vor dem Drehen
              (l >= DREHUNG && (l % ZYKLUS >= DREHUNG || l % ZYKLUS < 35));   // Drehung zu Ende, im Stand
            if (imStand) {
              flug = bereiteFlug();
              if (flug) {
                flugAb = t;
                flug.titel.style.opacity = "0";   // die Überschrift wartet, bis das Zeichen in der Sonne ist
                svg.style.willChange = "transform, opacity";
              } else {
                ausblendenAb = t;
              }
            }
          }
        }
      }
      if (flugAb !== null && ausblendenAb === null) {
        if (ueberspringen) {
          ausblendenAb = t;   // Tippen: alles sofort beenden, Überschrift gleich zeigen
          raeumeFlugAuf(flug);
        } else if (fliege((t - flugAb) * TEMPO, flug)) {
          raeumeFlugAuf(flug);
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
