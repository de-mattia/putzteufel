// Stimmungsbarometer: Jede Person hat ihren Waschbären. Er freut sich, wenn sie etwas erledigt,
// und wird grummelig, wenn sie länger nichts mehr tut. Berechnet aus dem Verlauf der letzten Tage
// (keine eigenen Daten): Jede erledigte Aufgabe zählt – als Helfer genauso, groß doppelt –,
// verliert aber alle zwei Tage die Hälfte ihres Werts.

import { aufwandGewicht } from './store.js';
import { WASCHBAER_BILDER } from './config.js';
import { el } from './ui.js';

const HALBWERTSZEIT_TAGE = 2;
const NEU_TAGE = 7; // so lange wartet der Waschbär in einem neuen Haushalt freundlich auf die erste Aufgabe
const TAG_MS = 24 * 60 * 60 * 1000;

// Fünf Stufen von sauer bis begeistert. Prozent → Stufe: 0–19, 20–39, 40–59, 60–79, 80–100.
export const STUFEN = [
  { name: 'sauer', emoji: '😠', farbe: '#ef4444' },
  { name: 'grummelig', emoji: '😒', farbe: '#f97316' },
  { name: 'skeptisch', emoji: '😐', farbe: '#eab308' },
  { name: 'zufrieden', emoji: '🙂', farbe: '#84cc16' },
  { name: 'begeistert', emoji: '🤩', farbe: '#22c55e' },
];

const SAETZE = [
  ['Der Waschbär ist sauer! Höchste Zeit für eine Aufgabe.', 'So geht das nicht weiter, {name}! Der Waschbär schmollt.'],
  ['Der Waschbär wird grummelig. Eine kleine Aufgabe hilft schon.', 'Na, {name}? Eine Kleinigkeit, und der Waschbär lächelt wieder.'],
  ['Geht so. Mit einer Aufgabe mehr wird der Waschbär zufrieden.', 'Der Waschbär schaut skeptisch – da geht noch was, {name}!'],
  ['Läuft gut, {name}! Der Waschbär ist zufrieden.', 'Schön sauber hier. Der Waschbär nickt anerkennend.'],
  ['Spitze, {name}! Der Waschbär ist begeistert.', 'Wow, {name}! Der Waschbär tanzt vor Freude.'],
];

const LOB = ['Super gemacht, {name}!', 'Danke, {name}!', 'Stark, {name}!', 'Klasse, {name}!', 'Bravo, {name}!'];

// Eine kleine Aufgabe → 50 %, zwei → 75 %. Wer etwa jeden zweiten Tag etwas tut, bleibt zufrieden;
// nach zwei Tagen ohne etwas sinkt die Stimmung um eine Stufe, nach gut einer Woche ist er sauer.
const prozentAus = (wert) => Math.round(100 * (1 - 2 ** -wert));

function auswerten(wert, letzte) {
  const prozent = prozentAus(wert);
  return { wert, prozent, stufe: Math.min(STUFEN.length - 1, Math.floor(prozent / 20)), letzte };
}

// Stimmung einer Person aus Verlaufseinträgen (zeitpunkt als Firestore-Timestamp).
export function stimmung(eintraege, mitgliedId, jetzt = new Date()) {
  let wert = 0;
  let letzte = null;
  for (const e of eintraege) {
    if (e.erledigtVon !== mitgliedId && !(Array.isArray(e.helfer) && e.helfer.includes(mitgliedId))) continue;
    const zeit = e.zeitpunkt && typeof e.zeitpunkt.toDate === 'function' ? e.zeitpunkt.toDate() : jetzt;
    wert += aufwandGewicht(e) * 2 ** (-Math.max(0, jetzt - zeit) / TAG_MS / HALBWERTSZEIT_TAGE);
    if (!letzte || zeit > letzte) letzte = zeit;
  }
  return auswerten(wert, letzte);
}

// Stimmung einer Person im aktuellen Zustand der App. In einem neuen Haushalt (jünger als
// NEU_TAGE) wartet der Waschbär freundlich, solange die Person noch nichts erledigt hat.
export function stimmungVon(zustand, mitgliedId, jetzt = new Date()) {
  const s = stimmung(zustand.verlauf, mitgliedId, jetzt);
  const erstellt = zustand.haushalt && zustand.haushalt.erstelltAm;
  const neu = erstellt && typeof erstellt.toDate === 'function' && jetzt - erstellt.toDate() < NEU_TAGE * TAG_MS;
  return !s.letzte && neu ? { ...s, stufe: 2, start: true } : s;
}

// Stimmung nach einer weiteren erledigten Aufgabe (für das Lob gleich nach dem Abhaken).
export const mitAufgabe = (s, gewicht) => auswerten(s.wert + gewicht, new Date());

// Für den Tag feste Auswahl aus einer Liste – damit der Text nicht bei jedem Neuzeichnen wechselt.
function waehle(liste, name) {
  const tag = Math.floor(Date.now() / TAG_MS);
  const summe = [...String(name)].reduce((n, z) => n + z.charCodeAt(0), tag);
  return liste[summe % liste.length].replace('{name}', name);
}

// Ein Satz zur Stimmung; bei schlechter Stimmung mit dem Hinweis, wie lange nichts mehr kam.
export function satz(s, name, jetzt = new Date()) {
  if (s.start) return `Hallo ${name}! Erledige deine erste Aufgabe – dann freut sich der Waschbär.`;
  let text = waehle(SAETZE[s.stufe], name);
  if (s.stufe <= 1) {
    const tage = s.letzte ? Math.floor((jetzt - s.letzte) / TAG_MS) : null;
    if (tage === null) text += ' Bisher hast du noch nichts erledigt.';
    else if (tage >= 2) text += ` Seit ${tage} Tagen hast du nichts mehr erledigt.`;
  }
  return text;
}

export const ueberschrift = (s) => (s.start ? 'Dein Waschbär wartet' : `Dein Waschbär ist ${STUFEN[s.stufe].name}`);

// Lob gleich nach dem Abhaken: „Danke, Kim! Der Waschbär ist jetzt zufrieden.“
export function lob(name, vorher, nachher) {
  const danke = LOB[Math.floor(Math.random() * LOB.length)].replace('{name}', name);
  return nachher.stufe > vorher.stufe
    ? `${danke} Der Waschbär ist jetzt ${STUFEN[nachher.stufe].name}.`
    : `${danke} Die Stimmung steigt.`;
}

// Der Waschbär zur Stufe: eigene Bilder (icons/waschbaer-0.webp … -4.webp, sobald WASCHBAER_BILDER
// in config.js an ist), bis dahin das App-Icon mit einem Gesicht in der Stimmungsfarbe.
export function waschbaer(stufe, klasse = '') {
  const { name, emoji, farbe } = STUFEN[stufe];
  if (WASCHBAER_BILDER) {
    return el('img', { class: `waschbaer ${klasse}`, src: `icons/waschbaer-${stufe}.webp`, alt: `Waschbär: ${name}` });
  }
  return el(
    'span',
    { class: `waschbaer ${klasse}`, role: 'img', 'aria-label': `Waschbär: ${name}`, style: { '--stufe-farbe': farbe } },
    el('img', { src: 'icons/icon-192.png', alt: '' }),
    el('span', { class: 'waschbaer-gesicht', 'aria-hidden': 'true' }, emoji),
  );
}

// Balken des Barometers in der Farbe der Stufe.
export function barometer(s) {
  return el(
    'span',
    {
      class: 'barometer', role: 'meter', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': s.prozent,
      'aria-label': `Stimmung: ${STUFEN[s.stufe].name}`,
    },
    el('span', { class: 'barometer-fuellung', style: { width: `${Math.max(4, s.prozent)}%`, '--stufe-farbe': STUFEN[s.stufe].farbe } }),
  );
}

// Einmal am Tag beim Öffnen meldet sich der Waschbär mit Lob oder Gemecker. Ob er sich heute schon
// gemeldet hat, merkt sich nur dieser Browser (reiner Komfort; ohne Speicher meldet er sich nicht).
export function tagesFeedback(s, mitglied) {
  const schluessel = `putzteufel-tagesfeedback-${mitglied.id}`;
  const heute = new Date().toDateString();
  try {
    if (localStorage.getItem(schluessel) === heute) return;
    localStorage.setItem(schluessel, heute);
  } catch (fehler) {
    return;
  }
  const dialog = el(
    'dialog',
    { class: 'dialog stimmung-dialog' },
    el('form', { method: 'dialog' },
      waschbaer(s.stufe, 'gross'),
      el('h2', {}, ueberschrift(s)),
      barometer(s),
      el('p', {}, satz(s, mitglied.name)),
      el('div', { class: 'dialog-knoepfe' }, el('button', { class: 'knopf knopf-primaer' }, 'OK'))),
  );
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  document.body.append(dialog);
  dialog.showModal();
}
