// ===== „Auf einen Blick“: die Infos auf „Heute“ =====
// Über dem Wochenbild: der Blick auf morgen, Termine, Wichtiges, Geburtstage, Mails und Sport. Darunter: Body.
// Alle Blöcke sehen gleich aus: kleine Kopfzeile (links der Name, rechts der Stand), darunter offen die Zeilen.
// Die Daten kommen aus der Morgen-/Abend-Mail und von der Garmin-Uhr (Speicher „mail-daten“). Hier wird
// nur angezeigt, nichts gespeichert. Das Wetter von heute steht oben unter dem Datum (zeigeWetter).
//
// Lädt VOR app.js: nur Funktionen, die erst später aufgerufen werden.

// Adressen, mit denen das iPhone eine andere App öffnet (nur ein Sprung, ohne Daten)
const KALENDER_APP = "googlecalendar://";
const GMAIL_APP = "googlegmail://";

// Ein Block. ziel (darf fehlen): { adresse } öffnet eine andere App, { bereich } einen Reiter.
// Innen stehen nur <span>, weil der ganze Block dann ein Link oder Knopf ist.
function infoBlock(titel, stand, ziel, inhalt) {
  const art = ziel && ziel.adresse ? "a" : ziel && ziel.bereich ? "button" : "div";
  const block = baue(art, "info-block");
  if (art === "a") block.href = ziel.adresse;
  if (art === "button") block.addEventListener("click", function () { zeigeBereich(ziel.bereich); });

  const kopf = baue("span", "info-kopf");
  const rechts = baue("span", "info-stand", stand || "");
  if (art === "a") rechts.append(symbol("extern"));
  kopf.append(baue("span", "", titel), rechts);
  block.append(kopf);
  block.append.apply(block, inhalt);
  return block;
}

// Eine Zeile: links (darf fehlen) Uhrzeit oder Tag, daneben der Text, darunter klein ein Zusatz
function infoZeile(links, text, unter, klasse) {
  const zeile = baue("span", "info-zeile" + (klasse ? " " + klasse : ""));
  if (links) zeile.append(baue("span", "info-links", links));
  const mitte = baue("span", "info-text", text);
  if (unter) mitte.append(baue("span", "info-unter", unter));
  zeile.append(mitte);
  return zeile;
}

// "Heute", "Morgen" oder "So., 03.01."
function nahesDatum(datum) {
  if (datum === heute()) return "Heute";
  if (datum === verschiebeTag(heute(), 1)) return "Morgen";
  return kurzesDatum(datum);
}

// Termine als Zeilen. jetzt = Uhrzeit "HH:MM": was vorbei ist, wird blass, der nächste fett (ohne jetzt: alle gleich)
function terminZeilen(termine, jetzt) {
  const sortiert = (termine || []).slice()
    .sort(function (a, b) { return (a.start || "").localeCompare(b.start || ""); });   // Ganztägiges zuerst
  let naechsterFehlt = Boolean(jetzt);
  return sortiert.map(function (t) {
    const unter = [];
    if (t.ende) unter.push("bis " + t.ende);
    if (t.ueberschneidung) unter.push("Überschneidung");
    else if (t.knapp) unter.push("danach unter 15 min Luft");
    let klasse = "";
    if (jetzt && t.start) {
      if ((t.ende || t.start) < jetzt) klasse = "vorbei";
      else if (naechsterFehlt) { klasse = "naechster"; naechsterFehlt = false; }
    }
    return infoZeile(t.start || "Ganztägig", t.titel, unter.join(", "), klasse);
  });
}

function terminBlock(code) {
  if (!code) {
    return infoBlock("Termine", "", { adresse: KALENDER_APP },
      [infoZeile("", "Kalender öffnen", "Heute noch nichts aus der Mail")]);
  }
  const jetzt = new Date().toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
  const zeilen = terminZeilen(code.termine, jetzt);
  return infoBlock("Termine", "Stand " + (code.art === "abend" ? "gestern Abend" : code.erstellt.slice(11, 16)),
    { adresse: KALENDER_APP }, zeilen.length ? zeilen : [infoZeile("", "Keine Termine heute")]);
}

function geburtstagZeilen(liste) {
  return (liste || []).slice()
    .sort(function (a, b) { return a.datum < b.datum ? -1 : 1; })
    .map(function (g) { return infoZeile(nahesDatum(g.datum), g.name); });
}

// Wem du antworten solltest (Tipp öffnet Gmail)
function mailBlock() {
  const code = neuesterMailCode();
  const mails = (code && code.antwortMails) || [];
  const zeilen = mails.map(function (m) { return infoZeile("", m.von, m.betreff); });
  if (zeilen.length === 0) zeilen.push(infoZeile("", code ? "Keine Mail offen" : "Gmail öffnen"));
  return infoBlock("Mails", mails.length ? mails.length + " offen" : "", { adresse: GMAIL_APP }, zeilen);
}

// Gelaufene Kilometer seit Montag laut Strava (aus dem neuesten Mail-Code)
function laufKilometer(montag) {
  const code = neuesterAppCode();
  const km = ((code && code.strava) || [])
    .filter(function (e) { return e.typ === "laufen" && e.datum >= montag; })
    .reduce(function (summe, e) { return summe + (e.km || 0); }, 0);
  return Math.round(km * 10) / 10;
}

// An welchen Tagen war diese Woche Gym? z. B. "Mo, Mi"
function gymTage(montag, bis) {
  return WOCHENTAG_KURZ.filter(function (name, i) {
    const tag = verschiebeTag(montag, i);
    return tag <= bis && gymErledigt(tag);
  }).join(", ");
}

// Alles mit Wochenziel untereinander: Laufen, Gym, Mobility …
function sportBlock() {
  const bis = heuteTag();
  const montag = montagVon(bis);
  // „Sport diese Woche“ und „Training“ haben in den Einstellungen eigene Schalter
  const stand = sportStand(montag, bis).filter(function (z) {
    return z.id === "krafttraining" ? kastenAn("training") || kastenAn("sport") : kastenAn("sport");
  });
  for (const z of stand) if (z.id === "krafttraining") z.ist = zaehleWoche("gym");   // zählt auch eingetragene Sätze
  const km = kastenAn("sport") ? laufKilometer(montag) : 0;
  // Gelaufen, aber kein Laufziel gesetzt: trotzdem zeigen
  if (km > 0 && !stand.some(function (z) { return z.id === "laufen"; })) stand.unshift({ id: "laufen", name: "Laufen", soll: 0 });
  if (stand.length === 0) return null;
  const tageUebrig = 7 - wochentag(bis);   // heute mitgezählt, bis Sonntag

  const zeilen = stand.map(function (z) {
    const unter = [];
    if (z.id === "laufen" && km > 0) unter.push(deutscheZahl(km) + " km");
    if (z.id === "krafttraining" && z.ist > 0) unter.push(gymTage(montag, bis));
    const offen = z.soll - z.ist;
    if (offen > 0 && offen >= tageUebrig) {
      unter.push("wird knapp, noch " + tageUebrig + (tageUebrig === 1 ? " Tag" : " Tage"));
    }
    const zeile = infoZeile("", z.name, unter.join(", "));
    if (z.soll > 0) {
      const punkte = baue("span", "info-punkte");   // ein Punkt je geplantem Mal, gefüllt = geschafft
      punkte.setAttribute("aria-hidden", "true");
      for (let i = 0; i < z.soll; i++) punkte.append(baue("span", i < z.ist ? "an" : ""));
      zeile.append(punkte, baue("span", "info-wert", z.ist + " von " + z.soll));
    }
    return zeile;
  });
  return infoBlock("Sport diese Woche", "", { bereich: kastenAn("sport") ? "habits" : "gym" }, zeilen);
}

// Body: wie erholt, was heißt das für heute, und die wichtigsten Werte mit dem eigenen 7-Tage-Schnitt.
// Die ausführlichen Hinweise stehen im Reiter „Body“ (ein Tipp öffnet ihn).
function bodyBlock() {
  const neueste = neuesteKoerperdaten();
  if (!neueste) return null;
  const k = neueste.koerper;

  const werte = baue("span", "info-werte");
  for (const [name, feld, wert, stellen, einheit] of [
    ["Schlaf", k.schlaf, "h", 1, " h"],
    ["HRV", k.hrv, "nacht", 0, ""],
    ["Ruhepuls", k.ruhepuls, "wert", 0, ""],
    ["Battery", k.body_battery, "max", 0, ""]
  ]) {
    const zahl = zahlText(feld && feld[wert], stellen);
    if (!zahl) continue;
    const spalte = baue("span");
    spalte.append(baue("strong", "", zahl + einheit), baue("span", "", name));
    const schnitt = zahlText(feld.schnitt7, stellen);
    if (schnitt) spalte.append(baue("span", "info-schnitt", "Ø " + schnitt));
    werte.append(spalte);
  }
  return infoBlock("Body", k.datum === heute() ? "Stand " + neueste.erstellt.slice(11, 16) : "von gestern",
    { bereich: "body" }, werte.childElementCount ? [tagesform(k), werte] : [tagesform(k)]);
}

// Abends: was morgen ansteht (Abend-Mail, die sich auf morgen bezieht)
function morgenBlock() {
  const code = laden("mail-daten", {}).abend;
  if (!code || code.fuer !== verschiebeTag(heute(), 1)) return null;
  const zeilen = [];
  if (code.wetter) zeilen.push(infoZeile("Wetter", wetterText(code.wetter)));
  zeilen.push.apply(zeilen, terminZeilen(code.termine));
  if ((code.termine || []).length === 0) zeilen.push(infoZeile("", "Keine Termine morgen"));
  for (const g of code.geburtstage || []) {
    zeilen.push(infoZeile("", "Geburtstag: " + g.name, "Nachricht oder Geschenk bereit?"));
  }
  for (const v of code.vorbereiten || []) zeilen.push(infoZeile("", v, "Heute Abend vorbereiten"));
  return infoBlock("Morgen", "Stand " + code.erstellt.slice(11, 16), null, zeilen);
}

// Wetter von heute: kleine Zeile unter dem Datum im Himmel
function zeigeWetter() {
  const code = kastenAn("mail") ? codeFuerHeute() : null;
  document.getElementById("heute-wetter").textContent = code ? wetterText(code.wetter) : "";
}

function zeigeInfos() {
  const bloecke = [];
  if (kastenAn("mail")) {
    const code = codeFuerHeute();
    const morgen = morgenBlock();
    if (morgen) bloecke.push(morgen);   // gibt es nur abends, dann ist es das Wichtigste
    bloecke.push(terminBlock(code));
    if (code && (code.wichtig || []).length) {
      bloecke.push(infoBlock("Wichtig", "", null, code.wichtig.map(function (w) { return infoZeile("", w); })));
    }
    if (code && (code.geburtstage || []).length) {
      bloecke.push(infoBlock("Geburtstage", "", null, geburtstagZeilen(code.geburtstage)));
    }
    bloecke.push(mailBlock());
  }
  bloecke.push(sportBlock());

  const da = bloecke.filter(Boolean);
  const blick = document.getElementById("heute-blick");
  blick.replaceChildren();
  if (da.length > 0) blick.append(baue("h2", "", "Auf einen Blick"), ...da);

  const body = kastenAn("koerper") ? bodyBlock() : null;
  document.getElementById("heute-kaesten").replaceChildren(...(body ? [body] : []));
}
