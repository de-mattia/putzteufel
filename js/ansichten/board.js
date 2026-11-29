// #/board – Board für Fernseher und Browser: dunkel, große Schrift, drei Spalten.
// Karten lassen sich per Drag & Drop in eine andere Spalte schieben (Maus sofort,
// Touch nach kurzem Gedrückthalten). Ein Klick auf eine übernommene Karte fragt
// „Wer macht mit?“. Die Ansicht aktualisiert sich selbst.
// Ein Gerät ohne Person (Tablet, gemeinsamer Laptop) fragt vor jeder Änderung und vor dem
// Join-QR-Code nach der Tablet-PIN (js/tablet-sperre.js).
// Gibt es feste Aufgaben, stehen sie in einer vierten Spalte: antippen → „Wer hat … erledigt?“.
// Nach jedem Erledigen lobt der Waschbär; die Legende zeigt die Stimmung jeder Person.

import {
  holeZustand, abonniere, aktuelleWoche, mitglied, ichBin, personen, beteiligte, beteiligteSetzen,
  statusSetzen, festErledigen, einladungsLink, einladungsLinkHolen, aufwandGewicht, brauchtPin, istRoboter,
} from '../store.js';
import { karten, festeAufgaben } from '../woche.js';
import {
  el, fuelle, avatar, avatarGruppe, grossMarke, datumLang, wechselText, zeitKurz, qrCode, toast, STATUS_NAMEN,
} from '../ui.js';
import { beteiligteDialog } from '../beteiligte.js';
import { tabletSperre } from '../tablet-sperre.js';
import { stimmungVon, mitAufgabe, lob, waschbaer, STUFEN } from '../stimmung.js';

const SPALTEN = ['offen', 'uebernommen', 'erledigt'];
const ZIEH_SCHWELLE = 6; // px, ab hier wird aus einem Klick ein Ziehen
const TOUCH_HALTEN_MS = 250;

export function board(ziel) {
  const wurzel = el('div', { class: 'board' });
  const auswahl = personenAuswahl();
  const mitmachen = beteiligteDialog({ board: true });
  const sperre = tabletSperre(() => zeichne());
  ziel.append(wurzel, auswahl.dialog, mitmachen.dialog, sperre.dialog);

  let alle = [];
  let nachholen = false;
  let zug = null; // laufendes Ziehen einer Karte

  const zeichne = () => {
    // Während eine Karte gezogen wird, nicht neu zeichnen (sonst verschwindet sie unter dem Finger).
    if (zug) {
      nachholen = true;
      return;
    }
    const zustand = holeZustand();
    const jetzt = new Date();
    const woche = aktuelleWoche(jetzt);
    alle = karten(zustand.aufgaben, woche.schluessel);
    feste = festeAufgaben(zustand.aufgaben);
    const erledigt = alle.filter((k) => k.status === 'erledigt').length;

    fuelle(wurzel,
      kopf(jetzt, woche, erledigt, alle, { joinZeigen: join.zeigen, sperre }),
      el('div', { class: feste.length ? 'board-spalten mit-fest' : 'board-spalten' },
        SPALTEN.map((status) => spalte(status, alle.filter((k) => k.status === status))),
        feste.length > 0 && festSpalte(feste)),
      fuss(zustand),
    );
  };
  let feste = [];

  const fehlgeschlagen = (fehler) => {
    console.error(fehler);
    // Freigabe abgelaufen (30 Minuten) oder PIN inzwischen geändert: wieder sperren.
    if (fehler && fehler.code === 'permission-denied' && brauchtPin()) {
      sperre.sperren();
      alert('Die Freigabe ist abgelaufen. Bitte die PIN neu eingeben und es noch einmal versuchen.');
      return;
    }
    alert('Das hat nicht geklappt. Bitte erneut versuchen.');
  };
  const join = joinDialog(sperre, fehlgeschlagen);
  wurzel.after(join.dialog);

  // Erledigt mit Lob für die Hauptperson (Stimmung vorher merken, dann schreiben).
  const mitLob = (k, ids, schreiben) => {
    const m = mitglied(ids[0]);
    const vorher = m && !istRoboter(m) && stimmungVon(holeZustand(), m.id);
    schreiben().catch(fehlgeschlagen);
    if (!vorher) {
      toast('✓ Erledigt');
      return;
    }
    const nachher = mitAufgabe(vorher, aufwandGewicht(k));
    toast(waschbaer(nachher.stufe, 'klein'), el('span', {}, lob(m.name, vorher, nachher)));
  };

  // Feste Aufgabe antippen: Wer hat sie erledigt? (auch als Bestätigung gegen Versehen)
  async function festAntippen(id) {
    const k = feste.find((a) => a.id === id);
    if (!k || !(await sperre.sicherstellen())) return;
    const ids = await auswahl.frage(k, 'erledigt');
    if (ids && ids.length) mitLob(k, ids, () => festErledigen(k, ids));
  }
  wurzel.addEventListener('click', (e) => {
    const karte = e.target.closest('.karte-fest');
    if (karte) festAntippen(karte.dataset.fest);
  });

  // Wer bekommt die Karte? „Übernommen“ ↔ „Erledigt“ behält alle Beteiligten, sonst die Person
  // dieses Geräts; ein Gerät ohne Person (gemeinsamer Laptop) fragt nach.
  async function ablegen(k, zielStatus) {
    if (zielStatus === k.status) return;
    if (!(await sperre.sicherstellen())) return;
    let ids = [];
    if (zielStatus !== 'offen') {
      ids = beteiligte(k);
      if (!ids.length) ids = ichBin() ? [ichBin().id] : await auswahl.frage(k, zielStatus);
      if (!ids || !ids.length) return;
    }
    if (zielStatus === 'erledigt') mitLob(k, ids, () => statusSetzen(k, zielStatus, ids));
    else statusSetzen(k, zielStatus, ids).catch(fehlgeschlagen);
  }

  // Klick (ohne Ziehen) auf eine übernommene Karte: Helfer hinzufügen oder entfernen.
  async function antippen(k) {
    if (k.status !== 'uebernommen') return;
    if (!(await sperre.sicherstellen())) return;
    const ids = await mitmachen.frage(k);
    if (ids) beteiligteSetzen(k, ids).catch(fehlgeschlagen);
  }

  // ---------- Drag & Drop mit Pointer Events ----------

  const spalteUnter = (x, y) => {
    const element = document.elementFromPoint(x, y);
    return element && element.closest('.spalte[data-status]'); // nicht die Spalte der festen Aufgaben
  };

  const zugStarten = () => {
    const rahmen = zug.karte.getBoundingClientRect();
    zug.versatz = { x: zug.startX - rahmen.left, y: zug.startY - rahmen.top };
    zug.geist = zug.karte.cloneNode(true);
    zug.geist.classList.add('zieh-geist');
    zug.geist.style.width = `${rahmen.width}px`;
    wurzel.append(zug.geist);
    zug.karte.classList.add('wird-gezogen');
    wurzel.classList.add('zieht');
    zug.aktiv = true;
    bewegeGeist(zug.startX, zug.startY);
  };

  const bewegeGeist = (x, y) => {
    zug.geist.style.transform = `translate(${x - zug.versatz.x}px, ${y - zug.versatz.y}px) rotate(2deg)`;
    const spalteEl = spalteUnter(x, y);
    wurzel.querySelectorAll('.spalte.ziel').forEach((s) => s !== spalteEl && s.classList.remove('ziel'));
    if (spalteEl && spalteEl.dataset.status !== zug.aufgabe.status) spalteEl.classList.add('ziel');
  };

  const zugBeenden = (x, y) => {
    const fertig = zug;
    zug = null;
    clearTimeout(fertig.timer);
    if (fertig.aktiv) {
      fertig.geist.remove();
      fertig.karte.classList.remove('wird-gezogen');
      wurzel.classList.remove('zieht');
      wurzel.querySelectorAll('.spalte.ziel').forEach((s) => s.classList.remove('ziel'));
      const spalteEl = x === undefined ? null : spalteUnter(x, y);
      if (spalteEl) ablegen(fertig.aufgabe, spalteEl.dataset.status);
    } else if (x !== undefined) {
      antippen(fertig.aufgabe);
    }
    if (nachholen) {
      nachholen = false;
      zeichne();
    }
  };

  wurzel.addEventListener('pointerdown', (e) => {
    const karte = e.target.closest('.karte');
    if (!karte || zug || !e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const aufgabe = alle.find((k) => k.id === karte.dataset.id);
    if (!aufgabe) return;
    zug = { karte, aufgabe, pointerId: e.pointerId, maus: e.pointerType === 'mouse', startX: e.clientX, startY: e.clientY, aktiv: false };
    if (!zug.maus) zug.timer = setTimeout(() => zug && !zug.aktiv && zugStarten(), TOUCH_HALTEN_MS);
    if (zug.maus) e.preventDefault(); // keine Textauswahl beim Ziehen
  });

  const beiBewegung = (e) => {
    if (!zug || e.pointerId !== zug.pointerId) return;
    if (!zug.aktiv) {
      if (Math.hypot(e.clientX - zug.startX, e.clientY - zug.startY) < ZIEH_SCHWELLE) return;
      if (zug.maus) zugStarten();
      else zugBeenden(); // Finger bewegt, bevor das Halten erkannt war: Seite scrollt
      return;
    }
    bewegeGeist(e.clientX, e.clientY);
  };
  const beiEnde = (e) => zug && e.pointerId === zug.pointerId && zugBeenden(e.clientX, e.clientY);
  const beiAbbruch = (e) => zug && e.pointerId === zug.pointerId && zugBeenden();
  // Während eine Karte per Touch gezogen wird, darf die Seite nicht scrollen.
  const beiTouch = (e) => zug && zug.aktiv && e.cancelable && e.preventDefault();
  const keinKontextmenue = (e) => e.target.closest('.karte') && e.preventDefault();

  window.addEventListener('pointermove', beiBewegung);
  window.addEventListener('pointerup', beiEnde);
  window.addEventListener('pointercancel', beiAbbruch);
  window.addEventListener('touchmove', beiTouch, { passive: false });
  wurzel.addEventListener('contextmenu', keinKontextmenue);

  zeichne();
  const abmelden = abonniere(zeichne);
  // Pünktlich zum Wochenwechsel umspringen, auch ohne neue Daten.
  const takt = setInterval(zeichne, 30 * 1000);
  const wachFreigeben = bildschirmWachHalten();

  return () => {
    abmelden();
    clearInterval(takt);
    window.removeEventListener('pointermove', beiBewegung);
    window.removeEventListener('pointerup', beiEnde);
    window.removeEventListener('pointercancel', beiAbbruch);
    window.removeEventListener('touchmove', beiTouch);
    wachFreigeben();
    sperre.beenden();
  };
}

// Text zählt Aufgaben („11 von 18 erledigt“), der Balken ist nach Aufwand gewichtet
// (eine große Aufgabe ist doppelt so lang wie eine kleine).
function kopf(jetzt, woche, erledigt, alle, { joinZeigen, sperre }) {
  const gesamt = alle.length;
  const summe = alle.reduce((n, k) => n + aufwandGewicht(k), 0);
  const geschafft = alle.filter((k) => k.status === 'erledigt').reduce((n, k) => n + aufwandGewicht(k), 0);
  const anteil = summe ? Math.round((geschafft / summe) * 100) : 0;
  return el(
    'header',
    { class: 'board-kopf' },
    el(
      'a',
      { class: 'board-marke', href: '#/', title: 'Zu „Meine Aufgaben“' },
      el('img', { src: 'icons/icon-192.png', alt: '', width: 64, height: 64 }),
      el('span', {}, 'Putzteufel'),
    ),
    el(
      'div',
      { class: 'board-woche' },
      el('div', { class: 'board-kw' }, `KW ${woche.kw}`),
      el('div', { class: 'board-wechsel' }, `${datumLang(jetzt)} · Wechsel ${wechselText(woche.ende)}`),
    ),
    el(
      'div',
      { class: 'board-fortschritt' },
      el('div', { class: 'board-fortschritt-text' }, el('strong', {}, String(erledigt)), ` von ${gesamt} erledigt`),
      el(
        'div',
        {
          class: 'balken',
          role: 'progressbar',
          'aria-valuemin': 0,
          'aria-valuemax': gesamt,
          'aria-valuenow': erledigt,
        },
        el('div', { class: 'balken-fuellung', style: { width: `${anteil}%` } }),
      ),
    ),
    // Gerät ohne Person: Schloss zum Ent- und Sperren (entsperrt wird auch beim ersten Verschieben).
    brauchtPin() && (sperre.istEntsperrt()
      ? el('button', { class: 'knopf board-join board-schloss offen', type: 'button', onclick: sperre.sperren }, '🔓 Sperren')
      : el('button', {
        class: 'knopf board-join board-schloss', type: 'button', title: 'Bearbeiten – PIN eingeben',
        'aria-label': 'Bearbeiten – PIN eingeben', onclick: () => sperre.sicherstellen(),
      }, '🔒')),
    (einladungsLink() || brauchtPin()) && el('button', { class: 'knopf board-join', type: 'button', onclick: joinZeigen }, 'Join'),
  );
}

// QR-Code mit dem Einladungslink, damit ein Handy beitreten kann. Ein Gerät ohne Person zeigt
// ihn nur nach der Tablet-PIN (sonst könnte jeder sein Handy koppeln).
function joinDialog(sperre, beiFehler) {
  const qr = el('div', { class: 'qr board-qr' });
  const dialog = el(
    'dialog',
    { class: 'dialog board-dialog join-dialog' },
    el('form', { method: 'dialog' },
      el('h2', {}, 'Mit dem Handy öffnen'),
      el('p', { class: 'dialog-hilfe' }, 'QR-Code mit der Handykamera scannen und „Ich bin …“ wählen.'),
      qr,
      el('div', { class: 'dialog-knoepfe' }, el('button', { class: 'knopf knopf-zweit' }, 'Schließen'))),
  );

  async function zeigen() {
    if (!(await sperre.sicherstellen())) return;
    let link = einladungsLink();
    try {
      if (!link) link = await einladungsLinkHolen();
    } catch (fehler) {
      beiFehler(fehler);
      return;
    }
    if (!link) return;
    fuelle(qr, qrCode(link));
    dialog.showModal();
  }

  return { dialog, zeigen };
}

function spalte(status, liste) {
  return el(
    'section',
    { class: `spalte spalte-${status}`, 'data-status': status },
    el('h2', { class: 'spalte-kopf' }, el('span', {}, STATUS_NAMEN[status]), el('span', { class: 'spalte-anzahl' }, String(liste.length))),
    el(
      'div',
      { class: 'spalte-liste' },
      liste.length ? liste.map(karte) : el('p', { class: 'spalte-leer' }, '—'),
    ),
  );
}

function karte(k) {
  return el(
    'article',
    { class: `karte karte-${k.status} typ-${k.typ}`, 'data-id': k.id },
    k.uebernommenVon ? avatarGruppe(beteiligte(k).map(mitglied)) : avatar(null),
    el('div', { class: 'karte-titel' }, k.titel),
    k.aufwand === 'gross' && grossMarke(),
  );
}

// Feste Aufgaben: immer da, antippen zum Abhaken; die Karte zeigt, wer sie zuletzt gemacht hat.
function festSpalte(liste) {
  return el(
    'section',
    { class: 'spalte spalte-fest' },
    el('h2', { class: 'spalte-kopf' }, el('span', {}, 'Feste Aufgaben'), el('span', { class: 'spalte-anzahl' }, String(liste.length))),
    el('div', { class: 'spalte-liste' }, liste.map((k) => {
      const wer = mitglied(k.zuletztVon);
      const wann = k.zuletztAm && typeof k.zuletztAm.toDate === 'function' ? zeitKurz(k.zuletztAm.toDate()) : 'gerade eben';
      return el(
        'article',
        { class: 'karte karte-fest', 'data-fest': k.id, title: 'Antippen, wenn erledigt' },
        avatar(wer),
        el('div', { class: 'karte-text' },
          el('div', { class: 'karte-titel' }, k.titel),
          wer && el('div', { class: 'karte-zeit' }, `${wer.name}, ${wann}`)),
        k.aufwand === 'gross' && grossMarke(),
      );
    })),
  );
}

// Legende: jede Person mit der Stimmung ihres Waschbären (Roboter ohne).
function fuss(zustand) {
  const marke = (m) => {
    const { stufe } = stimmungVon(zustand, m.id);
    return el('span', { class: 'legende-stimmung', title: `Waschbär: ${STUFEN[stufe].name}` }, STUFEN[stufe].emoji);
  };
  return el(
    'footer',
    { class: 'board-fuss' },
    el(
      'ul',
      { class: 'legende' },
      zustand.mitglieder.map((m) => el('li', {}, avatar(m), el('span', {}, m.name), !istRoboter(m) && marke(m))),
      el('li', { class: 'legende-typ typ-woche' }, el('span', {}, 'Wochenaufgabe')),
      el('li', { class: 'legende-typ typ-einmalig' }, el('span', {}, 'Einmalig')),
    ),
    zustand.offline && el('p', { class: 'board-hinweis' }, 'offline'),
  );
}

// Auswahl der Person für Geräte ohne eigene Person (gemeinsamer Laptop): ein Mitglied (auch ein
// Roboter) oder „Alle“ (alle Personen). Liefert die Liste der Beteiligten oder null.
function personenAuswahl() {
  const titel = el('h2');
  const knoepfe = el('div', { class: 'personen-wahl' });
  const dialog = el(
    'dialog',
    { class: 'dialog board-dialog' },
    el('form', { method: 'dialog' },
      titel,
      knoepfe,
      el('div', { class: 'dialog-knoepfe' }, el('button', { class: 'knopf knopf-zweit', value: '' }, 'Abbrechen'))),
  );

  function frage(k, zielStatus) {
    titel.textContent = zielStatus === 'erledigt' ? `Wer hat „${k.titel}“ erledigt?` : `Wer übernimmt „${k.titel}“?`;
    fuelle(knoepfe,
      el('button', { class: 'person-knopf', value: 'alle' },
        el('span', { class: 'avatar avatar-alle', 'aria-hidden': 'true' }, '👪'), el('span', {}, 'Alle')),
      holeZustand().mitglieder.map((m) => el(
        'button',
        { class: 'person-knopf', value: m.id },
        avatar(m), el('span', {}, m.name),
      )));
    dialog.returnValue = '';
    dialog.showModal();
    return new Promise((fertig) => {
      dialog.addEventListener('close', () => {
        const wert = dialog.returnValue;
        if (!wert) fertig(null);
        else fertig(wert === 'alle' ? personen().map((m) => m.id) : [wert]);
      }, { once: true });
    });
  }

  return { dialog, frage };
}

// Bildschirm möglichst wach halten (wirkt nur, wo der Browser die Wake-Lock-API kennt).
function bildschirmWachHalten() {
  let sperre = null;
  const anfordern = () => {
    if (!('wakeLock' in navigator) || document.visibilityState !== 'visible') return;
    navigator.wakeLock.request('screen').then((s) => { sperre = s; }).catch(() => {});
  };
  anfordern();
  document.addEventListener('visibilitychange', anfordern);
  return () => {
    document.removeEventListener('visibilitychange', anfordern);
    if (sperre) sperre.release().catch(() => {});
  };
}
