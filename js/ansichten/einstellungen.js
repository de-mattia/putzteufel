// #/einstellungen – Wochenaufgaben, feste Aufgaben, Handy einladen (QR-Code), Mitglieder,
// Tablet-PIN, Geräte.
// Alles live aus Firestore, als schlichte Listen. Der Admin (Christoph) legt hier Mitglieder
// an (auch Roboter), ändert Name und Farbe und legt die Tablet-PIN fest.

import {
  holeZustand, abonniere, mitglied, geraetEntfernen, codeErneuern, istAdmin, meinHaushalt,
  einladungsLink, einladungsCode, aufgabeAnlegen, aufgabeUmbenennen, aufgabeLoeschen, aufwandSetzen,
  tabletPinSetzen, beobachteTabletPin,
} from '../store.js';
import { APP_VERSION } from '../config.js';
import { el, fuelle, avatar, qrCode, aufwandUmschalter } from '../ui.js';
import { mitgliedDialog } from '../mitglied-dialog.js';

const fehlgeschlagen = (fehler) => {
  console.error(fehler);
  alert('Das hat nicht geklappt.');
};

export function einstellungen(ziel) {
  const wurzel = el('div', { class: 'seite einstellungen' });
  const mitgliedBearbeiten = mitgliedDialog(fehlgeschlagen);
  ziel.append(wurzel, mitgliedBearbeiten.dialog);

  const wochen = aufgabenListe('woche', 'Neue Wochenaufgabe');
  const feste = aufgabenListe('fest', 'Neue feste Aufgabe');

  // Tablet-PIN (nur Admin): Formular bleibt über das Neuzeichnen hinweg erhalten.
  let pinGesetzt = null; // null = wird geladen
  let pinMeldung = '';
  const pinFeld = el('input', {
    inputmode: 'numeric', maxlength: 8, autocomplete: 'off', placeholder: 'Neue PIN (4–8 Ziffern)', 'aria-label': 'Neue Tablet-PIN',
  });
  const pinForm = el(
    'form',
    {
      class: 'zeile zeile-neu',
      onsubmit: (e) => {
        e.preventDefault();
        const pin = pinFeld.value.trim();
        if (!/^[0-9]{4,8}$/.test(pin)) {
          alert('Die PIN besteht aus 4 bis 8 Ziffern.');
          return;
        }
        tabletPinSetzen(pin).then(() => {
          pinMeldung = `Neue PIN gespeichert: ${pin}`;
          zeichne();
        }).catch(fehlgeschlagen);
        pinFeld.value = '';
      },
    },
    pinFeld,
    el('button', { class: 'knopf knopf-primaer knopf-klein', type: 'submit' }, 'Speichern'),
  );
  const zeichne = () => {
    const z = holeZustand();
    const istPerson = z.geraet && z.geraet.rolle === 'person';
    const fokus = document.activeElement;

    fuelle(wurzel,
      el('header', { class: 'kopfleiste' }, el('div', { class: 'kopfleiste-text' }, el('h1', {}, 'Einstellungen'))),
      z.offline && el('p', { class: 'meldung' }, 'Offline – angezeigt wird der zuletzt gespeicherte Stand.'),

      istPerson && abschnitt('Wochenaufgaben',
        el('p', { class: 'abschnitt-hilfe' }, 'Einmal pro Woche zu erledigen – danach sind sie wieder offen.'),
        wochen.liste(z)),

      istPerson && abschnitt('Feste Aufgaben',
        el('p', { class: 'abschnitt-hilfe' }, 'Immer da – einfach abhaken, wann immer sie gemacht wurden.'),
        feste.liste(z)),

      istPerson && abschnitt('Handy einladen', einladen()),

      abschnitt('Mitglieder', istAdmin()
        ? el('div', { class: 'gruppe mitglieder-reihe' },
          z.mitglieder.map((m) => el('button', {
            class: 'mitglied mitglied-knopf', type: 'button', title: `${m.name} bearbeiten`,
            onclick: () => mitgliedBearbeiten.oeffnen(m),
          }, avatar(m), el('span', {}, m.name))),
          el('button', {
            class: 'mitglied mitglied-knopf', type: 'button', title: 'Mitglied hinzufügen',
            onclick: () => mitgliedBearbeiten.oeffnen(),
          }, el('span', { class: 'avatar avatar-neu', 'aria-hidden': 'true' }, '+'), el('span', {}, 'Neu')))
        : el('div', { class: 'gruppe mitglieder-reihe' },
          z.mitglieder.map((m) => el('div', { class: 'mitglied' }, avatar(m), el('span', {}, m.name))))),

      istAdmin() && abschnitt('Tablet-PIN', el('div', { class: 'gruppe' },
        el('p', { class: 'einstellung-text' },
          'Auf einem Tablet oder gemeinsamen Laptop (Gerät ohne Person) lassen sich Karten nur mit dieser PIN verschieben. ',
          pinGesetzt === null ? '' : pinGesetzt ? 'Eine PIN ist festgelegt.' : 'Noch keine PIN festgelegt – bis dahin kann dort niemand etwas ändern.'),
        pinForm,
        pinMeldung && el('p', { class: 'einstellung-text' }, pinMeldung))),

      abschnitt('Geräte', el('ul', { class: 'gruppe' }, sortierteGeraete(z).map((g) => el(
        'li',
        { class: 'zeile' },
        g.mitglied ? avatar(mitglied(g.mitglied)) : el('span', { class: 'geraet-symbol', 'aria-hidden': 'true' }, g.rolle === 'anzeige' ? '📺' : '?'),
        el('span', { class: 'zeile-titel' },
          g.id === z.uid ? 'Dieses Gerät' : g.name || 'Gerät',
          el('small', {}, geraeteText(g))),
        (istPerson || g.id === z.uid) && el('button', {
          class: 'knopf knopf-leise knopf-klein',
          type: 'button',
          onclick: () => entfernen(z, g),
        }, g.id === z.uid ? 'Entkoppeln' : 'Entfernen'),
      )))),

      el('p', { class: 'fusszeile' }, `Putzteufel ${APP_VERSION} · ${meinHaushalt().name}`),
    );
    if ([wochen.feld, feste.feld, pinFeld].includes(fokus)) fokus.focus();
  };

  zeichne();
  const abmelden = abonniere(zeichne);
  const pinAbmelden = istAdmin() ? beobachteTabletPin((ja) => {
    pinGesetzt = ja;
    zeichne();
  }) : () => {};
  return () => {
    abmelden();
    pinAbmelden();
  };
}

function abschnitt(titel, ...inhalt) {
  return el('section', { class: 'abschnitt' }, el('h2', { class: 'abschnitt-titel' }, titel), inhalt);
}

// Liste eines Aufgabentyps ('woche' oder 'fest'): anlegen, Aufwand, umbenennen, löschen. Das
// Eingabefeld bleibt über das Neuzeichnen hinweg erhalten, damit Eingaben nicht verloren gehen.
function aufgabenListe(typ, platzhalter) {
  const feld = el('input', { maxlength: 80, autocomplete: 'off', placeholder: platzhalter, 'aria-label': platzhalter });
  let aufwand = 'klein';
  const aufwandPlatz = el('span');
  const zeigeAufwand = () => fuelle(aufwandPlatz, aufwandUmschalter(aufwand, (wert) => {
    aufwand = wert;
    zeigeAufwand();
  }));
  zeigeAufwand();
  const form = el(
    'form',
    {
      class: 'zeile zeile-neu',
      onsubmit: (e) => {
        e.preventDefault();
        const titel = feld.value.trim();
        if (!titel) return;
        aufgabeAnlegen(titel, typ, aufwand).catch(fehlgeschlagen);
        feld.value = '';
        aufwand = 'klein';
        zeigeAufwand();
      },
    },
    feld,
    aufwandPlatz,
    el('button', { class: 'knopf knopf-primaer knopf-klein', type: 'submit', title: 'Hinzufügen', 'aria-label': 'Hinzufügen' }, '+'),
  );

  const liste = (z) => el(
    'ul',
    { class: 'gruppe' },
    z.aufgaben
      .filter((a) => a.typ === typ)
      .sort((a, b) => a.titel.localeCompare(b.titel, 'de'))
      .map((a) => el(
        'li',
        { class: 'zeile' },
        el('span', { class: 'zeile-titel' }, a.titel),
        el('span', { class: 'zeile-knoepfe' },
          aufwandUmschalter(a.aufwand, (wert) => aufwandSetzen(a.id, wert).catch(fehlgeschlagen)),
          el('button', { class: 'knopf-symbol', type: 'button', title: 'Umbenennen', 'aria-label': `${a.titel} umbenennen`, onclick: () => umbenennen(a) }, '✎'),
          el('button', { class: 'knopf-symbol', type: 'button', title: 'Löschen', 'aria-label': `${a.titel} löschen`, onclick: () => loeschen(a) }, '✕')),
      )),
    el('li', {}, form),
  );

  return { feld, liste };
}

function umbenennen(a) {
  const titel = (prompt('Neuer Name:', a.titel) || '').trim().slice(0, 80);
  if (titel && titel !== a.titel) aufgabeUmbenennen(a.id, titel).catch(fehlgeschlagen);
}

function loeschen(a) {
  if (confirm(`„${a.titel}“ löschen?`)) aufgabeLoeschen(a.id).catch(fehlgeschlagen);
}

function einladen() {
  const link = einladungsLink();
  if (!link) return el('p', { class: 'leer' }, 'Einladung wird geladen …');

  return el(
    'div',
    { class: 'gruppe einladen' },
    el('div', { class: 'qr' }, qrCode(link)),
    el('p', { class: 'einstellung-text' }, 'Mit der Handykamera scannen. Am Fernseher stattdessen diesen Code eingeben:'),
    el('p', { class: 'einladungs-code', 'aria-label': 'Einladungscode' }, einladungsCode()),
    el(
      'div',
      { class: 'knopf-reihe' },
      navigator.share
        ? el('button', {
          class: 'knopf knopf-zweit knopf-klein', type: 'button',
          onclick: () => navigator.share({ title: 'Putzteufel', text: 'Einladung zum Putzteufel', url: link }).catch(() => {}),
        }, 'Link teilen')
        : el('button', { class: 'knopf knopf-zweit knopf-klein', type: 'button', onclick: (e) => kopieren(link, e.currentTarget) }, 'Link kopieren'),
      el('button', {
        class: 'knopf knopf-leise knopf-klein', type: 'button',
        onclick: () => {
          if (confirm('Neuen Code erzeugen? Bisherige QR-Codes und Links funktionieren dann nicht mehr. Schon gekoppelte Geräte bleiben gekoppelt.')) {
            codeErneuern().catch(fehlgeschlagen);
          }
        },
      }, 'Code erneuern'),
    ),
  );
}

async function kopieren(text, knopf) {
  try {
    await navigator.clipboard.writeText(text);
    knopf.textContent = 'Kopiert ✓';
  } catch (e) {
    prompt('Link zum Kopieren:', text);
  }
}

function geraeteText(g) {
  if (g.rolle === 'person') return mitglied(g.mitglied) ? mitglied(g.mitglied).name : 'Person';
  return g.rolle === 'anzeige' ? `${g.name || 'Gerät'} · ohne Person` : 'noch nicht zugeordnet';
}

function entfernen(z, g) {
  const eigenes = g.id === z.uid;
  const frage = eigenes
    ? 'Dieses Gerät entkoppeln? Danach braucht es eine neue Einladung.'
    : `Gerät „${g.name || 'Gerät'}“ entfernen? Es verliert sofort den Zugriff.`;
  if (confirm(frage)) geraetEntfernen(g.id).catch(fehlgeschlagen);
}

function sortierteGeraete(z) {
  const rang = { person: 0, anzeige: 1, neu: 2 };
  return [...z.geraete].sort((a, b) => (a.id === z.uid ? -1 : b.id === z.uid ? 1 : (rang[a.rolle] ?? 3) - (rang[b.rolle] ?? 3)));
}
