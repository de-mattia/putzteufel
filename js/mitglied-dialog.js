// Dialog für den Admin: neues Mitglied anlegen (Person oder Roboter) bzw. Name und Farbe
// eines Mitglieds ändern. Die Art (Person/Roboter) wird nur beim Anlegen gewählt.

import { holeZustand, mitgliedAnlegen, mitgliedAendern } from './store.js';
import { el, fuelle, avatar } from './ui.js';

// Vorschläge für neue Mitglieder: gut unterscheidbar von den bisherigen Personenfarben.
const FARBEN = ['#ef4444', '#22c55e', '#0ea5e9', '#eab308', '#6366f1', '#84cc16', '#f97316', '#64748b'];
const ROBOTER_FARBE = '#64748b';

export function mitgliedDialog(beiFehler) {
  const titel = el('h2');
  const vorschau = el('div', { class: 'mitglied-vorschau' });
  const name = el('input', { name: 'name', required: true, maxlength: 30, autocomplete: 'off', placeholder: 'z. B. Oma' });
  const farbe = el('input', { name: 'farbe', type: 'color', class: 'farbwahl' });
  const roboter = el('input', { name: 'roboter', type: 'checkbox' });
  const artZeile = el('label', { class: 'dialog-haken' }, roboter, el('span', {}, 'Roboter (ohne eigenes Handy)'));
  let bearbeitet = null; // Mitglied, das gerade bearbeitet wird; null = neues Mitglied

  const zeigeVorschau = () => fuelle(vorschau, avatar({
    name: name.value.trim() || '?',
    farbe: farbe.value,
    art: (bearbeitet ? bearbeitet.art : roboter.checked ? 'roboter' : 'person'),
    bild: bearbeitet && bearbeitet.bild,
  }));
  name.addEventListener('input', zeigeVorschau);
  farbe.addEventListener('input', zeigeVorschau);
  roboter.addEventListener('change', () => {
    if (roboter.checked && FARBEN.includes(farbe.value)) farbe.value = ROBOTER_FARBE;
    zeigeVorschau();
  });

  const dialog = el(
    'dialog',
    { class: 'dialog' },
    el(
      'form',
      {
        method: 'dialog',
        onsubmit: (e) => {
          if (e.submitter && e.submitter.value === 'abbrechen') return;
          const neuerName = name.value.trim();
          if (!neuerName) {
            e.preventDefault();
            name.focus();
            return;
          }
          const daten = { name: neuerName, farbe: farbe.value };
          const fertig = bearbeitet
            ? mitgliedAendern(bearbeitet.id, daten)
            : mitgliedAnlegen({ ...daten, art: roboter.checked ? 'roboter' : 'person' });
          fertig.catch(beiFehler);
        },
      },
      titel,
      vorschau,
      el('label', {}, 'Name', name),
      el('label', { class: 'dialog-zeile' }, el('span', {}, 'Farbe'), farbe),
      artZeile,
      el(
        'div',
        { class: 'dialog-knoepfe' },
        el('button', { class: 'knopf knopf-zweit', value: 'abbrechen', formnovalidate: true }, 'Abbrechen'),
        el('button', { class: 'knopf knopf-primaer', value: 'speichern' }, 'Speichern'),
      ),
    ),
  );

  // m = vorhandenes Mitglied zum Bearbeiten, ohne Argument: neues Mitglied.
  function oeffnen(m = null) {
    bearbeitet = m;
    titel.textContent = m ? `${m.name} bearbeiten` : 'Neues Mitglied';
    name.value = m ? m.name : '';
    farbe.value = m ? m.farbe : freieFarbe();
    roboter.checked = false;
    artZeile.hidden = Boolean(m);
    zeigeVorschau();
    dialog.showModal();
    name.focus();
  }

  return { dialog, oeffnen };
}

function freieFarbe() {
  const vergeben = new Set(holeZustand().mitglieder.map((m) => m.farbe.toLowerCase()));
  return FARBEN.find((f) => !vergeben.has(f)) || FARBEN[0];
}
