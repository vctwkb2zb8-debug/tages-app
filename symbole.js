// ===== Symbole: kleine selbst gezeichnete Piktogramme =====
// Jedes ist nur eine Zeichenanweisung (M = Stift absetzen, L/l = Linie, a = Bogen, z = schließen)
// auf einem 24×24-Raster. Die Farbe kommt immer von der Schrift drumherum (currentColor).
// Benutzt werden sie so: symbol("mond")

const SYMBOLE = {
  // Body-Kennzahlen
  mond: "M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z",
  anzeige: "M4 17a8 8 0 1 1 16 0M12 17l4-5",
  batterie: "M3 8h15v8H3zM21 11v2M7 11v2M10.5 11v2",
  welle: "M3 12h4l2.5-6 4 12 2.5-6h5",
  herz: "M12 20s-7.5-4.6-7.5-10.2A4 4 0 0 1 12 7.6a4 4 0 0 1 7.5 2.2C19.500 15.400 12 20 12 20z",
  blitz: "M13 3L5.5 13.500H11l-1 7.500 8-10.500h-5.500z",
  stress: "M3 9c3-3 6 3 9 0s6-3 9 0M3 15c3-3 6 3 9 0s6-3 9 0",
  schritte: "M7.5 3.5c1.8 0 2.8 2 2.8 4.8S9.300 12.500 8 12.500 5.200 11 5.200 8.300s.500-4.800 2.300-4.800zM6 15.500h3.500v1a1.750 1.750 0 0 1-3.500 0zM16.500 7.500c1.800 0 2.300 2.100 2.300 4.800s-1.500 4.200-2.800 4.200-2.300-1.400-2.300-4.200 1-4.800 2.800-4.800zM14.500 19.500H18v.500a1.750 1.750 0 0 1-3.500 0z",
  trend: "M4 4v16h16M7.500 15l4-4.500 3 3 5-6",
  wind: "M3 9h11a3 3 0 1 0-3-3M3 13.500h15a3 3 0 1 1-3 3M3 18h6",
  tropfen: "M12 3s6.500 6.800 6.500 11.500a6.500 6.500 0 0 1-13 0C5.500 9.800 12 3 12 3z",

  // Kästen auf „Heute“
  habits: "M12 3a9 9 0 1 1 0 18a9 9 0 1 1 0-18zM8 12.500l3 3 5-6",
  buch: "M4 5.500C4 4.700 4.700 4 5.500 4H11v16H5.500c-.8 0-1.500-.7-1.500-1.500zM20 5.500c0-.8-.7-1.500-1.500-1.500H13v16h5.500c.8 0 1.500-.7 1.500-1.500z",
  sonne: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M4.900 4.900l1.400 1.400M17.700 17.700l1.400 1.400M4.900 19.100l1.400-1.400M17.700 6.300l1.400-1.400",
  hantel: "M7 7v10M17 7v10M4 9.500v5M20 9.500v5M7 12h10",
  laufen: "M15 3.500a1.500 1.500 0 1 0 .01 0M13 8l-4.500 2.500M13 8l-2.500 6 4 3v4M10.500 14l-3 5H4M13 8l2.500 3.500H19",
  liste: "M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01",
  brief: "M5 5.500h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2zM3.500 7.500l8.500 6 8.500-6",

  kalender: "M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM3 10h18M8 3v4M16 3v4",
  geschenk: "M5 11h14v9H5zM4 7.500h16V11H4zM12 7.500V20M12 7.500C10.500 3 6 4.500 9 7.500M12 7.500c1.500-4.500 6-3 3 0",
  extern: "M7 17L17 7M9 7h8v8",

  // Runde Habits auf „Heute“ (heute.js, HABIT_BILDER)
  wasser: "M12 3.5c3.5 4 5.5 7 5.5 10a5.5 5.5 0 0 1-11 0c0-3 2-6 5.5-10z",
  lesen: "M12 7v13M12 7c-2-1.6-5-2-8-1.6V18c3-.4 6 0 8 2 2-2 5-2.4 8-2V5.4c-3-.4-6 0-8 1.6z",
  schuh: "M4 17h16M4 17l1-7 4 2 3-4 3 5 5 2v2",
  dehnen: "M12 4.5v.01M12 8v7M5 10l7-2 7 2M12 15l-4 5M12 15l4 5",
  besteck: "M7 3v18M4.5 3v4.5a2.5 2.5 0 0 0 5 0V3M17 21V3c-2 1.5-3 4-3 8h3",
  handy: "M8 3h8a1.5 1.5 0 0 1 1.5 1.5v15A1.5 1.5 0 0 1 16 21H8a1.5 1.5 0 0 1-1.5-1.5v-15A1.5 1.5 0 0 1 8 3zM11 18h2",
  pille: "M4.9 12.6l7.7-7.7a4.6 4.6 0 0 1 6.5 6.5l-7.7 7.7a4.6 4.6 0 0 1-6.5-6.5zM8.75 8.75l6.5 6.5",
  personen: "M9 4.5a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4zM3 19.5c0-3.3 2.7-5.500 6-5.500s6 2.200 6 5.500M15.500 4.900a3.200 3.200 0 0 1 0 5.700M17.500 14.400c2.200.7 3.500 2.600 3.500 5.100",
  blase: "M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-7l-5 4v-4H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z",
  rad: "M6.500 13a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7zM17.500 13a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7zM6.500 16.500l3.500-7h5l2.500 7M10 9.500l3 7M8.500 7h2.500M15 9.500L14 6h2",

  // Zeichen
  haken: "M5 12.500l4.500 4.500L19 7.500",
  warnung: "M12 4l9 16H3zM12 10v4.500M12 17.200v.1",
  halt: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 12h8",
  uhr: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7.500V12l3 2",
  unten: "M6 9l6 6 6-6",

  // Knöpfe beim Bearbeiten
  kreuz: "M6 6l12 12M18 6L6 18",
  stift: "M4 20h4L19 9l-4-4L4 16z",
  hoch: "M6 15l6-6 6 6",
  runter: "M6 9l6 6 6-6",

  // Menü der Einstellungen
  reiter: "M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM3 15h18M9 15v5M15 15v5",
  daten: "M12 3c4.4 0 8 1.3 8 3s-3.6 3-8 3-8-1.3-8-3 3.6-3 8-3zM4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3",
  zurueck: "M15 5l-7 7 7 7",
  weiter: "M9 5l7 7-7 7"
};

// Baut das fertige kleine SVG-Bild zu einem Namen (Aussehen: Klasse „symbol“ in style.css)
function symbol(name) {
  const bild = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  bild.setAttribute("viewBox", "0 0 24 24");
  bild.setAttribute("class", "symbol");
  bild.setAttribute("aria-hidden", "true");
  const pfad = document.createElementNS("http://www.w3.org/2000/svg", "path");
  pfad.setAttribute("d", SYMBOLE[name] || SYMBOLE.uhr);
  bild.append(pfad);
  return bild;
}

// Überschrift mit Symbol davor, z. B. titelMitSymbol("h3", "mond", "Schlafphasen")
function titelMitSymbol(art, name, text) {
  const titel = document.createElement(art);
  titel.className = "mit-symbol";
  const wort = document.createElement("span");
  wort.textContent = text;
  titel.append(symbol(name), wort);
  return titel;
}
