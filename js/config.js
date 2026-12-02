// Zentrale Einstellungen der App.

// Bei jeder Veröffentlichung zusammen mit CACHE_VERSION in sw.js erhöhen.
export const APP_VERSION = '0.13.0';

// Firebase-Konfiguration der Web-App „putzteufel-web“ im Projekt putzteufel-b6e23.
//
// Die Werte stammen aus der Firebase-Konsole (Projekteinstellungen → Allgemein →
// „Meine Apps“ → Web-App). Sie sind kein Geheimnis und dürfen ins öffentliche Repo:
// Geschützt werden die Daten ausschließlich über die Firestore-Sicherheitsregeln.
export const firebaseConfig = {
  apiKey: 'AIzaSyCTdTIMdo2SUBadLgCM4KqRAWl9iAQyJ90',
  authDomain: 'putzteufel-b6e23.firebaseapp.com',
  projectId: 'putzteufel-b6e23',
  storageBucket: 'putzteufel-b6e23.firebasestorage.app',
  messagingSenderId: '760228148425',
  appId: '1:760228148425:web:00b97fce9ed77a34084918',
};

// Das Firebase JS SDK wird per CDN mit fest gepinnter Version geladen
// (https://www.gstatic.com/firebasejs/<VERSION>/…). Nur bewusst anheben.
export const FIREBASE_SDK_VERSION = '12.19.0';

// Die Haushalte – komplett getrennt: Ein Gerät gehört zu genau einem Haushalt und sieht nur
// dessen Daten. Muss zu haushaltAdmin() und einrichtungsSperre() in firestore.rules passen –
// geschützt wird dort.
//   name:       wird beim Einrichten und in den Einstellungen angezeigt
//   admin:      Mitglied, das Mitglieder anlegt, Name und Farbe ändert und die Tablet-PIN festlegt
//   sperre:     Merkdokument einrichtung/<sperre>, das eine zweite Einrichtung verhindert
//               (Zuhause hat aus der Zeit mit nur einem Haushalt „abgeschlossen“)
//   mitglieder: werden beim Einrichten angelegt
// Eingerichtet wird über #/start?h=<id> (Zuhause auch ohne Angabe), nur einmal je Haushalt.
export const HAUSHALTE = {
  zuhause: {
    name: 'Zuhause',
    admin: 'christoph',
    sperre: 'abgeschlossen',
    mitglieder: [
      { id: 'christoph', name: 'Christoph', farbe: '#3b82f6' },
      { id: 'sandra', name: 'Sandra', farbe: '#a855f7' },
      { id: 'moira', name: 'Moira', farbe: '#14b8a6' },
      { id: 'paula', name: 'Paula', farbe: '#f59e0b' },
      { id: 'laura', name: 'Laura', farbe: '#ec4899' },
    ],
  },
  jamborek: {
    name: 'Jamborek',
    admin: 'kim',
    sperre: 'jamborek',
    mitglieder: [
      { id: 'kim', name: 'Kim', farbe: '#3b82f6' },
      { id: 'dani', name: 'Dani', farbe: '#a855f7' },
      { id: 'emilia', name: 'Emilia', farbe: '#14b8a6' },
      { id: 'leonie', name: 'Leonie', farbe: '#f59e0b' },
    ],
  },
};

// Eigene Waschbär-Bilder fürs Stimmungsbarometer: icons/waschbaer-0.webp (sauer) … -4.webp
// (begeistert), geschnitten mit tools/waschbaer_schneiden.py; stehen auch in APP_SHELL in sw.js.
export const WASCHBAER_BILDER = true;

// Haushalt der Startseite ohne ?h=… (Einrichtung).
export const STANDARD_HAUSHALT = 'zuhause';

export const firebaseBereit = () => firebaseConfig !== null && FIREBASE_SDK_VERSION !== null;
