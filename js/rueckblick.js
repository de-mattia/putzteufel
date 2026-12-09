// Jahresrückblick („Dein Putzjahr“): Auswertung des Verlaufs (log) für eine Person und ein Jahr.
// Reine Berechnung ohne Firestore und ohne Oberfläche – die Story baut js/ansichten/rueckblick.js.
// Gezählt wird wie in der Statistik: Helfer bekommen die Aufgabe voll gutgeschrieben.

import { aufwandGewicht } from './store.js';

const TAG_MS = 24 * 60 * 60 * 1000;

// Der Rückblick ist vom 1. Dezember bis Ende Januar erreichbar (im Januar für das Vorjahr).
export function rueckblickJahr(jetzt = new Date()) {
  if (jetzt.getMonth() === 11) return jetzt.getFullYear();
  if (jetzt.getMonth() === 0) return jetzt.getFullYear() - 1;
  return null;
}

export const WOCHENTAGE = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];

// Tageszeit, zu der jemand am meisten erledigt (Stunde in Ortszeit).
export const TAGESZEITEN = [
  { name: 'Früher Vogel', emoji: '🐦', text: 'Du legst am liebsten morgens los.', bis: 11 },
  { name: 'Tagaktiv', emoji: '☀️', text: 'Du putzt am liebsten tagsüber.', bis: 17 },
  { name: 'Feierabend-Teufel', emoji: '🌆', text: 'Du putzt am liebsten am Abend.', bis: 22 },
  { name: 'Nachteule', emoji: '🦉', text: 'Du putzt am liebsten spät in der Nacht.', bis: 29 },
];

const tageszeitVon = (d) => {
  const stunde = d.getHours() < 5 ? d.getHours() + 24 : d.getHours();
  return TAGESZEITEN.findIndex((t) => stunde < t.bis);
};

const zeitVon = (e) => (e.zeitpunkt && typeof e.zeitpunkt.toDate === 'function' ? e.zeitpunkt.toDate() : null);
const beteiligt = (e) => [e.erledigtVon, ...(Array.isArray(e.helfer) ? e.helfer : [])].filter(Boolean);
const tagSchluessel = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

// Häufigster Wert einer Zählung: { schluessel, anzahl } oder null.
function spitze(zaehlung) {
  let beste = null;
  for (const [schluessel, anzahl] of zaehlung) {
    if (!beste || anzahl > beste.anzahl) beste = { schluessel, anzahl };
  }
  return beste;
}

function zaehle(liste, schluesselVon) {
  const zaehlung = new Map();
  for (const x of liste) {
    const s = schluesselVon(x);
    zaehlung.set(s, (zaehlung.get(s) || 0) + 1);
  }
  return zaehlung;
}

// Aufgaben nach Häufigkeit; Titel aus dem jüngsten Eintrag (falls umbenannt).
function topAufgaben(eintraege, wieViele) {
  const nachAufgabe = new Map();
  for (const e of [...eintraege].sort((a, b) => a.zeit - b.zeit)) {
    const schluessel = e.aufgabe || e.titel;
    const bisher = nachAufgabe.get(schluessel) || { titel: e.titel, anzahl: 0 };
    nachAufgabe.set(schluessel, { titel: e.titel || bisher.titel, anzahl: bisher.anzahl + 1 });
  }
  return [...nachAufgabe.values()]
    .sort((a, b) => b.anzahl - a.anzahl || a.titel.localeCompare(b.titel, 'de'))
    .slice(0, wieViele);
}

// Längste Folge von Tagen, an denen jeweils mindestens eine Aufgabe erledigt wurde.
function laengsteSerie(tage) {
  const sortiert = [...new Set(tage)].sort((a, b) => a - b);
  let beste = 0;
  let aktuell = 0;
  sortiert.forEach((tag, i) => {
    // Abstand in Tagen gerundet, damit die Zeitumstellung nicht stört
    aktuell = i > 0 && Math.round((tag - sortiert[i - 1]) / TAG_MS) === 1 ? aktuell + 1 : 1;
    beste = Math.max(beste, aktuell);
  });
  return beste;
}

// Fazit des Waschbären (Stufe 0–4 wie beim Stimmungsbarometer) nach Aufgaben pro Woche.
const fazitStufe = (proWoche) => [0.5, 1.5, 2.5, 4].filter((grenze) => proWoche >= grenze).length;

export function auswertenJahr(eintraege, mitglieder, ichId, jahr, jetzt = new Date()) {
  const anfang = new Date(jahr, 0, 1);
  const ende = new Date(jahr + 1, 0, 1);
  const imJahr = eintraege
    .map((e) => ({ ...e, zeit: zeitVon(e) }))
    .filter((e) => e.zeit && e.zeit >= anfang && e.zeit < ende);
  const meine = imJahr.filter((e) => beteiligt(e).includes(ichId));

  // Seit wann zählt der Putzteufel mit? (Erster Eintrag des Haushalts im Jahr.)
  const seit = imJahr.reduce((frueh, e) => (!frueh || e.zeit < frueh ? e.zeit : frueh), null);
  const bis = jetzt < ende ? jetzt : ende;
  const wochen = seit ? Math.max(1, (bis - seit) / (7 * TAG_MS)) : 1;

  const wochentag = spitze(zaehle(meine, (e) => e.zeit.getDay()));
  const tageszeit = spitze(zaehle(meine, (e) => tageszeitVon(e.zeit)));
  const woche = spitze(zaehle(meine.filter((e) => e.kw), (e) => e.kw));
  const partner = spitze(zaehle(meine.flatMap((e) => beteiligt(e).filter((id) => id !== ichId)), (id) => id));
  const mitgliedMit = (id) => mitglieder.find((m) => m.id === id) || null;

  const familieTop = topAufgaben(imJahr, 1)[0] || null;
  return {
    jahr,
    seit,
    anzahl: meine.length,
    gross: meine.filter((e) => e.aufwand === 'gross').length,
    alsHelfer: meine.filter((e) => e.erledigtVon !== ichId).length,
    punkte: meine.reduce((summe, e) => summe + aufwandGewicht(e), 0),
    top: topAufgaben(meine, 3),
    wochentag: wochentag && { name: WOCHENTAGE[wochentag.schluessel], anzahl: wochentag.anzahl },
    tageszeit: tageszeit && { ...TAGESZEITEN[tageszeit.schluessel], anzahl: tageszeit.anzahl },
    serie: laengsteSerie(meine.map((e) => tagSchluessel(e.zeit))),
    aktivsteWoche: woche && { kw: Number(String(woche.schluessel).split('-W')[1]), anzahl: woche.anzahl },
    partner: partner && mitgliedMit(partner.schluessel) && { mitglied: mitgliedMit(partner.schluessel), anzahl: partner.anzahl },
    familie: {
      anzahl: imJahr.length,
      anteil: imJahr.length ? Math.round((meine.length / imJahr.length) * 100) : 0,
      top: familieTop,
    },
    proWoche: meine.length / wochen,
    fazit: fazitStufe(meine.length / wochen),
  };
}
