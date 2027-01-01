// ===== „Auf einen Blick“: die Infos unten auf „Heute“ =====
// Termine, Wichtiges, Geburtstage, Mails, Sport, Body und der Blick auf morgen. Alle Blöcke sehen aus
// wie „Gym diese Woche“: kleine Kopfzeile (links der Name, rechts der Stand), darunter offen die Zeilen.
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

// Gelaufene Kilometer dieser Woche laut Strava (aus dem neuesten Mail-Code)
function laufKilometer() {
  const code = neuesterAppCode();
  const km = ((code && code.strava) || [])
    .filter(function (e) { return e.typ === "laufen" && e.datum >= montagVon(heute()); })
    .reduce(function (summe, e) { return summe + (e.km || 0); }, 0);
  return Math.round(km * 10) / 10;
}

// Laufen, Mobility und was sonst ein Wochenziel hat. Gym steht schon oben (ohneGym = true).
function sportBlock(ohneGym) {
  const stand = sportStand(montagVon(heute()), heute()).filter(function (z) {
    return !(ohneGym && z.id === "krafttraining");
  });
  const km = laufKilometer();
  // Gelaufen, aber kein Laufziel gesetzt: trotzdem zeigen
  if (km > 0 && !stand.some(function (z) { return z.id === "laufen"; })) stand.unshift({ id: "laufen", name: "Laufen", soll: 0 });
  if (stand.length === 0) return null;
  const tageUebrig = 7 - wochentag(heute());   // heute mitgezählt, bis Sonntag

  const zeilen = stand.map(function (z) {
    const unter = [];
    if (z.id === "laufen" && km > 0) unter.push(deutscheZahl(km) + " km");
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
  return infoBlock("Sport diese Woche", "", { bereich: "habits" }, zeilen);
}

// Body: Einschätzung mit Ampel und die wichtigsten Werte. Ein Tipp öffnet den Reiter „Body“.
function bodyBlock() {
  const neueste = neuesteKoerperdaten();
  if (!neueste) return null;
  const k = neueste.koerper;

  const fazit = infoZeile("", k.fazit || "", (k.hinweise || []).slice(0, 2).join(" "));
  const ampel = baue("span", "info-ampel ampel-" + (k.ampel || "keine"));
  ampel.append(symbol(ampelSymbol(k)));
  fazit.prepend(ampel);

  const werte = baue("span", "info-werte");
  for (const [name, wert] of [
    ["Schlaf", zahlText(k.schlaf && k.schlaf.h, 1) && zahlText(k.schlaf.h, 1) + " h"],
    ["HRV", zahlText(k.hrv && k.hrv.nacht)],
    ["Ruhepuls", zahlText(k.ruhepuls && k.ruhepuls.wert)],
    ["Battery", zahlText(k.body_battery && k.body_battery.max)]
  ]) {
    if (!wert) continue;
    const feld = baue("span");
    feld.append(baue("strong", "", wert), baue("span", "", name));
    werte.append(feld);
  }
  return infoBlock("Body", k.datum === heute() ? "Stand " + neueste.erstellt.slice(11, 16) : "von gestern",
    { bereich: "body" }, werte.childElementCount ? [fazit, werte] : [fazit]);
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
  if (kastenAn("sport")) bloecke.push(sportBlock(kastenAn("training")));
  if (kastenAn("koerper")) bloecke.push(bodyBlock());

  const da = bloecke.filter(Boolean);
  const bereich = document.getElementById("heute-kaesten");
  bereich.replaceChildren();
  if (da.length > 0) bereich.append(baue("h2", "", "Auf einen Blick"), ...da);
}
