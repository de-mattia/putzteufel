import { encode } from './vendor/uqr.js';

// Kleine DOM-Helfer. Texte werden immer als Textknoten eingefügt (kein innerHTML),
// damit spätere Eingaben der Familie nie als HTML ausgeführt werden.

export function el(tag, attribute = {}, ...kinder) {
  const e = document.createElement(tag);
  for (const [name, wert] of Object.entries(attribute || {})) {
    if (wert == null || wert === false) continue;
    if (name === 'class') e.className = wert;
    else if (name.startsWith('on')) e.addEventListener(name.slice(2), wert);
    else if (name === 'style') Object.entries(wert).forEach(([k, v]) => e.style.setProperty(k, v));
    else e.setAttribute(name, wert === true ? '' : wert);
  }
  return anhaengen(e, kinder);
}

// Ersetzt den Inhalt eines Elements; bedingte Kinder (false, null) entfallen wie bei el().
export function fuelle(e, ...kinder) {
  e.textContent = '';
  return anhaengen(e, kinder);
}

function anhaengen(e, kinder) {
  for (const kind of kinder.flat()) {
    if (kind == null || kind === false) continue;
    e.append(kind instanceof Node ? kind : String(kind));
  }
  return e;
}

// Schriftfarbe (hell oder dunkel), die auf der Personenfarbe gut lesbar ist.
export function textfarbe(hex) {
  const kanal = (i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const helligkeit = 0.2126 * kanal(1) + 0.7152 * kanal(3) + 0.0722 * kanal(5);
  return helligkeit > 0.3 ? '#16141f' : '#ffffff';
}

const BILD_PRAEFIX = 'data:image/jpeg;base64,';

// Profilbild (mit Ring in der Personenfarbe) oder Initiale im Farbkreis der Person – ein Roboter
// zeigt 🤖 statt der Initiale; leerer Kreis, wenn niemand zugeordnet ist.
export function avatar(mitglied) {
  if (!mitglied) return el('span', { class: 'avatar avatar-leer', 'aria-hidden': 'true' });
  const bild = typeof mitglied.bild === 'string' && mitglied.bild.startsWith(BILD_PRAEFIX) ? mitglied.bild : null;
  const roboter = mitglied.art === 'roboter';
  return el(
    'span',
    {
      class: ['avatar', bild && 'avatar-bild', roboter && !bild && 'avatar-roboter'].filter(Boolean).join(' '),
      style: { '--farbe': mitglied.farbe, color: textfarbe(mitglied.farbe) },
      title: mitglied.name,
      'aria-label': mitglied.name,
    },
    bild ? el('img', { src: bild, alt: '' }) : roboter ? '🤖' : mitglied.name.charAt(0).toUpperCase(),
  );
}

// Hauptperson groß, Helfer kleiner und überlappend daneben (Board-Karten, Listenzeilen).
export function avatarGruppe(mitglieder) {
  const [haupt, ...helfer] = mitglieder.filter(Boolean);
  if (!helfer.length) return avatar(haupt);
  return el('span', { class: 'avatar-gruppe' }, avatar(haupt), el('span', { class: 'helfer-avatare' }, helfer.map(avatar)));
}

const uhrzeitFormat = new Intl.DateTimeFormat('de-DE', { hour: '2-digit', minute: '2-digit' });
const wechselFormat = new Intl.DateTimeFormat('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' });
const datumFormat = new Intl.DateTimeFormat('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });

export const datumLang = (d) => datumFormat.format(d);

// Kurz und relativ: „heute 14:20“, „gestern 09:05“, sonst „Mo., 23.11.“
export function zeitKurz(datum, jetzt = new Date()) {
  const tag = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const tage = Math.round((tag(jetzt) - tag(datum)) / (24 * 60 * 60 * 1000));
  if (tage === 0) return `heute ${uhrzeitFormat.format(datum)}`;
  if (tage === 1) return `gestern ${uhrzeitFormat.format(datum)}`;
  return wechselFormat.format(datum);
}

// Kurze Meldung unten auf dem Bildschirm, die nach ein paar Sekunden von selbst verschwindet.
let letzterToast = null;
export function toast(...inhalt) {
  if (letzterToast) letzterToast.remove();
  const meldung = el('div', { class: 'toast', role: 'status' }, inhalt);
  letzterToast = meldung;
  document.body.append(meldung);
  setTimeout(() => {
    meldung.classList.add('weg');
    setTimeout(() => meldung.remove(), 400);
  }, 4000);
}
export const wechselText = (d) => `${wechselFormat.format(d)} ${uhrzeitFormat.format(d)}`;

// QR-Code als SVG, Module als ein einziger Pfad
export function qrCode(text) {
  const { data, size } = encode(text, { ecc: 'M', border: 2 });
  let pfad = '';
  data.forEach((zeile, y) => zeile.forEach((an, x) => { if (an) pfad += `M${x},${y}h1v1h-1z`; }));
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', `0 0 ${size} ${size}`);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'QR-Code mit dem Einladungslink');
  svg.setAttribute('shape-rendering', 'crispEdges');
  const hintergrund = document.createElementNS(ns, 'rect');
  hintergrund.setAttribute('width', size);
  hintergrund.setAttribute('height', size);
  hintergrund.setAttribute('fill', '#ffffff');
  const module = document.createElementNS(ns, 'path');
  module.setAttribute('d', pfad);
  module.setAttribute('fill', '#16141f');
  svg.append(hintergrund, module);
  return svg;
}

// Dezente Marke für große Aufgaben (klein ist der Normalfall und bleibt unmarkiert).
export const grossMarke = () => el('span', { class: 'aufwand-marke' }, 'groß');

// Umschalter klein ↔ groß; ruft beiWechsel mit dem neuen Wert auf.
export function aufwandUmschalter(aufwand, beiWechsel) {
  const gross = aufwand === 'gross';
  return el('button', {
    class: 'aufwand-wahl',
    type: 'button',
    'aria-pressed': String(gross),
    title: 'Aufwand umschalten',
    'aria-label': `Aufwand: ${gross ? 'groß' : 'klein'} – umschalten`,
    onclick: () => beiWechsel(gross ? 'klein' : 'gross'),
  }, gross ? 'groß' : 'klein');
}

export const STATUS_NAMEN = { offen: 'Offen', uebernommen: 'Übernommen', erledigt: 'Erledigt' };
