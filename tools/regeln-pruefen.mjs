// Prüft die Firestore-Regeln im lokalen Emulator – die echte Datenbank bleibt unberührt.
//
// Aufruf im Projektordner (braucht Java 21 für den Emulator):
//   npx firebase-tools@15.34.0 emulators:exec --only auth,firestore "node tools/regeln-pruefen.mjs"
//
// emulators:exec startet Auth- und Firestore-Emulator mit firestore.rules, setzt
// FIRESTORE_EMULATOR_HOST/FIREBASE_AUTH_EMULATOR_HOST und beendet beide danach wieder.

import { firebaseConfig } from '../js/config.js';

const FIRESTORE = process.env.FIRESTORE_EMULATOR_HOST;
const AUTH = process.env.FIREBASE_AUTH_EMULATOR_HOST;
if (!FIRESTORE || !AUTH) {
  console.error('Nur im Emulator: npx firebase-tools@15.34.0 emulators:exec --only auth,firestore "node tools/regeln-pruefen.mjs"');
  process.exit(2);
}

const DB = `projects/${firebaseConfig.projectId}/databases/(default)/documents`;
const BASIS = `http://${FIRESTORE}/v1/${DB}`;
const ZEICHEN = '23456789abcdefghjkmnpqrstuvwxyz';
const kennung = () => Array.from({ length: 8 }, () => ZEICHEN[Math.floor(Math.random() * ZEICHEN.length)]).join('');

// ---------- REST ----------

function wert(v) {
  if (v === null) return { nullValue: null };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return { integerValue: String(v) };
  if (typeof v === 'string') return { stringValue: v };
  if (v instanceof Date) return { timestampValue: v.toISOString() };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(wert) } };
  return { mapValue: { fields: felder(v) } };
}

const felder = (objekt) => Object.fromEntries(Object.entries(objekt).map(([k, v]) => [k, wert(v)]));

async function geraetAnmelden() {
  const antwort = await fetch(`http://${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=emulator`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ returnSecureToken: true }),
  });
  const daten = await antwort.json();
  return { uid: daten.localId, token: daten.idToken };
}

async function anfrage(geraet, methode, pfad, body) {
  const antwort = await fetch(`${BASIS}${pfad}`, {
    method: methode,
    headers: { 'Content-Type': 'application/json', ...(geraet ? { Authorization: `Bearer ${geraet.token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return antwort.status;
}

const lesen = (geraet, pfad) => anfrage(geraet, 'GET', `/${pfad}`);

// Schreibvorgänge als Batch (wie die App): [{ art: 'anlegen'|'aendern'|'setzen'|'loeschen', pfad, daten, zeit, entfernen }]
function schreiben(geraet, vorgaenge) {
  const writes = vorgaenge.map(({ art, pfad, daten = {}, zeit = [], entfernen = [] }) => {
    const name = `${DB}/${pfad}`;
    if (art === 'loeschen') return { delete: name };
    const write = { update: { name, fields: felder(daten) } };
    if (art === 'anlegen') write.currentDocument = { exists: false };
    if (art === 'aendern') {
      write.currentDocument = { exists: true };
      write.updateMask = { fieldPaths: [...Object.keys(daten), ...entfernen] };
    }
    if (zeit.length) write.updateTransforms = zeit.map((fieldPath) => ({ fieldPath, setToServerValue: 'REQUEST_TIME' }));
    return write;
  });
  return anfrage(geraet, 'POST', ':commit', { writes });
}

// ---------- Prüfungen ----------

const ergebnisse = [];

// Erlaubte Lesezugriffe auf ein (noch) fehlendes Dokument antworten mit 404.
async function erwarte(beschreibung, erlaubt, versuch, erlaubtStatus = [200]) {
  const status = await versuch();
  const ok = erlaubt ? erlaubtStatus.includes(status) : status === 403;
  ergebnisse.push(ok);
  console.log(`${ok ? '✓' : '✗'} ${erlaubt ? 'erlaubt ' : 'verboten'}  ${beschreibung}  (HTTP ${status})`);
}

const code = kennung();
const h = 'households/zuhause';
const WECHSEL = { wochentag: 0, stunde: 20, minute: 0 };
const BILD = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=';

const gruender = await geraetAnmelden();
const fremd = await geraetAnmelden();
const fernseher = await geraetAnmelden();
const handy = await geraetAnmelden();
const neues = await geraetAnmelden();
const spaet = await geraetAnmelden();

const gruendung = (geraet, haushalt, mitSperre) => [
  { art: 'anlegen', pfad: `households/${haushalt}`, zeit: ['erstelltAm'], daten: { wochenwechsel: WECHSEL, erstelltVon: geraet.uid } },
  { art: 'anlegen', pfad: `households/${haushalt}/geheim/beitritt`, daten: { code } },
  { art: 'anlegen', pfad: `households/${haushalt}/members/christoph`, daten: { name: 'Christoph', farbe: '#3b82f6', reihenfolge: 0 } },
  { art: 'anlegen', pfad: `households/${haushalt}/members/sandra`, daten: { name: 'Sandra', farbe: '#a855f7', reihenfolge: 1 } },
  { art: 'anlegen', pfad: `households/${haushalt}/devices/${geraet.uid}`, zeit: ['gekoppeltAm'], daten: { rolle: 'person', mitglied: 'christoph', name: 'Prüfung' } },
  ...(mitSperre ? [{ art: 'anlegen', pfad: 'einrichtung/abgeschlossen', zeit: ['erstelltAm'], daten: {} }] : []),
];
const beitritt = (geraet, mitCode, neueRolle = 'neu') => schreiben(geraet, [{
  art: 'anlegen', pfad: `${h}/devices/${geraet.uid}`, zeit: ['gekoppeltAm'],
  daten: { rolle: neueRolle, mitglied: null, name: 'Prüfung', code: mitCode },
}]);
const rolle = (geraet, neueRolle, mitglied = null) => schreiben(geraet, [{
  art: 'aendern', pfad: `${h}/devices/${geraet.uid}`, daten: { rolle: neueRolle, mitglied }, entfernen: ['code'],
}]);
const karte = (id, daten) => ({ art: 'aendern', pfad: `${h}/tasks/${id}`, daten });
const eintrag = (titel, erledigtVon = 'sandra') => ({
  art: 'anlegen', pfad: `${h}/log/${kennung()}`, zeit: ['zeitpunkt'], daten: { aufgabe: 'bad', titel, erledigtVon, kw: '2026-W43' },
});

console.log('Einrichtung (genau ein Haushalt „zuhause“)');
await erwarte('Einrichtungsstand lesen ohne Anmeldung', false, () => lesen(null, 'einrichtung/abgeschlossen'));
await erwarte('Einrichtungsstand lesen, noch nicht eingerichtet', true, () => lesen(fremd, 'einrichtung/abgeschlossen'), [404]);
await erwarte('Anderen Haushalt als „zuhause“ anlegen', false, () => schreiben(fremd, gruendung(fremd, 'anders', true)));
await erwarte('Zuhause ohne Einrichtungssperre anlegen', false, () => schreiben(gruender, gruendung(gruender, 'zuhause', false)));
await erwarte('Zuhause einrichten, als Person koppeln', true, () => schreiben(gruender, gruendung(gruender, 'zuhause', true)));
await erwarte('Einrichtungsstand lesen (eingerichtet)', true, () => lesen(fremd, 'einrichtung/abgeschlossen'));
await erwarte('Zuhause ein zweites Mal einrichten', false, () => schreiben(fremd, gruendung(fremd, 'zuhause', true)));
await erwarte('Zuhause ändern (Wochenwechsel)', false, () => schreiben(gruender, [{ art: 'aendern', pfad: h, daten: { wochenwechsel: { wochentag: 1, stunde: 8, minute: 0 } } }]));

console.log('\nOhne Anmeldung / fremdes Gerät');
await erwarte('Haushalt lesen ohne Anmeldung', false, () => lesen(null, h));
await erwarte('Haushalt lesen', false, () => lesen(fremd, h));
await erwarte('Alle Haushalte auflisten', false, () => lesen(fremd, 'households'));
await erwarte('Mitglieder lesen', false, () => lesen(fremd, `${h}/members`));
await erwarte('Aufgaben lesen', false, () => lesen(fremd, `${h}/tasks`));
await erwarte('Beitrittscode lesen', false, () => lesen(fremd, `${h}/geheim/beitritt`));
await erwarte('Beitreten mit falschem Code', false, () => beitritt(fremd, kennung()));
await erwarte('Beitreten ohne Code als Person', false, () => schreiben(fremd, [{
  art: 'anlegen', pfad: `${h}/devices/${fremd.uid}`, zeit: ['gekoppeltAm'], daten: { rolle: 'person', mitglied: 'christoph', name: 'x' },
}]));

console.log('\nAufgaben verwalten (Person)');
const neueKarte = (id, daten) => ({ art: 'anlegen', pfad: `${h}/tasks/${id}`, zeit: ['erstelltAm'], daten });
const OFFEN = { status: 'offen', uebernommenVon: null, statusWoche: null };
await erwarte('Wochenaufgabe anlegen', true, () => schreiben(gruender, [neueKarte('bad', { titel: 'Bad putzen', typ: 'woche', ...OFFEN })]));
await erwarte('Einmalige Aufgabe anlegen', true, () => schreiben(gruender, [neueKarte('keller', { titel: 'Keller', typ: 'einmalig', ...OFFEN })]));
await erwarte('Aufgabe mit Raum anlegen', false, () => schreiben(gruender, [neueKarte('x1', { titel: 'X', typ: 'woche', raum: 'Bad', ...OFFEN })]));
await erwarte('„Offen“ mit Person anlegen', false, () => schreiben(gruender, [neueKarte('x2', { titel: 'X', typ: 'woche', status: 'offen', uebernommenVon: 'sandra', statusWoche: null })]));
await erwarte('Aufgabe umbenennen', true, () => schreiben(gruender, [karte('bad', { titel: 'Bad & WC putzen' })]));
await erwarte('Große Aufgabe anlegen', true, () => schreiben(gruender, [neueKarte('fenster', { titel: 'Fenster', typ: 'woche', aufwand: 'gross', ...OFFEN })]));
await erwarte('Aufgabe mit unbekanntem Aufwand anlegen', false, () => schreiben(gruender, [neueKarte('x3', { titel: 'X', typ: 'woche', aufwand: 'riesig', ...OFFEN })]));
await erwarte('Aufwand einer älteren Aufgabe (ohne Feld) setzen', true, () => schreiben(gruender, [karte('bad', { aufwand: 'gross' })]));
await erwarte('Aufwand zurück auf klein', true, () => schreiben(gruender, [karte('bad', { aufwand: 'klein' })]));

console.log('\nMitglieder verwalten (Admin = Christoph)');
const neuesMitglied = (id, daten) => ({ art: 'anlegen', pfad: `${h}/members/${id}`, daten });
await erwarte('Mitglied anlegen (Person)', true, () => schreiben(gruender, [neuesMitglied('oma', { name: 'Oma', farbe: '#22c55e', art: 'person', reihenfolge: 2 })]));
await erwarte('Putzroboter anlegen', true, () => schreiben(gruender, [neuesMitglied('roboter', { name: 'Putzroboter', farbe: '#64748b', art: 'roboter', reihenfolge: 3 })]));
await erwarte('Mitglied mit unbekannter Art anlegen', false, () => schreiben(gruender, [neuesMitglied('x4', { name: 'X', farbe: '#000000', art: 'katze', reihenfolge: 4 })]));
await erwarte('Mitglied mit Zusatzfeld anlegen', false, () => schreiben(gruender, [neuesMitglied('x5', { name: 'X', farbe: '#000000', reihenfolge: 4, admin: true })]));
await erwarte('Name und Farbe eines Mitglieds ändern', true, () => schreiben(gruender, [{ art: 'aendern', pfad: `${h}/members/sandra`, daten: { name: 'Sandra', farbe: '#9333ea' } }]));
await erwarte('Art eines Mitglieds ändern', false, () => schreiben(gruender, [{ art: 'aendern', pfad: `${h}/members/oma`, daten: { art: 'roboter' } }]));
await erwarte('Reihenfolge ändern', false, () => schreiben(gruender, [{ art: 'aendern', pfad: `${h}/members/oma`, daten: { reihenfolge: 0 } }]));
await erwarte('Mitglied löschen', false, () => schreiben(gruender, [{ art: 'loeschen', pfad: `${h}/members/oma` }]));

console.log('\nHelfer');
await erwarte('Übernehmen mit Helfern', true, () => schreiben(gruender, [karte('bad', { status: 'uebernommen', uebernommenVon: 'christoph', helfer: ['sandra', 'roboter'], statusWoche: '2026-W43' })]));
await erwarte('Helfer, die keine Liste sind', false, () => schreiben(gruender, [karte('bad', { helfer: 'sandra' })]));
await erwarte('„Offen“ mit Helfern', false, () => schreiben(gruender, [karte('bad', { ...OFFEN, helfer: ['sandra'] })]));
await erwarte('Erledigt mit Helfern im Verlauf', true, () => schreiben(gruender, [
  karte('bad', { status: 'erledigt', uebernommenVon: 'christoph', helfer: ['sandra', 'roboter'], statusWoche: '2026-W43' }),
  { ...eintrag('Bad & WC putzen'), daten: { aufgabe: 'bad', titel: 'Bad & WC putzen', erledigtVon: 'christoph', helfer: ['sandra', 'roboter'], kw: '2026-W43', aufwand: 'klein' } },
]));
await erwarte('Verlaufseintrag mit Helfern, die keine Liste sind', false, () => schreiben(gruender, [
  { ...eintrag('X'), daten: { aufgabe: 'bad', titel: 'X', erledigtVon: 'christoph', helfer: 'sandra', kw: '2026-W43' } },
]));
await erwarte('Zurück nach „Offen“ ohne Helfer', true, () => schreiben(gruender, [karte('bad', { ...OFFEN, helfer: [] })]));

console.log('\nFeste Aufgaben (immer offen, „Erledigt“ = Verlaufseintrag)');
const FEST = { titel: 'Wäsche aufhängen', typ: 'fest', aufwand: 'klein', ...OFFEN };
const festErledigt = (wer, extra = {}) => [
  { ...karte('waesche', { zuletztVon: wer, ...extra }), zeit: extra.zuletztAm ? [] : ['zuletztAm'] },
  { ...eintrag('Wäsche aufhängen'), daten: { aufgabe: 'waesche', titel: 'Wäsche aufhängen', erledigtVon: wer, helfer: [], kw: '2026-W43', aufwand: 'klein' } },
];
await erwarte('Feste Aufgabe anlegen', true, () => schreiben(gruender, [neueKarte('waesche', FEST)]));
await erwarte('Feste Aufgabe mit „zuletzt“ anlegen', false, () => schreiben(gruender, [neueKarte('x8', { ...FEST, zuletztVon: 'sandra', zuletztAm: new Date() })]));
await erwarte('Feste Aufgabe übernehmen', false, () => schreiben(gruender, [karte('waesche', { status: 'uebernommen', uebernommenVon: 'christoph', statusWoche: '2026-W43' })]));
await erwarte('Feste Aufgabe mit Status-Woche', false, () => schreiben(gruender, [karte('waesche', { statusWoche: '2026-W43' })]));
await erwarte('Feste Aufgabe erledigen (Verlauf, zuletzt)', true, () => schreiben(gruender, festErledigt('christoph')));
await erwarte('Feste Aufgabe mit eigener Uhrzeit erledigen', false, () => schreiben(gruender, festErledigt('christoph', { zuletztAm: new Date('2026-01-01T00:00:00Z') })));
await erwarte('„Zuletzt“ an einer Wochenaufgabe', false, () => schreiben(gruender, [{ ...karte('bad', { zuletztVon: 'christoph' }), zeit: ['zuletztAm'] }]));

console.log('\nFernseher (Anzeige)');
await erwarte('Beitreten mit richtigem Code direkt als Anzeige', false, () => beitritt(fernseher, code, 'anzeige'));
await erwarte('Beitreten mit richtigem Code', true, () => beitritt(fernseher, code));
await erwarte('Beitrittscode lesen, solange noch „neu“', false, () => lesen(fernseher, `${h}/geheim/beitritt`));
await erwarte('Karte verschieben, solange noch „neu“', false, () => schreiben(fernseher, [karte('bad', { status: 'uebernommen', uebernommenVon: 'sandra', statusWoche: '2026-W43' })]));
await erwarte('Rolle „Anzeige“ wählen', true, () => rolle(fernseher, 'anzeige'));

console.log('\nTablet-PIN (Gerät ohne Person)');
const entsperren = (geraet, pin, extra = {}, fuer = geraet) => schreiben(geraet, [{
  art: 'setzen', pfad: `${h}/entsperrt/${fuer.uid}`, zeit: extra.seit ? [] : ['seit'], daten: { pin, ...extra },
}]);
const tabletPin = (geraet, daten) => schreiben(geraet, [{ art: 'setzen', pfad: `${h}/geheim/tablet`, daten }]);
await erwarte('Karte verschieben ohne PIN', false, () => schreiben(fernseher, [karte('bad', { status: 'uebernommen', uebernommenVon: 'sandra', statusWoche: '2026-W43' })]));
await erwarte('Verlaufseintrag ohne PIN', false, () => schreiben(fernseher, [eintrag('Bad & WC putzen')]));
await erwarte('Beitrittscode lesen ohne PIN', false, () => lesen(fernseher, `${h}/geheim/beitritt`));
await erwarte('Karte ohne PIN nach „Offen“ (aktuelle Woche)', false, () => schreiben(fernseher, [karte('bad', { ...OFFEN, helfer: [], statusWoche: '2026-W43' })]));
await schreiben(gruender, [
  karte('bad', { status: 'erledigt', uebernommenVon: 'christoph', helfer: [], statusWoche: '2026-W42' }),
  karte('keller', { status: 'uebernommen', uebernommenVon: 'christoph', helfer: [], statusWoche: '2026-W42' }),
]);
// Den Wochenwechsel zieht das nächste Handy nach; die Anzeige rechnet ihn nur aus.
await erwarte('Wochenkarte ohne PIN zurücksetzen (Wochenwechsel)', false, () => schreiben(fernseher, [karte('bad', { ...OFFEN, helfer: [] })]));
await erwarte('Einmalige Aufgabe ohne PIN zurücksetzen', false, () => schreiben(fernseher, [karte('keller', { ...OFFEN, helfer: [] })]));
await erwarte('Entsperren, bevor eine PIN festgelegt ist', false, () => entsperren(fernseher, '4711'));
await erwarte('Tablet-PIN festlegen (Anzeige)', false, () => tabletPin(fernseher, { pin: '4711' }));
await erwarte('Tablet-PIN mit Buchstaben', false, () => tabletPin(gruender, { pin: '47a1' }));
await erwarte('Tablet-PIN mit 3 Ziffern', false, () => tabletPin(gruender, { pin: '471' }));
await erwarte('Tablet-PIN mit 9 Ziffern', false, () => tabletPin(gruender, { pin: '123456789' }));
await erwarte('Tablet-PIN mit Zusatzfeld', false, () => tabletPin(gruender, { pin: '4711', hinweis: 'x' }));
await erwarte('Tablet-PIN festlegen (Admin)', true, () => tabletPin(gruender, { pin: '4711' }));
await erwarte('Tablet-PIN lesen (Admin)', true, () => lesen(gruender, `${h}/geheim/tablet`));
await erwarte('Tablet-PIN lesen (Anzeige)', false, () => lesen(fernseher, `${h}/geheim/tablet`));
await erwarte('Entsperren mit falscher PIN', false, () => entsperren(fernseher, '1234'));
await erwarte('Entsperren mit Zusatzfeld', false, () => entsperren(fernseher, '4711', { mitglied: 'sandra' }));
await erwarte('Entsperren mit eigener Uhrzeit', false, () => entsperren(fernseher, '4711', { seit: '2026-11-15' }));
await erwarte('Entsperren für ein anderes Gerät', false, () => entsperren(gruender, '4711', {}, fernseher));
await erwarte('Entsperren als Person', false, () => entsperren(gruender, '4711'));
await erwarte('Entsperren mit richtiger PIN', true, () => entsperren(fernseher, '4711'));
await erwarte('Freigabe lesen', false, () => lesen(fernseher, `${h}/entsperrt/${fernseher.uid}`));
await erwarte('Karte nach „Übernommen“ ziehen (Person gewählt)', true, () => schreiben(fernseher, [karte('bad', { status: 'uebernommen', uebernommenVon: 'sandra', statusWoche: '2026-W43' })]));
await erwarte('Karte nach „Erledigt“ ziehen mit Verlaufseintrag', true, () => schreiben(fernseher, [
  karte('bad', { status: 'erledigt', uebernommenVon: 'sandra', statusWoche: '2026-W43' }), eintrag('Bad & WC putzen'),
]));
await erwarte('Karte zurück nach „Offen“', true, () => schreiben(fernseher, [karte('bad', OFFEN)]));
await erwarte('Karte an „Alle“ (mit Helfern) übernehmen', true, () => schreiben(fernseher, [karte('bad', { status: 'uebernommen', uebernommenVon: 'christoph', helfer: ['sandra', 'oma'], statusWoche: '2026-W43' })]));
await erwarte('Karte zurück nach „Offen“ (Helfer entfernt)', true, () => schreiben(fernseher, [karte('bad', { ...OFFEN, helfer: [] })]));
await erwarte('Feste Aufgabe erledigen (entsperrt)', true, () => schreiben(fernseher, festErledigt('sandra')));
await erwarte('Feste Aufgabe umbenennen', false, () => schreiben(fernseher, [karte('waesche', { titel: 'X' })]));
await erwarte('Mitglied umbenennen', false, () => schreiben(fernseher, [{ art: 'aendern', pfad: `${h}/members/sandra`, daten: { name: 'X' } }]));
await erwarte('Karte umbenennen', false, () => schreiben(fernseher, [karte('bad', { titel: 'gehackt' })]));
await erwarte('Aufwand ändern', false, () => schreiben(fernseher, [karte('bad', { aufwand: 'gross' })]));
await erwarte('Große Karte nach „Erledigt“ mit Aufwand im Verlauf', true, () => schreiben(fernseher, [
  karte('fenster', { status: 'erledigt', uebernommenVon: 'sandra', statusWoche: '2026-W43' }),
  { ...eintrag('Fenster'), daten: { aufgabe: 'fenster', titel: 'Fenster', erledigtVon: 'sandra', kw: '2026-W43', aufwand: 'gross' } },
]));
await erwarte('Verlaufseintrag mit unbekanntem Aufwand', false, () => schreiben(fernseher, [{ ...eintrag('X'), daten: { aufgabe: 'bad', titel: 'X', erledigtVon: 'sandra', kw: 'x', aufwand: 'riesig' } }]));
await erwarte('Aufgabe anlegen', false, () => schreiben(fernseher, [neueKarte('tv', { titel: 'TV', typ: 'woche', ...OFFEN })]));
await erwarte('Aufgabe löschen', false, () => schreiben(fernseher, [{ art: 'loeschen', pfad: `${h}/tasks/keller` }]));
await erwarte('Verlaufseintrag mit Zusatzfeld', false, () => schreiben(fernseher, [{ ...eintrag('X'), daten: { aufgabe: 'bad', titel: 'X', erledigtVon: 'sandra', kw: 'x', raum: 'Bad' } }]));
await erwarte('Sich selbst zur Person machen', false, () => rolle(fernseher, 'person', 'sandra'));
await erwarte('Mitglied anlegen', false, () => schreiben(fernseher, [{ art: 'anlegen', pfad: `${h}/members/x`, daten: { name: 'X', farbe: '#000000', reihenfolge: 9 } }]));
await erwarte('Profilbild setzen', false, () => schreiben(fernseher, [{ art: 'aendern', pfad: `${h}/members/sandra`, daten: { bild: BILD } }]));
await erwarte('Beitrittscode lesen (Join-Knopf am Board, entsperrt)', true, () => lesen(fernseher, `${h}/geheim/beitritt`));
await erwarte('Beitrittscode ändern', false, () => schreiben(fernseher, [{ art: 'setzen', pfad: `${h}/geheim/beitritt`, daten: { code: kennung() } }]));
await erwarte('Anderes Gerät entfernen', false, () => schreiben(fernseher, [{ art: 'loeschen', pfad: `${h}/devices/${gruender.uid}` }]));
await erwarte('Tablet-PIN ändern (Admin)', true, () => tabletPin(gruender, { pin: '08151234' }));
await erwarte('Karte verschieben mit Freigabe der alten PIN', false, () => schreiben(fernseher, [karte('bad', { status: 'uebernommen', uebernommenVon: 'sandra', statusWoche: '2026-W43' })]));
await erwarte('Mit der neuen PIN entsperren', true, () => entsperren(fernseher, '08151234'));
await erwarte('Karte verschieben (neu entsperrt)', true, () => schreiben(fernseher, [karte('bad', { status: 'uebernommen', uebernommenVon: 'sandra', statusWoche: '2026-W43' })]));
await erwarte('Sperren (Freigabe löschen)', true, () => schreiben(fernseher, [{ art: 'loeschen', pfad: `${h}/entsperrt/${fernseher.uid}` }]));
await erwarte('Karte verschieben nach dem Sperren', false, () => schreiben(fernseher, [karte('bad', { ...OFFEN, helfer: [] })]));
await erwarte('Feste Aufgabe nach dem Sperren erledigen', false, () => schreiben(fernseher, festErledigt('sandra')));

console.log('\nZweites Handy (Person)');
await erwarte('Beitreten mit richtigem Code', true, () => beitritt(handy, code));
await erwarte('„Ich bin Sandra“ wählen', true, () => rolle(handy, 'person', 'sandra'));
await erwarte('Als Person ein nicht vorhandenes Mitglied wählen', false, () => rolle(handy, 'person', 'niemand'));
await erwarte('Als Person den Putzroboter wählen', false, () => rolle(handy, 'person', 'roboter'));
await erwarte('Mitglied anlegen (keine Admin-Rechte)', false, () => schreiben(handy, [neuesMitglied('x6', { name: 'X', farbe: '#000000', art: 'person', reihenfolge: 9 })]));
await erwarte('Anderes Mitglied umbenennen (keine Admin-Rechte)', false, () => schreiben(handy, [{ art: 'aendern', pfad: `${h}/members/christoph`, daten: { name: 'X' } }]));
await erwarte('Als Helfer übernehmen', true, () => schreiben(handy, [karte('bad', { status: 'uebernommen', uebernommenVon: 'christoph', helfer: ['sandra'], statusWoche: '2026-W43' })]));
await erwarte('Beitrittscode lesen (für den QR-Code)', true, () => lesen(handy, `${h}/geheim/beitritt`));
await erwarte('Tablet-PIN lesen (keine Admin-Rechte)', false, () => lesen(handy, `${h}/geheim/tablet`));
await erwarte('Tablet-PIN festlegen (keine Admin-Rechte)', false, () => tabletPin(handy, { pin: '0000' }));
await erwarte('Freigabe eines anderen Geräts löschen (Person)', true, () => schreiben(handy, [{ art: 'loeschen', pfad: `${h}/entsperrt/${fernseher.uid}` }]));
await erwarte('Eigenes Profilbild setzen', true, () => schreiben(handy, [{ art: 'aendern', pfad: `${h}/members/sandra`, daten: { bild: BILD } }]));
await erwarte('Profilbild einer anderen Person setzen', false, () => schreiben(handy, [{ art: 'aendern', pfad: `${h}/members/christoph`, daten: { bild: BILD } }]));
await erwarte('Profilbild, das kein JPEG ist', false, () => schreiben(handy, [{ art: 'aendern', pfad: `${h}/members/sandra`, daten: { bild: 'javascript:alert(1)' } }]));
await erwarte('Eigenen Namen ändern', false, () => schreiben(handy, [{ art: 'aendern', pfad: `${h}/members/sandra`, daten: { name: 'Sandy' } }]));
await erwarte('Übernehmen', true, () => schreiben(handy, [karte('keller', { status: 'uebernommen', uebernommenVon: 'sandra', statusWoche: '2026-W43' })]));
const logId = `pruefung-${Date.now()}`;
await erwarte('Erledigt mit Verlaufseintrag', true, () => schreiben(handy, [
  karte('keller', { status: 'erledigt', uebernommenVon: 'sandra', statusWoche: '2026-W43' }),
  { ...eintrag('Keller'), pfad: `${h}/log/${logId}` },
]));
await erwarte('Verlaufseintrag ändern', false, () => schreiben(handy, [{ art: 'aendern', pfad: `${h}/log/${logId}`, daten: { titel: 'geändert' } }]));
await erwarte('Verlaufseintrag löschen', false, () => schreiben(handy, [{ art: 'loeschen', pfad: `${h}/log/${logId}` }]));
await erwarte('Erledigte einmalige Aufgabe löschen (Wochenwechsel)', true, () => schreiben(handy, [{ art: 'loeschen', pfad: `${h}/tasks/keller` }]));
await erwarte('Haushalt löschen', false, () => schreiben(handy, [{ art: 'loeschen', pfad: h }]));

console.log('\nCode erneuern und Gerät entfernen');
await erwarte('Neues Gerät (Rolle „neu“) verschiebt Karte', false, async () => {
  await beitritt(neues, code);
  return schreiben(neues, [karte('bad', { status: 'uebernommen', uebernommenVon: 'sandra', statusWoche: '2026-W43' })]);
});
await erwarte('Gründer erneuert den Beitrittscode', true, () => schreiben(gruender, [{ art: 'setzen', pfad: `${h}/geheim/beitritt`, daten: { code: kennung() } }]));
await erwarte('Beitreten mit altem Code', false, () => beitritt(spaet, code));
await erwarte('Gründer entfernt den Fernseher', true, () => schreiben(gruender, [{ art: 'loeschen', pfad: `${h}/devices/${fernseher.uid}` }]));
await erwarte('Entfernter Fernseher verschiebt Karte', false, () => schreiben(fernseher, [karte('bad', { status: 'uebernommen', uebernommenVon: 'sandra', statusWoche: '2026-W43' })]));
await erwarte('Zweites Handy entkoppelt sich selbst', true, () => schreiben(handy, [{ art: 'loeschen', pfad: `${h}/devices/${handy.uid}` }]));
await erwarte('Gründer löscht Wochenaufgabe', true, () => schreiben(gruender, [{ art: 'loeschen', pfad: `${h}/tasks/bad` }]));

console.log('\nZweiter Haushalt „jamborek“ (komplett getrennt, Admin = Kim)');
const j = 'households/jamborek';
const kim = await geraetAnmelden();
const dani = await geraetAnmelden();
const jCode = kennung();
const jGruendung = (geraet, sperre) => [
  { art: 'anlegen', pfad: j, zeit: ['erstelltAm'], daten: { wochenwechsel: WECHSEL, erstelltVon: geraet.uid } },
  { art: 'anlegen', pfad: `${j}/geheim/beitritt`, daten: { code: jCode } },
  { art: 'anlegen', pfad: `${j}/members/kim`, daten: { name: 'Kim', farbe: '#3b82f6', reihenfolge: 0 } },
  { art: 'anlegen', pfad: `${j}/members/dani`, daten: { name: 'Dani', farbe: '#a855f7', reihenfolge: 1 } },
  { art: 'anlegen', pfad: `${j}/devices/${geraet.uid}`, zeit: ['gekoppeltAm'], daten: { rolle: 'person', mitglied: 'kim', name: 'Prüfung' } },
  ...(sperre ? [{ art: 'anlegen', pfad: `einrichtung/${sperre}`, zeit: ['erstelltAm'], daten: {} }] : []),
];
const jMitglied = (geraet, pfad, id) => schreiben(geraet, [{ art: 'anlegen', pfad: `${pfad}/members/${id}`, daten: { name: 'X', farbe: '#000000', reihenfolge: 9 } }]);
const jAufgabe = (geraet, pfad) => schreiben(geraet, [{
  art: 'anlegen', pfad: `${pfad}/tasks/${kennung()}`, zeit: ['erstelltAm'], daten: { titel: 'X', typ: 'woche', ...OFFEN },
}]);
await erwarte('Einrichtungsstand Jamborek lesen (noch nicht eingerichtet)', true, () => lesen(kim, 'einrichtung/jamborek'), [404]);
await erwarte('Jamborek ohne Einrichtungssperre anlegen', false, () => schreiben(kim, jGruendung(kim, null)));
await erwarte('Jamborek mit unbekannter Sperre anlegen', false, () => schreiben(kim, jGruendung(kim, 'irgendwas')));
await erwarte('Jamborek einrichten, Kim koppelt sich', true, () => schreiben(kim, jGruendung(kim, 'jamborek')));
await erwarte('Einrichtungsstand Jamborek lesen (eingerichtet)', true, () => lesen(dani, 'einrichtung/jamborek'));
await erwarte('Jamborek ein zweites Mal einrichten', false, () => schreiben(dani, jGruendung(dani, 'jamborek')));
await erwarte('Kim legt ein Mitglied an (Admin von Jamborek)', true, () => schreiben(kim, [{ art: 'anlegen', pfad: `${j}/members/emilia`, daten: { name: 'Emilia', farbe: '#14b8a6', reihenfolge: 2 } }]));
await erwarte('Kim legt die Tablet-PIN von Jamborek fest', true, () => schreiben(kim, [{ art: 'setzen', pfad: `${j}/geheim/tablet`, daten: { pin: '2468' } }]));
await erwarte('Kim legt eine Aufgabe in Jamborek an', true, () => jAufgabe(kim, j));

await erwarte('Zuhause liest Jamborek', false, () => lesen(gruender, j));
await erwarte('Zuhause liest Mitglieder von Jamborek', false, () => lesen(gruender, `${j}/members`));
await erwarte('Zuhause liest Aufgaben von Jamborek', false, () => lesen(gruender, `${j}/tasks`));
await erwarte('Zuhause liest den Verlauf von Jamborek', false, () => lesen(gruender, `${j}/log`));
await erwarte('Zuhause liest Geräte von Jamborek', false, () => lesen(gruender, `${j}/devices`));
await erwarte('Zuhause liest den Beitrittscode von Jamborek', false, () => lesen(gruender, `${j}/geheim/beitritt`));
await erwarte('Zuhause liest die Tablet-PIN von Jamborek', false, () => lesen(gruender, `${j}/geheim/tablet`));
await erwarte('Christoph legt ein Mitglied in Jamborek an', false, () => jMitglied(gruender, j, 'christoph2'));
await erwarte('Zuhause legt eine Aufgabe in Jamborek an', false, () => jAufgabe(gruender, j));
await erwarte('Zuhause tritt Jamborek ohne dessen Code bei', false, () => schreiben(gruender, [{
  art: 'anlegen', pfad: `${j}/devices/${gruender.uid}`, zeit: ['gekoppeltAm'], daten: { rolle: 'neu', mitglied: null, name: 'x', code },
}]));

await erwarte('Jamborek liest Zuhause', false, () => lesen(kim, h));
await erwarte('Jamborek liest Mitglieder von Zuhause', false, () => lesen(kim, `${h}/members`));
await erwarte('Jamborek liest Aufgaben von Zuhause', false, () => lesen(kim, `${h}/tasks`));
await erwarte('Jamborek liest den Beitrittscode von Zuhause', false, () => lesen(kim, `${h}/geheim/beitritt`));
await erwarte('Kim legt ein Mitglied in Zuhause an', false, () => jMitglied(kim, h, 'kim'));
await erwarte('Kim legt eine Aufgabe in Zuhause an', false, () => jAufgabe(kim, h));
await erwarte('Kim legt die Tablet-PIN von Zuhause fest', false, () => schreiben(kim, [{ art: 'setzen', pfad: `${h}/geheim/tablet`, daten: { pin: '1111' } }]));

await erwarte('Dani tritt Jamborek mit dessen Code bei', true, () => schreiben(dani, [{
  art: 'anlegen', pfad: `${j}/devices/${dani.uid}`, zeit: ['gekoppeltAm'], daten: { rolle: 'neu', mitglied: null, name: 'x', code: jCode },
}]));
await erwarte('„Ich bin Dani“ wählen', true, () => schreiben(dani, [{
  art: 'aendern', pfad: `${j}/devices/${dani.uid}`, daten: { rolle: 'person', mitglied: 'dani' }, entfernen: ['code'],
}]));
await erwarte('„Ich bin Christoph“ in Jamborek wählen', false, () => schreiben(dani, [{
  art: 'aendern', pfad: `${j}/devices/${dani.uid}`, daten: { rolle: 'person', mitglied: 'christoph' },
}]));
await erwarte('Dani legt ein Mitglied an (keine Admin-Rechte)', false, () => jMitglied(dani, j, 'x7'));
await erwarte('Dani liest Aufgaben von Jamborek', true, () => lesen(dani, `${j}/tasks`));
await erwarte('Dani liest Aufgaben von Zuhause', false, () => lesen(dani, `${h}/tasks`));

const fehler = ergebnisse.filter((ok) => !ok).length;
console.log(`\n${ergebnisse.length - fehler} von ${ergebnisse.length} Prüfungen bestanden.`);
process.exitCode = fehler ? 1 : 0;
