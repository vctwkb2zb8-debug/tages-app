// ===== Reiter „Body“ (die Kurzfassung auf „Heute“ steht in infos.js) =====
// Lädt VOR app.js. Benutzt symbole.js für die Piktogramme und ein paar Helfer aus app.js
// (laden, heute, verschiebeTag …), die erst beim Aufrufen gebraucht werden.

// --- Körperdaten (Garmin, kommt fertig ausgewertet im Mail-Code mit) ---

// Die Mail rechnet Ampel, Fazit und Hinweise aus. Die App zeigt sie nur an.
// Jede Ampelfarbe hat auch ein eigenes Zeichen (die Farbe allein sieht nicht jeder)
const AMPEL_SYMBOL = { gruen: "haken", gelb: "warnung", rot: "halt" };

function ampelSymbol(k) {
  return k.schlaf_fehlt ? "uhr" : AMPEL_SYMBOL[k.ampel] || "herz";
}

// Das Fazit kommt als ein Satz („Mittel erholt: locker trainieren.“). Hier wird daraus eine Überschrift
// mit Zeichen und darunter, was das für heute heißt. Steht auf „Heute“ und oben im Reiter „Body“.
function tagesform(k) {
  const [form, ...rest] = (k.fazit || "").split(/:\s+/);
  const rat = rest.join(": ");

  const block = baue("span", "tagesform ampel-" + (k.ampel || "keine"));
  const zeichen = baue("span", "tagesform-zeichen");
  zeichen.append(symbol(ampelSymbol(k)));
  const text = baue("span", "tagesform-text");
  text.append(baue("strong", form.length > 32 ? "lang" : "", rat ? form : form.replace(/\.$/, "")));
  if (rat) text.append(baue("span", "", rat.charAt(0).toUpperCase() + rat.slice(1)));
  block.append(zeichen, text);
  return block;
}

// Zu welcher Kennzahl gehört ein Hinweis? Das Wort, das im Satz zuerst vorkommt, entscheidet.
const HINWEIS_WORTE = [
  [/body battery|akku/i, "body_battery_max"], [/hrv|herzfrequenzvari/i, "hrv_nacht_ms"], [/puls/i, "ruhepuls"],
  [/schlaf|geschlafen|sleep/i, "schlaf_h"], [/readiness|bereitschaft/i, "readiness"], [/stress/i, "stress_avg"],
  [/schritt/i, "schritte"], [/vo2|fitness|belastung|training/i, "vo2max"], [/atmung|atem/i, "atmung_schlaf"],
  [/spo2|sauerstoff/i, "spo2_schlaf"]
];

function hinweisKennzahl(satz) {
  const treffer = HINWEIS_WORTE
    .map(function (w) { return { ort: satz.search(w[0]), feld: w[1] }; })
    .filter(function (t) { return t.ort >= 0; })
    .sort(function (a, b) { return a.ort - b.ort; })[0];
  return treffer && BODY_KENNZAHLEN.find(function (z) { return z.feld === treffer.feld; });
}

// Die Hinweise als Liste: vorn das Zeichen der Kennzahl in ihrer Farbe, daneben der Satz
function hinweisListe(hinweise) {
  const liste = baue("ul", "body-hinweise");
  for (const satz of hinweise) {
    if (!satz.trim()) continue;
    const punkt = baue("li");
    const kennzahl = hinweisKennzahl(satz);
    const zeichen = baue("span", "hinweis-zeichen");
    if (kennzahl) {
      zeichen.style.color = "var(" + kennzahl.farbe + ")";
      zeichen.append(symbol(kennzahl.bild));
    }
    punkt.append(zeichen, baue("span", "", satz));
    liste.append(punkt);
  }
  return liste;
}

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

// ===== Reiter „Body“: Körperdaten mit Verlauf =====
// Die Werte kommen fertig aus der automatisch geholten Datei (mail-daten.auto):
// "koerper" = heutige Einschätzung, "verlauf" = Tageswerte der letzten 60 Tage.
// Diagramme zeichnet die App selbst als SVG (kleine Zeichenanweisungen, keine Bibliothek).

// Jede Kennzahl: Feld im Verlauf, Name, Einheit, Nachkommastellen, Farbe (CSS-Variable),
// Diagrammart und ob „höher“ gut oder schlecht ist (für den Pfeil-Text)
// Optional: "feldUnten" = zweiter Wert für eine Spanne (Body Battery: tiefster bis höchster Wert),
// "skala" = feste Achse (z. B. 0–100), "stufen" = Bewertung wie in Garmin Connect.
const BODY_KENNZAHLEN = [
  { feld: "schlaf_h", bild: "mond", name: "Schlaf", einheit: "h", stellen: 1, farbe: "--body-schlaf", art: "balken", hoeherGut: true },
  { feld: "schlaf_score", bild: "anzeige", name: "Sleep Score", einheit: "", stellen: 0, farbe: "--body-schlaf", art: "balken", hoeherGut: true,
    skala: [0, 100], stufen: [[90, "Ausgezeichnet"], [80, "Gut"], [60, "Mittelmäßig"], [0, "Schlecht"]] },
  { feld: "body_battery_max", bild: "batterie", feldUnten: "body_battery_min", name: "Body Battery", einheit: "", stellen: 0,
    farbe: "--body-battery", art: "spanne", hoeherGut: true, skala: [0, 100] },
  { feld: "hrv_nacht_ms", bild: "welle", name: "HRV", einheit: "ms", stellen: 0, farbe: "--body-hrv", art: "linie", hoeherGut: true },
  { feld: "ruhepuls", bild: "herz", name: "Ruhepuls", einheit: "bpm", stellen: 0, farbe: "--body-puls", art: "linie", hoeherGut: false },
  { feld: "readiness", bild: "blitz", name: "Readiness", einheit: "", stellen: 0, farbe: "--body-readiness", art: "balken", hoeherGut: true },
  { feld: "stress_avg", bild: "stress", name: "Stress", einheit: "", stellen: 0, farbe: "--body-stress", art: "balken", hoeherGut: false },
  { feld: "schritte", bild: "schritte", name: "Schritte", einheit: "", stellen: 0, farbe: "--body-schritte", art: "balken", hoeherGut: true },
  { feld: "vo2max", bild: "trend", name: "VO2max", einheit: "", stellen: 1, farbe: "--body-vo2", art: "linie", hoeherGut: true },
  { feld: "atmung_schlaf", bild: "wind", name: "Atmung", einheit: "/min", stellen: 1, farbe: "--body-readiness", art: "linie", hoeherGut: null },
  { feld: "spo2_schlaf", bild: "tropfen", name: "SpO2", einheit: "%", stellen: 0, farbe: "--body-hrv", art: "linie", hoeherGut: null }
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
let bodyAuswahl = null;       // welche Kennzahl gerade aufgeklappt ist (null = keine)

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

// Eine Kachel: Symbol und Name, letzter Wert, Vergleich zum Schnitt, kleine Linie
function bodyKachel(kennzahl, verlauf) {
  const punkte = bodyPunkte(verlauf, kennzahl.feld, bodyTage, kennzahl.feldUnten);
  if (punkte.length === 0) return null;
  const letzter = punkte[punkte.length - 1];
  const vorher = punkte.slice(0, -1).map(function (p) { return p.wert; });
  const schnitt = vorher.length ? vorher.reduce(function (a, b) { return a + b; }, 0) / vorher.length : null;

  const kachel = document.createElement("button");
  kachel.className = "body-kachel";
  kachel.style.setProperty("--kachel-farbe", "var(" + kennzahl.farbe + ")");
  kachel.setAttribute("aria-expanded", "false");

  const name = titelMitSymbol("span", kennzahl.bild, kennzahl.name);
  name.classList.add("body-kachel-name");
  const pfeil = symbol("unten"); // zeigt: hier klappt etwas auf
  pfeil.classList.add("body-kachel-pfeil");
  name.append(pfeil);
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

  return kachel;
}

// Die große Karte, die unter einer Kachel aufklappt
function bodyDetail(kennzahl, verlauf) {
  const karte = document.createElement("div");
  karte.className = "body-karte";
  const titel = titelMitSymbol("h3", kennzahl.bild, kennzahl.name + (kennzahl.einheit ? " (" + kennzahl.einheit + ")" : ""));
  titel.style.setProperty("--kachel-farbe", "var(" + kennzahl.farbe + ")");
  karte.append(titel, grossesDiagramm(bodyPunkte(verlauf, kennzahl.feld, bodyTage, kennzahl.feldUnten), kennzahl));
  return karte;
}

// Immer zwei Kacheln bilden eine Reihe. Unter jeder Reihe liegt eine zugeklappte „Klappe“.
// Beim Antippen wischt sie auf (das Auf- und Zuwischen macht style.css).
function bodyRaster(kennzahlen, verlauf) {
  const raster = document.createElement("div");
  raster.className = "body-raster";
  const alle = []; // { kennzahl, kachel, klappe }

  // offene Klappe und aktive Kachel passend zu bodyAuswahl setzen
  function stelle() {
    for (const eintrag of alle) {
      const aktiv = eintrag.kennzahl.feld === bodyAuswahl;
      eintrag.kachel.classList.toggle("aktiv", aktiv);
      eintrag.kachel.setAttribute("aria-expanded", aktiv);
    }
    for (const klappe of raster.querySelectorAll(".body-klappe")) {
      const offen = alle.some(function (e) { return e.klappe === klappe && e.kennzahl.feld === bodyAuswahl; });
      klappe.classList.toggle("offen", offen);
      klappe.inert = !offen;
    }
  }

  for (let i = 0; i < kennzahlen.length; i += 2) {
    const paar = document.createElement("div");
    paar.className = "body-paar";
    const klappe = document.createElement("div");
    klappe.className = "body-klappe";
    const innen = document.createElement("div");
    klappe.append(innen);

    for (const kennzahl of kennzahlen.slice(i, i + 2)) {
      const kachel = bodyKachel(kennzahl, verlauf);
      paar.append(kachel);
      alle.push({ kennzahl: kennzahl, kachel: kachel, klappe: klappe });

      // schon ausgewählt (z. B. nach Wechsel des Zeitraums): gleich offen zeigen
      if (kennzahl.feld === bodyAuswahl) innen.append(bodyDetail(kennzahl, verlauf));

      kachel.addEventListener("click", function () {
        if (bodyAuswahl === kennzahl.feld) { // nochmal getippt: zuklappen
          bodyAuswahl = null;
          stelle();
          return;
        }
        const warOffen = klappe.classList.contains("offen");
        bodyAuswahl = kennzahl.feld;
        innen.replaceChildren(bodyDetail(kennzahl, verlauf));
        // Nachbarkachel derselben Reihe: Klappe bleibt offen, nur der Inhalt blendet um
        if (warOffen) innen.firstChild.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: "ease-out" });
        stelle();
        // falls unten etwas verdeckt ist: sanft nachrücken, sobald sie offen ist
        setTimeout(function () {
          if (bodyAuswahl === kennzahl.feld) klappe.scrollIntoView({ behavior: scrollArt(), block: "nearest" });
        }, 450);
      });
    }
    raster.append(paar, klappe);
  }
  stelle();
  return raster;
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
  const titel = titelMitSymbol("h3", "mond", "Schlafphasen letzte Nacht" +
    (typeof tag.schlaf_score === "number" ? " · Sleep Score " + tag.schlaf_score : ""));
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
function bodyListe(bild, titelText, zeilen) {
  zeilen = zeilen.filter(function (z) { return z[1]; });
  if (zeilen.length === 0) return null;
  const karte = document.createElement("div");
  karte.className = "body-karte";
  karte.append(titelMitSymbol("h3", bild, titelText));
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
    leer.textContent = "Noch keine Körperdaten. Sie kommen automatisch, sobald unter Einstellungen → „Daten“ dein Schlüssel gespeichert ist.";
    inhalt.append(leer);
    return;
  }

  // 1. Heute: Ampel, Fazit, Hinweise
  if (k) {
    const karte = baue("div", "body-heute");
    karte.append(tagesform(k), hinweisListe(k.hinweise || []));
    inhalt.append(karte);
  }

  // 2. Zeitraum wählen
  const segment = document.createElement("div");
  segment.className = "segment body-zeitraum";
  for (const tage of BODY_ZEITRAEUME) {
    const knopf = document.createElement("button");
    knopf.textContent = tage + " Tage";
    knopf.classList.toggle("aktiv", tage === bodyTage);
    knopf.addEventListener("click", function () {
      bodyTage = tage;
      zeigeBody();
      inhalt.animate([{ opacity: 0.4 }, { opacity: 1 }], { duration: 300, easing: "ease-out" });
    });
    segment.append(knopf);
  }
  inhalt.append(segment);

  // 3. Kacheln mit den Klappen für die großen Diagramme
  const sichtbare = BODY_KENNZAHLEN.filter(function (kennzahl) {
    return bodyPunkte(verlauf, kennzahl.feld, bodyTage).length > 0;
  });
  inhalt.append(bodyRaster(sichtbare, verlauf));

  // 5. Schlafphasen der letzten Nacht
  const letzteNacht = verlauf.length ? verlauf[verlauf.length - 1] : null;
  const phasen = schlafPhasen(letzteNacht);
  if (phasen) inhalt.append(phasen);

  // 6. Fitness und Belastung (ändern sich langsam)
  if (k) {
    const f = k.fitness || {};
    const fitness = bodyListe("trend", "Fitness", [
      ["VO2max", zahlText(f.vo2max, 1) && zahlText(f.vo2max, 1) +
        (f.vo2max_trend ? " (" + (f.vo2max_trend > 0 ? "+" : "") + zahlText(f.vo2max_trend, 1) + " in 4 Wo.)" : "")],
      ["Fitnessalter", zahlText(f.fitnessalter)],
      ["Trainingsstatus", f.trainingsstatus_text],
      ["Belastung akut / gewohnt", zahlText(f.belastung_akut) && f.belastung_akut + " / " + (f.belastung_chronisch ?? "–")],
      ["Verhältnis (gut 0,8–1,3)", zahlText(f.belastung_verhaeltnis, 1)]
    ]);
    if (fitness) inhalt.append(fitness);

    const b = k.bewegung || {};
    const bewegung = bodyListe("schritte", "Bewegung", [
      ["Intensitätsminuten diese Woche", zahlText(b.intensitaet_woche) && b.intensitaet_woche + " von " + (b.ziel || 150)],
      ["Schritte gestern", zahlText(b.schritte_gestern) && bodyZahl(b.schritte_gestern, 0)]
    ]);
    if (bewegung) inhalt.append(bewegung);
  }

  // 7. Sport-Einheiten dieser Woche
  const montag = montagVon(heute());
  const einheiten = ((auto && auto.strava) || []).filter(function (e) { return e.datum >= montag; });
  if (einheiten.length > 0) {
    const sport = bodyListe("laufen", "Sport diese Woche", einheiten.map(function (e) {
      return [kurzesDatum(e.datum) + " · " + e.typ, e.minuten + " min" + (e.km ? " · " + deutscheZahl(e.km) + " km" : "")];
    }));
    inhalt.append(sport);
  }

  const hinweis = document.createElement("p");
  hinweis.className = "hinweis body-fuss";
  hinweis.textContent = "Antippen einer Kachel klappt ihren Verlauf auf. Gestrichelt: dein Durchschnitt im Zeitraum. " +
    "Hinweise aus deinen eigenen Werten, keine medizinische Beratung.";
  inhalt.append(hinweis);
}

// Knopf im Body-Reiter: sofort neu holen, ohne Wartezeit
document.getElementById("body-aktualisieren").addEventListener("click", async function () {
  const stand = document.getElementById("body-stand");
  stand.textContent = "Lade …";
  this.classList.add("dreht"); // der Pfeil dreht sich, solange geladen wird
  const knopf = this;
  try {
    await holeAutoDaten(true);
    speichern("auto-fehler", "");
    zeigeHabits();
    zeigeHeute();
  } catch (fehler) {
    speichern("auto-fehler", fehler.message);
  }
  knopf.classList.remove("dreht");
  zeigeBody();
  beendeKoerperLaden();
  const fehler = laden("auto-fehler", "");
  if (fehler) stand.textContent = fehler;
});
