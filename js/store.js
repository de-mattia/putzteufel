// Datenhaltung der App: Haushalt, Mitglieder, Geräte, Beitrittscode und Aufgaben kommen
// live aus Firestore. Die Ansichten nutzen nur die exportierten Funktionen.
// Es gibt eine feste Liste getrennter Haushalte (HAUSHALTE in config.js); ein Gerät gehört zu
// genau einem davon und sieht nur dessen Daten.

import { firebase } from './firebase.js';
import { putzwoche, STANDARD_WECHSEL } from './woche.js';
import { HAUSHALTE } from './config.js';

let haushaltId = null; // Haushalt dieses Geräts, sobald es gekoppelt ist
const VERLAUF_TAGE = 14; // so weit zurück liest jedes Gerät den Verlauf (Stimmungsbarometer)
const ZEICHEN = '23456789abcdefghjkmnpqrstuvwxyz'; // ohne 0, 1, i, l, o
const CODE_LAENGE = 8; // 31^8 ≈ 8,5 · 10^11 Möglichkeiten

const zuhoerer = new Set();
let fb = null;
let beobachter = [];
let aufgabenGeladen = false; // erster Stand der Aufgaben vom Server da?
let codeBeobachtet = false;
let aufgeraeumtFuer = null; // Putzwoche, für die der Wochenwechsel schon geschrieben wurde

const zustand = {
  phase: 'laedt', // laedt | fehler | ungekoppelt | bereit
  meldung: null, // Hinweis für den Startbildschirm, z. B. „Gerät wurde entfernt“
  eingerichtet: {}, // { zuhause: true, jamborek: false } – nur für nicht gekoppelte Geräte
  uid: null,
  haushalt: null,
  geraet: null, // dieses Gerät (households/{id}/devices/{uid})
  mitglieder: [],
  geraete: [],
  code: null, // Beitrittscode – für Geräte mit Person (Anzeigen holen ihn entsperrt bei Bedarf)
  aufgaben: [],
  verlauf: [], // Verlaufseinträge der letzten VERLAUF_TAGE Tage (Stimmungsbarometer)
  verlaufGeladen: false, // Stand vom Server da (erst dann meldet sich der Waschbär)
  offline: false,
};

export const holeZustand = () => zustand;

export function abonniere(fn) {
  zuhoerer.add(fn);
  return () => zuhoerer.delete(fn);
}

function setze(felder) {
  Object.assign(zustand, felder);
  zuhoerer.forEach((fn) => fn(zustand));
}

export const aktuelleWoche = (jetzt = new Date()) =>
  putzwoche(jetzt, (zustand.haushalt && zustand.haushalt.wochenwechsel) || STANDARD_WECHSEL);

export const mitglied = (id) => zustand.mitglieder.find((m) => m.id === id) || null;

export const ichBin = () => (zustand.geraet ? mitglied(zustand.geraet.mitglied) : null);

// Roboter (z. B. der Putzroboter) arbeiten mit, haben aber kein eigenes Gerät.
export const istRoboter = (m) => Boolean(m) && m.art === 'roboter';

// Alle Familienmitglieder ohne Roboter – das sind „Alle“.
export const personen = () => zustand.mitglieder.filter((m) => !istRoboter(m));

// Der Haushalt dieses Geräts mit Name und Admin (aus HAUSHALTE) – null, solange nicht gekoppelt.
export const meinHaushalt = () => (haushaltId ? { id: haushaltId, ...HAUSHALTE[haushaltId] } : null);

// Der Admin des Haushalts (Zuhause: Christoph, Jamborek: Kim) darf Mitglieder anlegen und
// bearbeiten und die Tablet-PIN festlegen (die Regeln prüfen das ebenfalls).
export const istAdmin = () => Boolean(zustand.geraet) && zustand.geraet.rolle === 'person'
  && zustand.geraet.mitglied === HAUSHALTE[haushaltId].admin;

// ---------- Start und Live-Daten ----------

export async function starte() {
  setze({ phase: 'laedt' });
  try {
    fb = await firebase();
  } catch (fehler) {
    console.error('Firebase nicht erreichbar:', fehler);
    setze({ phase: 'fehler', meldung: 'Keine Verbindung zur Datenbank. Bitte Internet prüfen und neu laden.' });
    return;
  }
  zustand.uid = fb.uid;

  // Gekoppelt – und mit welchem Haushalt? Das eigene Gerätedokument ist nur in dem Haushalt
  // lesbar, zu dem das Gerät gehört (offline auch aus dem Cache).
  const ids = Object.keys(HAUSHALTE);
  const versuche = await Promise.allSettled(ids.map((hid) => fb.fs.getDoc(geraetRef(zustand.uid, hid))));
  const treffer = versuche.findIndex((v) => v.status === 'fulfilled' && v.value.exists());
  if (treffer >= 0) {
    haushaltId = ids[treffer];
    beobachte();
    return;
  }
  const stoerung = versuche.find((v) => v.status === 'rejected' && v.reason.code !== 'permission-denied');
  if (stoerung) {
    console.error(stoerung.reason);
    setze({ phase: 'fehler', meldung: 'Keine Verbindung zur Datenbank. Bitte Internet prüfen und neu laden.' });
    return;
  }
  setze({ phase: 'ungekoppelt', eingerichtet: await eingerichteteHaushalte() });
}

// Welche Haushalte sind schon angelegt? Die Merkdokumente darf jedes angemeldete Gerät lesen.
async function eingerichteteHaushalte() {
  const ergebnis = {};
  await Promise.all(Object.entries(HAUSHALTE).map(async ([hid, h]) => {
    try {
      ergebnis[hid] = (await fb.fs.getDoc(fb.fs.doc(fb.db, 'einrichtung', h.sperre))).exists();
    } catch (fehler) {
      console.error(fehler);
      ergebnis[hid] = true; // im Zweifel nur die Einladung anbieten
    }
  }));
  return ergebnis;
}

const haushaltRef = (hid = haushaltId) => fb.fs.doc(fb.db, 'households', hid);
const geraetRef = (uid = zustand.uid, hid = haushaltId) => fb.fs.doc(haushaltRef(hid), 'devices', uid);

function beobachte() {
  stoppeBeobachtung();
  const { fs } = fb;
  const haushalt = haushaltRef();
  Object.assign(zustand, {
    haushalt: null, geraet: null, mitglieder: [], geraete: [], code: null, aufgaben: [], verlauf: [], verlaufGeladen: false,
  });
  aufgabenGeladen = false;
  aufgeraeumtFuer = null;
  codeBeobachtet = false;

  const beiFehler = (fehler) => {
    if (fehler.code === 'permission-denied') entkoppelt('Dieses Gerät ist nicht mehr gekoppelt.');
    else console.error(fehler);
  };

  beobachter.push(fs.onSnapshot(geraetRef(), { includeMetadataChanges: true }, (snap) => {
    if (!snap.exists()) {
      // Nur der Server (nicht der Offline-Cache) entscheidet, ob das Gerät entfernt wurde.
      if (!snap.metadata.fromCache) entkoppelt('Dieses Gerät wurde entfernt.');
      return;
    }
    setze({ phase: 'bereit', meldung: null, geraet: { id: snap.id, ...snap.data() } });
    // Den Code erst abfragen, wenn die Rolle beim Server angekommen ist – sonst lehnt er ab.
    // Geräte ohne Person lesen ihn nur entsperrt, beim Tippen auf „Join“ (einladungsLinkHolen).
    const darfCode = zustand.geraet.rolle === 'person';
    if (darfCode && !codeBeobachtet && !snap.metadata.hasPendingWrites) beobachteCode(haushalt);
    wochenwechselSchreiben();
  }, beiFehler));

  beobachter.push(fs.onSnapshot(haushalt, { includeMetadataChanges: true }, (snap) => {
    setze({ haushalt: snap.exists() ? { id: snap.id, ...snap.data() } : null, offline: snap.metadata.fromCache });
  }, beiFehler));

  beobachter.push(fs.onSnapshot(fs.query(fs.collection(haushalt, 'members'), fs.orderBy('reihenfolge')), (snap) => {
    setze({ mitglieder: snap.docs.map((d) => ({ id: d.id, ...d.data() })) });
  }, beiFehler));

  beobachter.push(fs.onSnapshot(fs.collection(haushalt, 'devices'), (snap) => {
    setze({ geraete: snap.docs.map((d) => ({ id: d.id, ...d.data() })) });
  }, beiFehler));

  // Mit Metadaten, damit auch die Bestätigung „vom Server“ ankommt, wenn der Cache schon stimmte.
  beobachter.push(fs.onSnapshot(fs.collection(haushalt, 'tasks'), { includeMetadataChanges: true }, (snap) => {
    setze({ aufgaben: snap.docs.map((d) => ({ id: d.id, ...d.data() })) });
    if (!snap.metadata.fromCache) aufgabenGeladen = true;
    wochenwechselSchreiben();
  }, beiFehler));

  // Nur die neuen Verlaufseinträge, damit nicht bei jedem Start der ganze Verlauf gelesen wird.
  // Noch nicht bestätigte Zeitpunkte als Schätzung (sonst null).
  const seit = fs.Timestamp.fromMillis(Date.now() - VERLAUF_TAGE * 24 * 60 * 60 * 1000);
  beobachter.push(fs.onSnapshot(
    fs.query(fs.collection(haushalt, 'log'), fs.where('zeitpunkt', '>=', seit)),
    { includeMetadataChanges: true },
    (snap) => setze({
      verlauf: snap.docs.map((d) => d.data({ serverTimestamps: 'estimate' })),
      verlaufGeladen: zustand.verlaufGeladen || !snap.metadata.fromCache,
    }),
    beiFehler,
  ));
}

function beobachteCode(haushalt) {
  const { fs } = fb;
  codeBeobachtet = true;
  beobachter.push(fs.onSnapshot(fs.doc(haushalt, 'geheim', 'beitritt'), (snap) => {
    setze({ code: snap.exists() ? snap.data().code : null });
  }, () => {
    codeBeobachtet = false; // beim nächsten Stand des Geräts erneut versuchen
    setze({ code: null });
  }));
}

function stoppeBeobachtung() {
  beobachter.forEach((abmelden) => abmelden());
  beobachter = [];
}

function entkoppelt(meldung) {
  stoppeBeobachtung();
  haushaltId = null;
  setze({
    phase: 'ungekoppelt', meldung, eingerichtet: {}, haushalt: null, geraet: null,
    mitglieder: [], geraete: [], code: null, aufgaben: [], verlauf: [], verlaufGeladen: false,
  });
}

// ---------- Haushalt einrichten, beitreten, Geräte ----------

// Legt einen der Haushalte an (je Haushalt nur einmal möglich, dafür sorgen die Firestore-Regeln)
// und koppelt dieses Gerät als die gewählte Person.
export async function haushaltEinrichten(hid, mitgliedId) {
  const { db, fs, uid } = fb;
  const info = HAUSHALTE[hid];
  const haushalt = haushaltRef(hid);
  const batch = fs.writeBatch(db);
  batch.set(haushalt, { wochenwechsel: { ...STANDARD_WECHSEL }, erstelltAm: fs.serverTimestamp(), erstelltVon: uid });
  batch.set(fs.doc(haushalt, 'geheim', 'beitritt'), { code: zufallsCode() });
  info.mitglieder.forEach((m, i) => {
    batch.set(fs.doc(haushalt, 'members', m.id), { name: m.name, farbe: m.farbe, reihenfolge: i });
  });
  batch.set(fs.doc(haushalt, 'devices', uid), {
    rolle: 'person', mitglied: mitgliedId, name: geraeteName(), gekoppeltAm: fs.serverTimestamp(),
  });
  batch.set(fs.doc(db, 'einrichtung', info.sperre), { erstelltAm: fs.serverTimestamp() });
  await batch.commit();
  haushaltId = hid;
  beobachte();
}

// Schritt 1 des Beitritts: Gerät mit Code anlegen (Rolle „neu“). Danach „Ich bin …“ wählen.
// Der Code nennt den Haushalt nicht; die Regeln lassen den Beitritt nur dort zu, wo er stimmt.
// Also der Reihe nach probieren – in einem fremden Haushalt wird der Versuch einfach abgelehnt.
export async function beitreten(code) {
  const { fs } = fb;
  let abgelehnt = null;
  for (const hid of Object.keys(HAUSHALTE)) {
    try {
      await fs.setDoc(geraetRef(zustand.uid, hid), {
        rolle: 'neu', mitglied: null, name: geraeteName(), gekoppeltAm: fs.serverTimestamp(), code,
      });
      haushaltId = hid;
      beobachte();
      return;
    } catch (fehler) {
      if (fehler.code !== 'permission-denied') throw fehler;
      abgelehnt = fehler;
    }
  }
  throw abgelehnt;
}

// Schritt 2: rolle 'person' mit Mitglied oder 'anzeige'. Entfernt den Code aus dem Gerät.
export function rolleWaehlen(rolle, mitgliedId = null) {
  return fb.fs.updateDoc(geraetRef(), { rolle, mitglied: mitgliedId, code: fb.fs.deleteField() });
}

// Profilbild der eigenen Person (die Regeln erlauben nur das eigene).
export function profilbildSetzen(bild) {
  return fb.fs.updateDoc(fb.fs.doc(haushaltRef(), 'members', zustand.geraet.mitglied), { bild });
}

// ---------- Mitglieder verwalten (nur Admin) ----------

// Neues Mitglied ans Ende der Reihe; art 'person' (koppelt ein eigenes Handy) oder 'roboter'.
export function mitgliedAnlegen({ name, farbe, art }) {
  const reihenfolge = zustand.mitglieder.reduce((n, m) => Math.max(n, Number(m.reihenfolge) || 0), -1) + 1;
  return fb.fs.addDoc(fb.fs.collection(haushaltRef(), 'members'), { name, farbe, art, reihenfolge });
}

export const mitgliedAendern = (id, { name, farbe }) =>
  fb.fs.updateDoc(fb.fs.doc(haushaltRef(), 'members', id), { name, farbe });

export async function geraetEntfernen(uid) {
  if (uid === zustand.uid) return entkoppeln();
  return fb.fs.deleteDoc(geraetRef(uid));
}

export async function entkoppeln() {
  stoppeBeobachtung();
  await fb.fs.deleteDoc(geraetRef());
  entkoppelt(null);
}

export function codeErneuern() {
  return fb.fs.setDoc(fb.fs.doc(haushaltRef(), 'geheim', 'beitritt'), { code: zufallsCode() });
}

// ---------- Einladung ----------

const linkZu = (code) => `${location.origin}${location.pathname}#/beitreten?c=${code}`;

export function einladungsLink() {
  return zustand.code ? linkZu(zustand.code) : null;
}

// Für Geräte ohne Person (nur entsperrt erlaubt): Code einmal frisch vom Server lesen.
export async function einladungsLinkHolen() {
  if (zustand.code) return linkZu(zustand.code);
  const snap = await fb.fs.getDoc(fb.fs.doc(haushaltRef(), 'geheim', 'beitritt'));
  return snap.exists() ? linkZu(snap.data().code) : null;
}

// Zum Abtippen (z. B. am Fernseher): 8 Zeichen in zwei Vierergruppen, z. B. „K3M9-X2QA“.
export function einladungsCode() {
  return zustand.code ? zustand.code.toUpperCase().match(/.{4}/g).join('-') : null;
}

// Liest einen eingegebenen Einladungscode oder einen eingefügten Einladungslink.
export function leseEinladung(text) {
  const eingabe = String(text || '').trim();
  const link = eingabe.match(/[?&]c=([^&#\s]+)/);
  const code = (link ? link[1] : eingabe).toLowerCase().replace(/[^0-9a-z]/g, '');
  return code.length === CODE_LAENGE && [...code].every((z) => ZEICHEN.includes(z)) ? code : null;
}

// ---------- Aufgaben ----------

const aufgabenRef = () => fb.fs.collection(haushaltRef(), 'tasks');
const aufgabeRef = (id) => fb.fs.doc(aufgabenRef(), id);

// Aufwand: 'klein' oder 'gross'. Ältere Aufgaben ohne das Feld gelten als 'klein'.
export const istGross = (aufgabe) => aufgabe.aufwand === 'gross';

// Gewicht für Fortschrittsbalken und Statistik: eine große Aufgabe zählt doppelt.
export const aufwandGewicht = (aufgabe) => (istGross(aufgabe) ? 2 : 1);

// Verlauf (alle Erledigt-Einträge) live beobachten – nur solange Statistik oder Rückblick offen sind.
// Zweites Argument: Stand vom Server (nicht nur aus dem Cache des Geräts).
export function beobachteVerlauf(beiDaten) {
  return fb.fs.onSnapshot(fb.fs.collection(haushaltRef(), 'log'), { includeMetadataChanges: true }, (snap) => {
    beiDaten(snap.docs.map((d) => d.data()), !snap.metadata.fromCache);
  }, (fehler) => console.error(fehler));
}

export function aufgabeAnlegen(titel, typ, aufwand = 'klein') {
  return fb.fs.addDoc(aufgabenRef(), {
    titel, typ, aufwand, status: 'offen', uebernommenVon: null, statusWoche: null, erstelltAm: fb.fs.serverTimestamp(),
  });
}

export const aufgabeUmbenennen = (id, titel) => fb.fs.updateDoc(aufgabeRef(id), { titel });

export const aufwandSetzen = (id, aufwand) => fb.fs.updateDoc(aufgabeRef(id), { aufwand });

export const aufgabeLoeschen = (id) => fb.fs.deleteDoc(aufgabeRef(id));

// Alle, die an einer Karte arbeiten: die Hauptperson (uebernommenVon) zuerst, dann die Helfer.
export const beteiligte = (aufgabe) => (aufgabe.uebernommenVon
  ? [aufgabe.uebernommenVon, ...(aufgabe.helfer || []).filter((id) => id !== aufgabe.uebernommenVon)]
  : []);

// Neuer Status einer Karte mit allen Beteiligten (die erste ID ist die Hauptperson, der Rest
// sind Helfer). „Offen“ entfernt alle. Wer „Erledigt“ setzt, schreibt im selben Batch einen
// Verlaufseintrag – mit den Helfern, damit sie in der Statistik mitzählen.
export function statusSetzen(aufgabe, status, ids = []) {
  const { db, fs } = fb;
  const woche = aktuelleWoche().schluessel;
  const [haupt = null, ...helfer] = status === 'offen' ? [] : [...new Set(ids)];
  const batch = fs.writeBatch(db);
  batch.update(aufgabeRef(aufgabe.id), { status, uebernommenVon: haupt, helfer, statusWoche: woche });
  if (status === 'erledigt') {
    batch.set(fs.doc(fs.collection(haushaltRef(), 'log')), {
      aufgabe: aufgabe.id, titel: aufgabe.titel, erledigtVon: haupt, helfer, zeitpunkt: fs.serverTimestamp(), kw: woche,
      aufwand: istGross(aufgabe) ? 'gross' : 'klein',
    });
  }
  return batch.commit();
}

export const uebernehmen = (aufgabe, mitgliedId) => statusSetzen(aufgabe, 'uebernommen', [mitgliedId]);

// Feste Aufgabe erledigt: Verlaufseintrag und „zuletzt“ an der Karte – die Karte selbst bleibt
// offen und kann jederzeit wieder abgehakt werden. Die erste ID ist die Hauptperson.
export function festErledigen(aufgabe, ids) {
  const { db, fs } = fb;
  const [haupt, ...helfer] = [...new Set(ids)];
  const batch = fs.writeBatch(db);
  batch.update(aufgabeRef(aufgabe.id), { zuletztVon: haupt, zuletztAm: fs.serverTimestamp() });
  batch.set(fs.doc(fs.collection(haushaltRef(), 'log')), {
    aufgabe: aufgabe.id, titel: aufgabe.titel, erledigtVon: haupt, helfer, zeitpunkt: fs.serverTimestamp(),
    kw: aktuelleWoche().schluessel, aufwand: istGross(aufgabe) ? 'gross' : 'klein',
  });
  return batch.commit();
}

// Erledigt behält alle Beteiligten; eine offene Karte erledigt die Person allein.
export const erledigen = (aufgabe, mitgliedId) =>
  statusSetzen(aufgabe, 'erledigt', aufgabe.uebernommenVon ? beteiligte(aufgabe) : [mitgliedId]);

// „Zurück“: Nur diese Person steigt aus. Bleiben andere Personen dabei, behalten sie die
// Karte (die erste wird Hauptperson); sonst wird sie wieder offen.
export function zurueckgeben(aufgabe, mitgliedId) {
  const rest = beteiligte(aufgabe).filter((id) => id !== mitgliedId);
  if (!rest.some((id) => !istRoboter(mitglied(id)))) return statusSetzen(aufgabe, 'offen');
  return beteiligteSetzen(aufgabe, rest);
}

// Wer macht mit? Setzt die Beteiligten einer übernommenen Karte. Hauptperson bleibt, wer es
// schon war; sonst die erste Person der Auswahl. Ein Roboter ist nur dann Hauptperson, wenn keine
// Person mitmacht. Leere Auswahl → die Karte ist wieder offen.
export function beteiligteSetzen(aufgabe, ids) {
  const auswahl = [...new Set(ids)];
  if (!auswahl.length) return statusSetzen(aufgabe, 'offen');
  const menschen = auswahl.filter((id) => !istRoboter(mitglied(id)));
  const kandidaten = menschen.length ? menschen : auswahl;
  const haupt = kandidaten.includes(aufgabe.uebernommenVon) ? aufgabe.uebernommenVon : kandidaten[0];
  return statusSetzen(aufgabe, 'uebernommen', [haupt, ...auswahl.filter((id) => id !== haupt)]);
}

// Wochenwechsel physisch nachziehen (die Anzeige rechnet ohnehin schon richtig): veraltete
// Wochenkarten zurück auf „Offen“, erledigte einmalige Aufgaben aus Vorwochen löschen.
// Das übernimmt das nächste Gerät mit Person (Geräte ohne Person dürfen ohne Tablet-PIN
// nichts ändern). Je Karte eine Transaktion, damit zwei Geräte sich nicht in die Quere kommen.
function wochenwechselSchreiben() {
  const rolle = zustand.geraet && zustand.geraet.rolle;
  if (!aufgabenGeladen || rolle !== 'person') return;
  const woche = aktuelleWoche().schluessel;
  if (aufgeraeumtFuer === woche) return;
  aufgeraeumtFuer = woche;

  const { db, fs } = fb;
  const veraltet = (a) => a.statusWoche && a.statusWoche !== woche;
  zustand.aufgaben.filter(veraltet).forEach((a) => {
    const zuruecksetzen = a.typ === 'woche' && a.status !== 'offen';
    const loeschen = a.typ === 'einmalig' && a.status === 'erledigt';
    if (!zuruecksetzen && !loeschen) return;
    fs.runTransaction(db, async (t) => {
      const snap = await t.get(aufgabeRef(a.id));
      if (!snap.exists() || !veraltet(snap.data())) return;
      if (zuruecksetzen) t.update(snap.ref, { status: 'offen', uebernommenVon: null, helfer: [], statusWoche: null });
      else t.delete(snap.ref);
    }).catch((fehler) => console.warn('Wochenwechsel nicht geschrieben:', fehler));
  });
}

// ---------- Tablet-PIN (Geräte ohne Person) ----------

// Ein Gerät ohne Person (Tablet, gemeinsamer Laptop, Fernseher) bearbeitet das Board erst nach
// Eingabe der Tablet-PIN. Geprüft wird sie von den Firestore-Regeln: Die Freigabe
// households/zuhause/entsperrt/{uid} entsteht nur mit der richtigen PIN und gilt höchstens
// 30 Minuten; eine neue PIN macht alle Freigaben ungültig.
export const brauchtPin = () => Boolean(zustand.geraet) && zustand.geraet.rolle === 'anzeige';

const freigabeRef = () => fb.fs.doc(haushaltRef(), 'entsperrt', zustand.uid);
const tabletPinRef = () => fb.fs.doc(haushaltRef(), 'geheim', 'tablet');

// true = PIN richtig, false = falsch (oder noch keine PIN festgelegt); wirft ohne Verbindung.
export async function tabletEntsperren(pin) {
  const schreiben = fb.fs.setDoc(freigabeRef(), { pin, seit: fb.fs.serverTimestamp() });
  try {
    await Promise.race([schreiben, new Promise((_, nein) => {
      setTimeout(() => nein(Object.assign(new Error('Zeitüberschreitung'), { code: 'unavailable' })), 8000);
    })]);
    return true;
  } catch (fehler) {
    if (fehler.code === 'permission-denied') return false;
    throw fehler;
  }
}

export const tabletSperren = () => fb.fs.deleteDoc(freigabeRef()).catch((fehler) => console.warn(fehler));

// Nur der Admin: PIN festlegen und sehen, ob eine festgelegt ist.
export const tabletPinSetzen = (pin) => fb.fs.setDoc(tabletPinRef(), { pin });

export function beobachteTabletPin(beiDaten) {
  return fb.fs.onSnapshot(tabletPinRef(), (snap) => beiDaten(snap.exists()), (fehler) => console.error(fehler));
}

// ---------- Hilfen ----------

function zufallsCode() {
  const zahlen = crypto.getRandomValues(new Uint8Array(32));
  let code = '';
  for (const z of zahlen) {
    if (z < 248) code += ZEICHEN[z % ZEICHEN.length]; // 248 = 8 × 31, gleichverteilt
    if (code.length === CODE_LAENGE) return code;
  }
  return zufallsCode();
}

function geraeteName() {
  const ua = navigator.userAgent;
  if (/AFT|Silk/i.test(ua)) return 'Fire TV';
  if (/Android/i.test(ua)) return 'Android-Gerät';
  if (/iPhone|iPad/i.test(ua)) return 'iPhone/iPad';
  if (/Windows/i.test(ua)) return 'Windows-PC';
  if (/Macintosh/i.test(ua)) return 'Mac';
  return 'Browser';
}
