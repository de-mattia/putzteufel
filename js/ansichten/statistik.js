// #/statistik – wer hat wie viel erledigt? Ausgewertet wird der Verlauf (log).
// Oben der Report der letzten Putzwoche: wer nichts gemacht hat, wer wie viel, und welche
// Aufgaben liegen geblieben sind. Darunter diese Woche und insgesamt. Die Balkenlänge richtet
// sich nach dem Aufwand (große Aufgabe zählt doppelt). Helfer bekommen die Aufgabe voll
// gutgeschrieben, genau wie die Hauptperson.

import {
  holeZustand, abonniere, aktuelleWoche, beobachteVerlauf, aufwandGewicht, istRoboter, istGross,
} from '../store.js';
import { el, fuelle, avatar, grossMarke } from '../ui.js';

export function statistik(ziel) {
  const wurzel = el('div', { class: 'seite statistik' });
  ziel.append(wurzel);
  let eintraege = null; // null = Verlauf wird noch geladen

  const zeichne = () => {
    const { mitglieder, aufgaben, haushalt } = holeZustand();
    const diese = aktuelleWoche();
    fuelle(wurzel,
      el('header', { class: 'kopfleiste' }, el('div', { class: 'kopfleiste-text' }, el('h1', {}, 'Statistik'))),
      eintraege === null
        ? el('p', { class: 'leer' }, 'Lädt …')
        : [
          ...report(diese, mitglieder, aufgaben, haushalt, eintraege),
          abschnitt('Diese Woche', rangliste(auswerten(mitglieder, eintraege.filter((e) => e.kw === diese.schluessel)))),
          abschnitt('Insgesamt', rangliste(auswerten(mitglieder, eintraege))),
        ],
    );
  };

  const verlaufAbmelden = beobachteVerlauf((liste) => {
    eintraege = liste;
    zeichne();
  });
  zeichne();
  const abmelden = abonniere(zeichne);
  return () => {
    abmelden();
    verlaufAbmelden();
  };
}

// Lag ein Zeitpunkt (Firestore-Timestamp) vor der Grenze? Noch nicht gespeichert = nein.
const vorher = (zeit, grenze) => Boolean(zeit) && typeof zeit.toDate === 'function' && zeit.toDate() < grenze;

// Report der letzten Putzwoche (vom vorletzten bis zum letzten Wochenwechsel) – Liste von Abschnitten.
function report(diese, mitglieder, aufgaben, haushalt, eintraege) {
  const letzte = aktuelleWoche(new Date(diese.start.getTime() - 1));
  const titel = `Letzte Woche · KW ${letzte.kw}`;
  // Ein Haushalt, den es letzte Woche noch nicht gab, bekommt noch keinen Report.
  if (!haushalt || !vorher(haushalt.erstelltAm, diese.start)) {
    return [abschnitt(titel, el('p', { class: 'leer' }, 'Der erste Report kommt nach dem ersten Wochenwechsel.'))];
  }

  const vorige = eintraege.filter((e) => e.kw === letzte.schluessel);
  const zeilen = auswerten(mitglieder, vorige);
  // Roboter zählen in der Rangliste mit, aber nicht zu „Nichts gemacht“.
  const nichts = zeilen.filter((z) => z.anzahl === 0 && !istRoboter(z.m)).map((z) => z.m);
  // Liegen geblieben: Aufgaben, die es vor dem Wechsel schon gab und die in der Woche niemand erledigt hat
  // (feste Aufgaben nicht – die sind immer da).
  const erledigt = new Set(vorige.map((e) => e.aufgabe));
  const liegen = aufgaben
    .filter((a) => a.typ !== 'fest' && vorher(a.erstelltAm, diese.start) && !erledigt.has(a.id))
    .sort((a, b) => a.titel.localeCompare(b.titel, 'de'));

  return [
    abschnitt(titel,
      el('div', { class: nichts.length ? 'gruppe report-nichts' : 'gruppe' }, el(
        'div',
        { class: 'zeile' },
        nichts.length
          ? [
            el('span', { class: 'zeile-titel' }, 'Nichts gemacht', el('small', {}, nichts.map((m) => m.name).join(', '))),
            el('span', { class: 'report-avatare' }, nichts.map(avatar)),
          ]
          : el('span', { class: 'zeile-titel' }, '✓ Alle haben etwas gemacht.'),
      )),
      rangliste(zeilen)),
    abschnitt(`Liegen geblieben · KW ${letzte.kw}`, liegen.length
      ? el('ul', { class: 'gruppe' }, liegen.map((a) => el(
        'li',
        { class: `zeile typ-${a.typ}` },
        el('span', { class: 'zeile-titel' }, el('span', {}, a.titel, istGross(a) && grossMarke())),
      )))
      : el('p', { class: 'leer' }, '✓ Nichts liegen geblieben.')),
  ];
}

function auswerten(mitglieder, eintraege) {
  return mitglieder
    .map((m) => {
      const eigene = eintraege.filter((e) => e.erledigtVon === m.id || (Array.isArray(e.helfer) && e.helfer.includes(m.id)));
      return {
        m,
        anzahl: eigene.length,
        gross: eigene.filter((e) => e.aufwand === 'gross').length,
        punkte: eigene.reduce((summe, e) => summe + aufwandGewicht(e), 0),
      };
    })
    .sort((a, b) => b.punkte - a.punkte || b.anzahl - a.anzahl);
}

function abschnitt(titel, ...inhalt) {
  return el('section', { class: 'abschnitt' }, el('h2', { class: 'abschnitt-titel' }, titel), inhalt);
}

// Wer wie viel: je Mitglied Anzahl, davon groß, Balken nach Aufwandspunkten.
function rangliste(zeilen) {
  const hoechstes = Math.max(1, ...zeilen.map((z) => z.punkte));
  if (zeilen.every((z) => z.anzahl === 0)) return el('p', { class: 'leer' }, 'Noch nichts erledigt.');
  return el('ul', { class: 'gruppe' }, zeilen.map(({ m, anzahl, gross, punkte }) => el(
    'li',
    { class: 'zeile stat-zeile' },
    avatar(m),
    el('span', { class: 'zeile-titel' }, m.name, el('small', {}, `${anzahl} erledigt${gross ? ` · ${gross} groß` : ''}`)),
    el('span', { class: 'stat-balken' }, el('span', {
      class: 'stat-fuellung',
      style: { width: `${Math.round((punkte / hoechstes) * 100)}%`, '--farbe': m.farbe },
    })),
  )));
}
