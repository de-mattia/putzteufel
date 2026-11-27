// Tablet-Modus: Ein Gerät ohne Person (Tablet, gemeinsamer Laptop) bearbeitet das Board erst
// nach Eingabe der Tablet-PIN. Danach bleibt es entsperrt, bis zwei Minuten lang niemand etwas
// tut, die Seite in den Hintergrund geht oder jemand „Sperren“ tippt. Ob die PIN stimmt,
// entscheiden die Firestore-Regeln (siehe tabletEntsperren in store.js).

import { brauchtPin, tabletEntsperren, tabletSperren, mitglied, meinHaushalt } from './store.js';
import { el, fuelle } from './ui.js';

const LEERLAUF_MS = 2 * 60 * 1000;
const MIN_ZIFFERN = 4;
const MAX_ZIFFERN = 8;
const VERSUCHE = 5; // danach kurz warten
const WARTEN_MS = 30 * 1000;

// beiAenderung: wird aufgerufen, wenn das Gerät ent- oder gesperrt wird (Board neu zeichnen).
export function tabletSperre(beiAenderung) {
  let entsperrt = false;
  let leerlauf = null;
  let eingabe = '';
  let prueftGerade = false;
  let fehlversuche = 0;
  let wartenBis = 0;

  const hilfe = el('p', { class: 'dialog-hilfe' });
  const punkte = el('div', { class: 'pin-punkte', 'aria-hidden': 'true' });
  const meldung = el('p', { class: 'pin-meldung', role: 'status' });
  const taste = (beschriftung, aktion, extra = {}) => el('button', {
    type: 'button', class: 'pin-taste', onclick: aktion, ...extra,
  }, beschriftung);
  const tasten = el(
    'div',
    { class: 'pin-tasten' },
    ['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((z) => taste(z, () => tippe(z))),
    taste('⌫', loeschen, { class: 'pin-taste pin-taste-leise', 'aria-label': 'Letzte Ziffer löschen' }),
    taste('0', () => tippe('0')),
    taste('OK', pruefen, { class: 'pin-taste pin-taste-ok' }),
  );
  const dialog = el(
    'dialog',
    { class: 'dialog board-dialog pin-dialog' },
    el('form', { method: 'dialog' },
      el('h2', {}, 'PIN eingeben'),
      hilfe,
      punkte,
      meldung,
      tasten,
      el('div', { class: 'dialog-knoepfe' }, el('button', { class: 'knopf knopf-zweit', value: '' }, 'Abbrechen'))),
  );

  function zeichne(text = '') {
    fuelle(punkte, Array.from({ length: Math.max(MIN_ZIFFERN, eingabe.length) }, (_, i) => el('span', {
      class: i < eingabe.length ? 'pin-punkt voll' : 'pin-punkt',
    })));
    meldung.textContent = text;
    // Nicht deaktivieren: Ein deaktivierter Knopf verliert den Fokus und damit die Tastatur.
    tasten.classList.toggle('prueft', prueftGerade);
  }

  function tippe(ziffer) {
    if (prueftGerade || eingabe.length >= MAX_ZIFFERN) return;
    eingabe += ziffer;
    zeichne();
  }

  function loeschen() {
    if (prueftGerade) return;
    eingabe = eingabe.slice(0, -1);
    zeichne();
  }

  // Ziffern, Rücktaste und Enter auch über die Tastatur (gemeinsamer Laptop) – am ganzen
  // Dokument, solange der Dialog offen ist, damit es unabhängig vom Fokus klappt.
  function tastatur(e) {
    if (!dialog.open) return;
    if (/^[0-9]$/.test(e.key)) tippe(e.key);
    else if (e.key === 'Backspace') loeschen();
    else if (e.key === 'Enter') pruefen();
    else return;
    e.preventDefault();
  }

  async function pruefen() {
    if (prueftGerade) return;
    if (eingabe.length < MIN_ZIFFERN) {
      zeichne(`Die PIN hat mindestens ${MIN_ZIFFERN} Ziffern.`);
      return;
    }
    const warten = Math.ceil((wartenBis - Date.now()) / 1000);
    if (warten > 0) {
      zeichne(`Zu viele Versuche – bitte noch ${warten} Sekunden warten.`);
      return;
    }
    prueftGerade = true;
    zeichne('Prüfe …');
    let text = '';
    try {
      if (await tabletEntsperren(eingabe)) {
        fehlversuche = 0;
        entsperren();
        dialog.close('ok');
      } else if (++fehlversuche >= VERSUCHE) {
        fehlversuche = 0;
        wartenBis = Date.now() + WARTEN_MS;
        text = `Falsche PIN. Zu viele Versuche – bitte ${WARTEN_MS / 1000} Sekunden warten.`;
      } else {
        text = 'Falsche PIN.';
      }
    } catch (fehler) {
      console.error(fehler);
      text = 'Keine Verbindung – bitte erneut versuchen.';
    }
    prueftGerade = false;
    eingabe = '';
    zeichne(text);
  }

  function entsperren() {
    entsperrt = true;
    aktiv();
    beiAenderung();
  }

  function sperren() {
    clearTimeout(leerlauf);
    if (!entsperrt) return;
    entsperrt = false;
    tabletSperren();
    beiAenderung();
  }

  // Jede Berührung, jeder Klick und jede Taste verlängert die Freigabe.
  function aktiv() {
    if (!entsperrt) return;
    clearTimeout(leerlauf);
    leerlauf = setTimeout(sperren, LEERLAUF_MS);
  }

  const imHintergrund = () => document.visibilityState === 'hidden' && sperren();
  window.addEventListener('pointerdown', aktiv, true);
  window.addEventListener('keydown', aktiv, true);
  window.addEventListener('keydown', tastatur);
  document.addEventListener('visibilitychange', imHintergrund);

  // Vor jeder Änderung am Board: true, wenn das Gerät eine Person hat oder entsperrt ist bzw.
  // jetzt mit der PIN entsperrt wird; false bei Abbruch.
  function sicherstellen() {
    if (!brauchtPin()) return Promise.resolve(true);
    if (entsperrt) {
      aktiv();
      return Promise.resolve(true);
    }
    const haushalt = meinHaushalt();
    const admin = haushalt && mitglied(haushalt.admin);
    hilfe.textContent = `Zum Bearbeiten an diesem Gerät. Die Tablet-PIN legt ${admin ? admin.name : 'der Admin'} in den Einstellungen fest.`;
    eingabe = '';
    zeichne();
    dialog.returnValue = '';
    dialog.showModal();
    return new Promise((fertig) => {
      dialog.addEventListener('close', () => fertig(entsperrt), { once: true });
    });
  }

  function beenden() {
    sperren();
    window.removeEventListener('pointerdown', aktiv, true);
    window.removeEventListener('keydown', aktiv, true);
    window.removeEventListener('keydown', tastatur);
    document.removeEventListener('visibilitychange', imHintergrund);
  }

  return { dialog, sicherstellen, sperren, istEntsperrt: () => entsperrt, beenden };
}
