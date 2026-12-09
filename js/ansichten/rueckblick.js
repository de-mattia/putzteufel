// #/rueckblick – „Dein Putzjahr“: persönlicher Jahresrückblick als Story zum Durchtippen
// (wie Spotify Wrapped). Jede Person sieht nur ihren eigenen, dazu eine Folie für die Familie.
// Erreichbar vom 1. Dezember bis Ende Januar (Hinweis oben auf „Aufgaben“).

import { ichBin, holeZustand, beobachteVerlauf } from '../store.js';
import { rueckblickJahr, auswertenJahr } from '../rueckblick.js';
import { STUFEN, waschbaer } from '../stimmung.js';
import { el, fuelle, avatar } from '../ui.js';

const FAZIT = [
  'Puh. Da ist im neuen Jahr noch viel Luft nach oben – der Waschbär glaubt an dich!',
  'Ein paar Aufgaben waren dabei. Da geht noch mehr – der Waschbär zählt auf dich!',
  'Ordentlich! Mit ein bisschen mehr wird der Waschbär richtig glücklich.',
  'Starkes Jahr! Auf dich ist Verlass, sagt der Waschbär.',
  'Legendär! Der Waschbär verneigt sich vor dir.',
];

const datumFormat = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'long' });
const mal = (n) => `${n}×`;

export function rueckblick(ziel) {
  const ich = ichBin();
  const jahr = rueckblickJahr();
  if (!ich || jahr === null) {
    location.hash = '#/';
    return null;
  }
  const wurzel = el('div', { class: 'seite rueckblick' }, el('p', { class: 'leer' }, 'Lädt …'));
  ziel.append(wurzel);
  // Einmal mit dem Stand vom Server zeichnen und dann festhalten – sonst springt die Story bei jeder
  // neuen Aufgabe an den Anfang. Offline nach 4 Sekunden mit dem, was das Gerät hat.
  let letzte = null;
  let gezeigt = false;
  const zeigeStory = () => {
    if (gezeigt || !letzte) return;
    gezeigt = true;
    const daten = auswertenJahr(letzte, holeZustand().mitglieder, ich.id, jahr);
    story(wurzel, folien(daten, ich), () => { location.hash = '#/'; });
  };
  const abmelden = beobachteVerlauf((eintraege, vomServer) => {
    letzte = eintraege;
    if (vomServer) zeigeStory();
  });
  const notfalls = setTimeout(zeigeStory, 4000);
  return () => {
    clearTimeout(notfalls);
    abmelden();
  };
}

// Die Folien zu den Zahlen einer Person. Jede Folie: Waschbär-Stufe, kleine Zeile, großer Wert, Text.
export function folien(d, ich) {
  const liste = [];
  const folie = (stufe, klein, gross, ...text) => liste.push({ stufe, klein, gross, text: text.filter(Boolean) });

  folie(3, `Dein Putzjahr ${d.jahr}`, `Hallo ${ich.name}!`,
    d.seit
      ? `Seit dem ${datumFormat.format(d.seit)} zählt der Putzteufel mit. Schauen wir mal, was du geschafft hast …`
      : 'Schauen wir mal, was du geschafft hast …');

  if (!d.anzahl) {
    folie(1, 'Erledigt', '0', `Dieses Jahr war noch keine Aufgabe dabei. ${d.jahr + 1} wird dein Jahr!`);
  } else {
    const details = [d.gross && `${d.gross} davon groß`, d.alsHelfer && `${d.alsHelfer} als Helfer`].filter(Boolean);
    folie(d.anzahl >= 10 ? 4 : 3, 'Erledigt', String(d.anzahl),
      `${d.anzahl === 1 ? 'Aufgabe' : 'Aufgaben'} hast du ${d.jahr} erledigt.`,
      details.length && `${details.join(', ')}.`);

    const [erste, ...weitere] = d.top;
    folie(4, 'Deine Nummer 1', erste.titel,
      `${mal(erste.anzahl)} erledigt – niemand kennt diese Aufgabe so gut wie du.`,
      weitere.length && el('ol', { class: 'story-liste', start: 2 },
        weitere.map((a) => el('li', {}, `${a.titel} · ${mal(a.anzahl)}`))));

    folie(3, 'Dein Putz-Typ', `${d.tageszeit.emoji} ${d.tageszeit.name}`,
      d.tageszeit.text, `Dein Lieblingstag: ${d.wochentag.name}.`);

    if (d.serie >= 2) {
      folie(4, 'Am Stück', `${d.serie} Tage`, 'hintereinander hast du jeden Tag etwas erledigt.',
        d.aktivsteWoche && `Deine stärkste Woche: KW ${d.aktivsteWoche.kw} mit ${d.aktivsteWoche.anzahl} Aufgaben.`);
    } else if (d.aktivsteWoche) {
      folie(3, 'Deine stärkste Woche', `KW ${d.aktivsteWoche.kw}`,
        `${d.aktivsteWoche.anzahl} ${d.aktivsteWoche.anzahl === 1 ? 'Aufgabe' : 'Aufgaben'} in einer Woche.`);
    }

    if (d.partner) {
      liste.push({
        stufe: 4,
        klein: 'Dein Putzpartner',
        gross: d.partner.mitglied.name,
        bild: avatar(d.partner.mitglied),
        text: [`${mal(d.partner.anzahl)} habt ihr zusammen geputzt. Zu zweit geht's einfach schneller!`],
      });
    }
  }

  if (d.familie.anzahl) {
    folie(4, 'Eure Familie', String(d.familie.anzahl),
      `Aufgaben habt ihr ${d.jahr} gemeinsam erledigt${d.anzahl ? ` – ${d.familie.anteil} % davon gehen auf dein Konto` : ''}.`,
      d.familie.top && `Familien-Favorit: ${d.familie.top.titel} (${mal(d.familie.top.anzahl)}).`);
  }

  liste.push({
    stufe: d.fazit,
    klein: 'Das Fazit des Waschbären',
    gross: `Er ist ${STUFEN[d.fazit].name}!`,
    text: [FAZIT[d.fazit], `Auf ein sauberes ${d.jahr + 1}!`],
    ende: true,
  });
  return liste;
}

// Story: Fortschritt oben, eine Folie, Tippen rechts = weiter, links = zurück, Wischen geht auch.
export function story(wurzel, liste, beiSchliessen) {
  let nr = 0;
  let wischStart = null;
  let gewischt = false;

  const zeige = (neu) => {
    nr = Math.max(0, Math.min(liste.length - 1, neu));
    const f = liste[nr];
    fuelle(wurzel, el(
      'section',
      { class: `story story-farbe-${nr % 5}`, 'aria-roledescription': 'Story', 'aria-label': `Folie ${nr + 1} von ${liste.length}` },
      el('div', { class: 'story-fortschritt', 'aria-hidden': 'true' },
        liste.map((_, i) => el('span', { class: i < nr ? 'fertig' : i === nr ? 'aktiv' : '' }))),
      el('button', {
        class: 'story-schliessen', type: 'button', 'aria-label': 'Rückblick schließen', onclick: beiSchliessen,
      }, '✕'),
      el('div', { class: 'story-inhalt', 'aria-live': 'polite' },
        f.bild ? el('span', { class: 'story-avatar' }, f.bild) : waschbaer(f.stufe, 'gross'),
        el('p', { class: 'story-klein' }, f.klein),
        el('p', { class: `story-gross${f.gross.length > 14 ? ' lang' : ''}` }, f.gross),
        f.text.map((t) => (t instanceof Node ? t : el('p', { class: 'story-text' }, t)))),
      f.ende
        ? el('div', { class: 'story-knoepfe' },
          el('button', { class: 'knopf knopf-zweit', type: 'button', onclick: () => zeige(0) }, 'Nochmal'),
          el('button', { class: 'knopf knopf-primaer', type: 'button', onclick: beiSchliessen }, 'Fertig'))
        : el('p', { class: 'story-tipp' }, nr === 0 ? 'Tippe, um weiterzublättern' : ''),
    ));
  };

  wurzel.addEventListener('pointerdown', (e) => {
    wischStart = e.clientX;
    gewischt = false;
  });
  wurzel.addEventListener('pointerup', (e) => {
    if (wischStart === null) return;
    const dx = e.clientX - wischStart;
    wischStart = null;
    if (Math.abs(dx) > 50) {
      gewischt = true;
      zeige(nr + (dx < 0 ? 1 : -1));
    }
  });
  wurzel.addEventListener('click', (e) => {
    if (gewischt || e.target.closest('button')) return;
    const links = e.clientX < wurzel.getBoundingClientRect().width / 3;
    zeige(nr + (links ? -1 : 1));
  });
  wurzel.tabIndex = 0;
  wurzel.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === ' ') zeige(nr + 1);
    else if (e.key === 'ArrowLeft') zeige(nr - 1);
    else if (e.key === 'Escape') beiSchliessen();
    else return;
    e.preventDefault();
  });
  zeige(0);
  wurzel.focus();
}
