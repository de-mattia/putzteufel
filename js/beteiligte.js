// Dialog „Wer macht mit?“ für eine übernommene Karte: einzelne Mitglieder (auch Roboter)
// an- und abwählen oder mit einem Tipp „Alle“ (alle Personen ohne Roboter). Alle Beteiligten
// bekommen die Aufgabe beim Erledigen in der Statistik gutgeschrieben.

import { holeZustand, personen, beteiligte } from './store.js';
import { el, fuelle, avatar } from './ui.js';

// board: dunkle Darstellung für das Board.
export function beteiligteDialog({ board = false } = {}) {
  const hilfe = el('p', { class: 'dialog-hilfe' });
  const wahl = el('div', { class: 'personen-wahl' });
  const dialog = el(
    'dialog',
    { class: board ? 'dialog board-dialog' : 'dialog' },
    el('form', { method: 'dialog' },
      el('h2', {}, 'Wer macht mit?'),
      hilfe,
      wahl,
      el('div', { class: 'dialog-knoepfe' },
        el('button', { class: 'knopf knopf-zweit', value: '' }, 'Abbrechen'),
        el('button', { class: 'knopf knopf-primaer', value: 'speichern' }, 'Speichern'))),
  );

  let auswahl = new Set();

  const umschalten = (id) => {
    if (auswahl.has(id)) auswahl.delete(id);
    else auswahl.add(id);
  };

  const knopf = (gewaehlt, onclick, ...inhalt) => el(
    'button',
    { type: 'button', class: 'person-knopf', role: 'checkbox', 'aria-checked': String(gewaehlt), onclick },
    inhalt,
  );

  function zeichne() {
    const allePersonen = personen().map((m) => m.id);
    const alleDabei = allePersonen.length > 0 && allePersonen.every((id) => auswahl.has(id));
    fuelle(wahl,
      knopf(alleDabei, () => {
        allePersonen.forEach((id) => (alleDabei ? auswahl.delete(id) : auswahl.add(id)));
        zeichne();
      }, el('span', { class: 'avatar avatar-alle', 'aria-hidden': 'true' }, '👪'), el('span', {}, 'Alle')),
      holeZustand().mitglieder.map((m) => knopf(auswahl.has(m.id), () => {
        umschalten(m.id);
        zeichne();
      }, avatar(m), el('span', {}, m.name))),
    );
  }

  // Liefert die gewählten Mitglieder-IDs (in der Reihenfolge der Mitglieder) oder null bei Abbruch.
  function frage(aufgabe) {
    auswahl = new Set(beteiligte(aufgabe));
    hilfe.textContent = `„${aufgabe.titel}“ – alle, die mitmachen, bekommen die Aufgabe in der Statistik gutgeschrieben.`;
    zeichne();
    dialog.returnValue = '';
    dialog.showModal();
    return new Promise((fertig) => {
      dialog.addEventListener('close', () => {
        if (dialog.returnValue !== 'speichern') {
          fertig(null);
          return;
        }
        fertig(holeZustand().mitglieder.map((m) => m.id).filter((id) => auswahl.has(id)));
      }, { once: true });
    });
  }

  return { dialog, frage };
}
