# Putzteufel – Plan und Entscheidungen

Familien-Putzplan als Kanban-Board. Diese Datei ist der **technische Plan** (Architektur, Datenmodell, Phasen,
offene Punkte) und wird mit jeder Phase fortgeschrieben. **Alle Vorgaben von Christoph und alle
Designentscheidungen mit Begründung** stehen in [ENTSCHEIDUNGEN.md](ENTSCHEIDUNGEN.md).

> **Grundsatz (seit 2026-10-22): Die Features bleiben minimal.** Gebaut wird nur, was ausdrücklich verlangt ist –
> „Neue Ideen kommen dann sicher später von alleine.“ Was beim Arbeiten überflüssig wirkt, wird als Vorschlag
> genannt, nicht eigenmächtig entfernt.

## Ziel und Rahmen

- Putzplan für die Familie als Kanban-Board mit den Spalten **Offen / Übernommen / Erledigt**.
- **Progressive Web App (PWA)**, Oberfläche und Dokumentation auf **Deutsch**.
- **Kostenlos** betrieben (GitHub Pages + Firebase Spark-Tarif).
- **Nutzer:** Christoph (Auftraggeber, GitHub-Konto `de-mattia`), Sandra, Moira, Paula, Laura –
  alle mit Android-Handys, Installation über Chrome („Zum Startbildschirm hinzufügen“ / „App installieren“).
- **Fernseher:** Fire-TV-Stick mit Silk-Browser, 1920×1080, gekoppelt als „Anzeige“ – **nur anschauen, keine
  Bedienung**; das Board läuft dort ohne Eingriff live.
- **Bedienung des Boards:** mit der Maus, z. B. am Laptop (mit Person oder als gemeinsamer Laptop ohne Person),
  und per Finger am **Tablet** (Gerät ohne Person, Quer- oder Hochformat). Geräte ohne Person brauchen dafür die
  **Tablet-PIN** (v0.9.0).

## Architektur

| Thema | Entscheidung |
| --- | --- |
| App | Statisches HTML/CSS/JavaScript mit ES-Modulen, **kein Build-Schritt** |
| Hosting | **GitHub Pages** aus dem **öffentlichen** Repo `de-mattia/putzteufel`, Zweig `main`, Wurzelordner |
| Adresse | `https://de-mattia.github.io/putzteufel/` |
| Pfade | Alle Pfade **relativ** (die Seite liegt unter `/putzteufel/`), **Hash-Routing** (`#/…`), weil GitHub Pages keine Server-Umleitungen kann |
| Offline | Service Worker `sw.js` mit **versioniertem App-Shell-Cache** (`putzteufel-vX.Y.Z`), Strategie „Netz zuerst, nach 4 s bzw. offline aus dem Cache“ |
| Updates | `CACHE_VERSION` in `sw.js` und `APP_VERSION` in `js/config.js` bei jeder Veröffentlichung erhöhen. Geöffnete Seiten prüfen stündlich auf einen neuen Service Worker und laden dann einmal neu – so aktualisiert sich auch der Fernseher von selbst |
| Datenbank | **Firebase Firestore** im kostenlosen **Spark-Tarif**: Echtzeit-Listener, Offline-Cache (`persistentLocalCache` mit mehreren Tabs) |
| Firebase SDK | Per CDN (`https://www.gstatic.com/firebasejs/12.19.0/…`) mit **fest gepinnter Version** `12.19.0`, eingetragen in `js/config.js`. Der Service Worker speichert die SDK-Dateien („Cache zuerst“), damit die App auch offline startet |
| Nicht genutzt | **Keine Cloud Functions, kein Firebase Storage** – beides gibt es nur im kostenpflichtigen Blaze-Tarif |
| Konfiguration | `js/config.js` (`firebaseConfig`, `FIREBASE_SDK_VERSION`). Die Web-Konfiguration ist kein Geheimnis und darf ins öffentliche Repo; geschützt wird über die Firestore-Regeln |
| Regeln | `firestore.rules` (mit `firebase.json`, `.firebaserc`), einspielen: `npx firebase-tools@15.34.0 deploy --only firestore:rules` |
| Testen | Nur im **Firebase-Emulator** (braucht Java 21): Regeln mit `npx firebase-tools@15.34.0 emulators:exec --only auth,firestore "node tools/regeln-pruefen.mjs"`; die App unter `localhost`/`127.0.0.1` spricht automatisch mit dem Emulator (`npx firebase-tools@15.34.0 emulators:start --only auth,firestore`). Die echte Datenbank bleibt dabei unberührt |

### Firebase-Projekt (Phase 0, eingerichtet von Christoph)

| Was | Wert |
| --- | --- |
| Projekt-ID | **`putzteufel-b6e23`** (Spark-Tarif) |
| Firestore | Edition Standard, Standort **europe-west3 (Frankfurt)**, Produktionsmodus – ohne eigene Regeln ist alles gesperrt (Lesen ohne Anmeldung → 403 `PERMISSION_DENIED`) |
| Authentication | Anbieter **„Anonym“** aktiv, `de-mattia.github.io` bei den autorisierten Domains |
| Web-App | `putzteufel-web`, ohne Firebase Hosting (Hosting bleibt GitHub Pages) |

### Ordnerstruktur

```
index.html              Einstieg, Navigation
manifest.webmanifest    PWA-Manifest (Name, Icons, display: standalone, relative start_url/scope)
sw.js                   Service Worker (App-Shell-Cache, Firebase SDK)
firestore.rules         Firestore-Sicherheitsregeln (+ firebase.json, .firebaserc)
css/app.css             Alle Stile (Handy hell/dunkel nach System, Board immer dunkel)
js/app.js               Start: Router mit Zugangsregeln je Gerät, Service-Worker-Registrierung
js/router.js            Hash-Router (#/pfad?param=wert)
js/config.js            App-Version, Firebase-Konfiguration und SDK-Version
js/firebase.js          Lädt das SDK, anonyme Anmeldung, Firestore mit Offline-Cache (lokal: Emulator)
js/store.js             Datenzugriff: Haushalt, Mitglieder, Geräte, Aufgaben, Verlauf live aus Firestore
js/woche.js             Putzwoche, Kalenderwoche, effektiver Status
js/ui.js                DOM-Helfer (el, fuelle), Avatar, Aufwand-Marke/-Umschalter, Formatierung
js/bildausschnitt.js    Dialog zum Zuschneiden des Profilbilds (verschieben, zoomen)
js/beteiligte.js        Dialog „Wer macht mit?“ (Helfer, „Alle“, Roboter)
js/mitglied-dialog.js   Dialog für den Admin: Mitglied anlegen (Person/Roboter), Name und Farbe ändern
js/rueckblick.js        Jahresrückblick: Auswertung des Verlaufs je Person und Jahr
js/vendor/uqr.js        QR-Code-Erzeugung (uqr 0.1.3, MIT, unveränderte Kopie)
js/ansichten/*.js       Ansichten: meine, board, einstellungen, statistik, rueckblick, start, beitreten, status
icons/                  App-Icons, erzeugt aus putzteufel-icon-quelle.webp mit tools/make_icons.py
tools/                  make_icons.py, regeln-pruefen.mjs
docs/                   PLAN.md (diese Datei), ENTSCHEIDUNGEN.md
CLAUDE.md               Arbeitsregeln für Claude-Sitzungen
```

## Anmeldung, Haushalte und Kopplung

- **Kein Google-Login, kein Passwort.** Jedes Gerät meldet sich **anonym** bei Firebase Authentication an
  (eigene `uid` je Gerät/Browser). Ob und wo es gekoppelt ist, erkennt die App beim Start am eigenen
  Gerätedokument `households/{hid}/devices/{uid}` – sie fragt alle bekannten Haushalte gleichzeitig ab, lesbar ist
  es nur dort, wo es existiert. Kein `localStorage`.
- **Feste Liste getrennter Haushalte** (seit v0.10.0, `HAUSHALTE` in `js/config.js`, gespiegelt in
  `haushaltAdmin()`/`einrichtungsSperre()` der Regeln):

  | ID | Name | Admin | Mitglieder beim Einrichten | Sperre | Einrichtung über |
  | --- | --- | --- | --- | --- | --- |
  | `zuhause` | Zuhause | `christoph` | Christoph, Sandra, Moira, Paula, Laura | `einrichtung/abgeschlossen` | `#/start` |
  | `jamborek` | Jamborek | `kim` | Kim, Dani, Emilia, Leonie | `einrichtung/jamborek` | `#/start?h=jamborek` |

  Ein Gerät gehört zu genau einem Haushalt; alle Regeln prüfen das Gerät im jeweiligen Haushalt, also sieht
  Zuhause nichts von Jamborek und umgekehrt. Weitere Haushalte: Eintrag in beiden Listen, Regeln einspielen.
- **Einrichten:** Solange ein Haushalt nicht eingerichtet ist (die Startseite liest sein Merkdokument in
  `einrichtung/`), bietet die Startseite **„<Name> einrichten“** mit „Wer bist du?“ an – für Zuhause ohne Zusatz,
  für Jamborek nur mit `?h=jamborek`. Das erste Gerät legt dann in **einem Batch** den Haushalt, seine Mitglieder,
  den Beitrittscode, sein Gerät als Person und das Merkdokument an. Danach zeigt die Startseite nur noch „Ich wurde
  eingeladen“, und die Regeln verbieten jede weitere Einrichtung dieses Haushalts.
- **Einladen** (Einstellungen bzw. „Join“ am Board; an Anzeigen nur mit Tablet-PIN): QR-Code mit dem Link
  `…/putzteufel/#/beitreten?c=<code>` (der Teil nach `#` geht nicht an den Server), ein Link-Knopf und der
  **Einladungscode** zum Abtippen am Fernseher: **8 Zeichen** in zwei Vierergruppen, z. B. `K3M9-X2QA`, aus
  `23456789abcdefghjkmnpqrstuvwxyz` (31⁸ ≈ 8,5 · 10¹¹ Möglichkeiten – Durchprobieren über Firestore ist aussichtslos).
  „**Code erneuern**“ macht alte Einladungen ungültig.
- **Beitritt in zwei Schritten:**
  1. Das Gerät legt `devices/{uid}` mit `rolle: 'neu'` und dem Code an. Die Regel vergleicht den Code per `get()`
     mit `households/{id}/geheim/beitritt` – für das Gerät selbst ist dieses Dokument nicht lesbar. Der Code
     nennt den Haushalt nicht: Die App probiert ihn der Reihe nach in jedem Haushalt, die Regeln lassen ihn nur
     dort zu, wo er stimmt.
  2. „**Ich bin …**“ (`rolle: 'person'`, `mitglied`) oder „**Anzeige oder Tablet**“ (`rolle: 'anzeige'`). Dabei wird der Code aus
     dem Gerätedokument entfernt. Aus „anzeige“ kann ein Gerät nicht selbst „person“ werden.
- **Rollen:** `person` liest und schreibt alles außer Mitgliedern; `anzeige` (Fernseher, Tablet, gemeinsamer Laptop)
  liest und darf – nur **mit Tablet-PIN** (v0.9.0) – Karten verschieben (nur `status`, `uebernommenVon`, `helfer`,
  `statusWoche`), Verlaufseinträge anlegen und den Beitrittscode lesen; `neu` liest nur. **Admin** ist das Mitglied
  `christoph` (`adminMitglied()` in den Regeln, `ADMIN_MITGLIED` in `js/config.js`): Nur seine Geräte legen Mitglieder
  an, ändern Name und Farbe und legen die Tablet-PIN fest.
  Personen dürfen den Beitrittscode lesen (QR-Code in den Einstellungen), ändern dürfen ihn nur Personen. Den Code
  fragt ein Personen-Gerät erst ab, wenn seine Rolle beim Server bestätigt ist; eine Anzeige liest ihn erst beim
  Tippen auf „Join“ nach der PIN.
- **Tablet-Modus** (v0.9.0, `js/tablet-sperre.js`): Ein Gerät ohne Person fragt vor jeder Änderung am Board (Karte
  ablegen, „Wer macht mit?“) und vor dem Join-QR-Code nach der **Tablet-PIN** (Ziffernblock, auch Tastatur). Die
  App schreibt dazu `entsperrt/{uid}` mit der eingegebenen PIN; die Regel lässt das nur zu, wenn sie mit
  `geheim/tablet` übereinstimmt – das ist die PIN-Prüfung. Karten-, Verlaufs- und Code-Zugriffe der Anzeige prüfen,
  dass die Freigabe zur aktuellen PIN passt und höchstens 30 Minuten alt ist. Die App sperrt nach 2 Minuten ohne
  Berührung, wenn die Seite in den Hintergrund geht oder auf „🔓 Sperren“ (löscht die Freigabe). Nach 5 falschen
  Versuchen 30 Sekunden Pause (nur in der App).
- **Geräte:** Liste in den Einstellungen; Personen-Geräte können jedes Gerät entfernen, jedes Gerät kann sich
  selbst entkoppeln. Ein entferntes Gerät verliert sofort den Zugriff und zeigt wieder die Startseite.
- **Zugang je Gerät** (`js/app.js`): nicht gekoppelt → Startseite (nur „Ich wurde eingeladen“) bzw. Beitritt;
  Rolle `neu` → „Wer bist du?“; Rolle `anzeige` → immer das Board, ohne Navigation; `person` → alle Ansichten.

## Datenmodell (Firestore)

```
einrichtung/{sperre}                                von jedem angemeldeten Gerät lesbar; sperrt weitere Einrichtung
                                                    (Zuhause: „abgeschlossen“, Jamborek: „jamborek“)
  erstelltAm

households/{hid}                                   „zuhause“ oder „jamborek“ (feste IDs, Name nur in config.js)
  wochenwechsel { wochentag: 0, stunde: 20, minute: 0 } (fest), erstelltAm, erstelltVon (uid)

households/{haushaltId}/members/{mitgliedId}        Mitglied, ID z. B. "christoph" (neue: automatische ID)
  name, farbe ("#rrggbb"), reihenfolge, einstellungen { … },
  art ("person" | "roboter"; fehlt = "person"; nur beim Anlegen, ab v0.8.0),
  bild (optional: "data:image/jpeg;base64,…", 128×128, ≤ 100 000 Zeichen; nur die Person selbst darf es setzen)
  Anlegen sowie Name/Farbe ändern: nur der Admin. Löschen: niemand.

households/{haushaltId}/devices/{uid}               Gerät
  rolle ("person" | "anzeige" | "neu"), mitglied (mitgliedId | null), name (z. B. "Android-Gerät"),
  gekoppeltAm, code (nur während des Beitritts)

households/{haushaltId}/tasks/{aufgabeId}           Aufgabe = Karte (Titel, Person, Aufwand)
  titel, typ ("woche" | "einmalig" | "fest" ab v0.12.0), aufwand ("klein" | "gross"; fehlt bei älteren Aufgaben = "klein"),
  status ("offen" | "uebernommen" | "erledigt"),
  uebernommenVon (mitgliedId der Hauptperson; null genau dann, wenn "offen"),
  helfer ([mitgliedId, …] weitere Beteiligte; bei "offen" leer; fehlt bei älteren Aufgaben; ab v0.8.0),
  statusWoche ("2026-W43" – Putzwoche, in der der Status gesetzt wurde, oder null), erstelltAm,
  zuletztVon, zuletztAm (nur feste Aufgaben: wer sie zuletzt erledigt hat; Serverzeit; ab v0.12.0)

households/{haushaltId}/log/{eintragId}             Verlauf – nur anhängen
  aufgabe (aufgabeId), titel, erledigtVon (mitgliedId der Hauptperson), zeitpunkt, kw ("2026-W43"),
  aufwand ("klein" | "gross"; ab v0.6.0, ältere Einträge ohne),
  helfer ([mitgliedId, …]; ab v0.8.0, ältere Einträge ohne) – zählen in der Statistik voll mit

households/{haushaltId}/geheim/beitritt             für Außenstehende nicht lesbar
  code (8 Zeichen)

households/{haushaltId}/geheim/tablet               Tablet-PIN (ab v0.9.0); lesen und schreiben nur der Admin
  pin ("4711" – 4 bis 8 Ziffern)

households/{haushaltId}/entsperrt/{uid}             Freigabe eines Geräts ohne Person (ab v0.9.0); nicht lesbar
  pin, seit (Serverzeit)                            entsteht nur mit der richtigen PIN; löschen = sperren
```

- Feste Aufgaben (v0.12.0): immer offen, „Erledigt“ = Verlaufseintrag + `zuletztVon/zuletztAm`; Handy-Abschnitt
  „Feste Aufgaben“, am Board vierte Spalte (antippen → „Wer hat … erledigt?“).
- Stimmungsbarometer (v0.12.0, `js/stimmung.js`): je Person aus dem Verlauf der letzten 14 Tage (eigener Listener mit
  `where('zeitpunkt', '>=', …)`), Halbwertszeit 2 Tage; Karte auf „Aufgaben“, Tagesfenster, Lob nach dem Erledigen,
  Gesichter in der Board-Legende. Eigene Waschbär-Bilder ab v0.13.0 (`icons/waschbaer-0.webp` … `-4.webp`, aus
  Christophs Blatt `icons/waschbaer-quelle.png` geschnitten mit `tools/waschbaer_schneiden.py`).
- Jahresrückblick (v0.14.0, `js/rueckblick.js` rechnet, `js/ansichten/rueckblick.js` zeigt die Story): Dezember und
  Januar Hinweis auf „Aufgaben“, `#/rueckblick` liest wie die Statistik den ganzen `log` und wertet das Jahr für
  die eigene Person aus (D20h).
- Statistik (`#/statistik`): Wochenreport der letzten Putzwoche (wer nichts gemacht hat, wer wie viel, was liegen
  geblieben ist – v0.11.0), dazu „Diese Woche“ und „Insgesamt“; alles aus `log` und `tasks` berechnet.
- Der `log` ist die Grundlage für die Statistik. Regeln: nur `create` (Person oder entsperrte Anzeige), kein
  `update`/`delete`.
- Sortierung der Karten: nach Titel.
- Profilbild (v0.4.0, Bildausschnitt seit v0.6.0): Am Handy den eigenen Avatar antippen, Foto wählen, im
  **Bildausschnitt** verschieben und vergrößern (Finger, Schieberegler, zwei Finger), „Übernehmen“; der Browser
  verkleinert auf **128×128** und speichert es als JPEG-Data-URL im eigenen Member-Dokument (kein Firebase Storage).
- Aufwand (v0.6.0): Aufgaben sind klein oder groß; sichtbar ist nur „groß“ als dezente Marke. Der Aufwand steht
  auch im Verlaufseintrag beim Erledigen.
- Helfer und „Alle“ (v0.8.0): „Wer macht mit?“ setzt die Beteiligten einer übernommenen Karte; „Alle“ wählt alle
  Personen (ohne Roboter). Hauptperson bleibt, wer es war; sonst die erste Person der Auswahl; ein Roboter nur, wenn
  keine Person beteiligt ist. Leere Auswahl → Karte wieder offen. „Zurück“ nimmt nur die eigene Person heraus.
- Roboter (v0.8.0): Mitglied mit `art: "roboter"`, ohne Gerät; 🤖 statt Initiale; Karten mit einem Roboter als
  Hauptperson stehen am Handy bei allen unter „Roboter“.

## Wochenkarten und Wochenwechsel

- **Jede Wochenaufgabe ist genau eine dauerhafte Karte** – keine Karte pro Woche, keine Vorlagen-Sammlung.
- Der **Wochenwechsel** ist fest **Sonntag 20:00** (`households/{id}.wochenwechsel`; in der App weder einstellbar
  noch in den Einstellungen angezeigt).
- Zum Wechsel springt jede Wochenkarte wieder auf **„Offen“** und verliert Person und Helfer.
- **Effektiver Status – berechnet die Anzeige selbst** (`js/woche.js`, `effektiv()`):
  - Wochenaufgabe mit `statusWoche` ≠ aktuelle Putzwoche → gilt als „Offen“ ohne Person.
  - So springt der Fernseher **pünktlich** um, ohne neu zu laden und ohne dass jemand schreibt.
    Das Board rechnet dafür alle 30 Sekunden neu.
- **Physisches Zurücksetzen:** Das nächste **Personen-Gerät**, das die App lädt, setzt veraltete Wochenkarten je
  Karte per **Transaktion** auf „Offen“ (`uebernommenVon` und `statusWoche` → null, `helfer` → []) und löscht
  erledigte einmalige Aufgaben aus Vorwochen (der Verlauf behält sie). Anzeigen schreiben das seit v0.9.0 nicht mehr
  (ohne PIN dürfen sie nichts ändern); sie rechnen den Wechsel nur aus.
- Jeder Wechsel nach **„Erledigt“** (Knopf am Handy oder Ziehen am Board) schreibt im selben Batch einen
  **`log`-Eintrag**.
- **Einmalige Aufgaben** bleiben, bis sie erledigt sind (auch über den Wochenwechsel, auch wenn sie
  übernommen sind). **Erledigte** einmalige Aufgaben verschwinden beim nächsten Wochenwechsel aus „Erledigt“.
- **Putzwoche → Kalenderwoche:** Eine Putzwoche (z. B. So 20:00 bis So 20:00) bekommt die ISO-KW, in der ihre
  Mitte liegt. Bei Sonntag 20:00 ist das die folgende Montag–Sonntag-Woche. Schlüssel: `JJJJ-Www`.

## Ansichten

| Route | Für | Inhalt |
| --- | --- | --- |
| `#/board` | Fernseher (nur anschauen), Laptop/Browser (Maus) | Dunkel, große Schrift, Spalten **Offen / Übernommen / Erledigt**. Karte = **Titel + Avatar** der Person (Profilbild oder Initiale im Farbkreis, Roboter 🤖; Helfer kleiner daneben), **Streifen links in der Typ-Farbe** (Wochenaufgabe graublau, einmalig gelb; Legende unten). Kopfzeile mit **KW**, Datum, Zeitpunkt des Wechsels, **Fortschritt** (Text zählt Aufgaben, Balken nach Aufwand: groß zählt doppelt) und Knopf **„Join“** (QR-Code mit dem Einladungslink zum Scannen mit dem Handy); unten Legende der Personen. **Drag & Drop mit der Maus** (Pointer Events; Touch nach 250 ms Halten geht nebenbei): Gerät mit Person → diese Person übernimmt/erledigt; Gerät ohne Person (gemeinsamer Laptop) → Auswahl der Avatare oder „Alle“, wenn die Karte noch niemandem gehört; Übernommen ↔ Erledigt behält alle Beteiligten; nach Offen werden sie entfernt. **Klick auf eine übernommene Karte** → „Wer macht mit?“. Skaliert mit der Bildschirmgröße (1920×1080 → 20 px Grundschrift). Jede Spalte ist ein Raster mit so vielen Zeilen, wie passen (10 bei 1080p); darüber hinaus entsteht von selbst eine weitere, gleich breite Kartenspalte – ca. 20 Karten in einer Spalte bleiben so vollständig sichtbar. Wake-Lock, wo unterstützt |
| `#/` | Handy | **„Meine Aufgaben“**: Gruß mit Avatar (antippen = Profilbild wählen), **„Bei mir“** (auch als Helfer; ✓ Erledigt / Zurück / 👥 „Wer macht mit?“), **„Roboter“** (nur wenn ein Roboter etwas übernommen hat; ✓ Erledigt / 👥) und **„Offen“** (Übernehmen) als schlichte Listen, Zeilen mit Streifen in der Typ-Farbe. **Plus-Knopf** für eine einmalige Aufgabe (nur Titel) |
| `#/statistik` | Handy | Je Mitglied (auch Roboter) „Diese Woche“ und „Insgesamt“: Anzahl erledigt (davon groß) und Balken nach Aufwandspunkten (groß = 2, klein = 1), aus dem Verlauf; Helfer zählen voll mit |
| `#/einstellungen` | Handy | **Wochenaufgaben** (✎ umbenennen, ✕ löschen, Hinzufügen), **Handy einladen** (QR-Code, Einladungscode, ein Knopf „Link teilen“ bzw. „Link kopieren“, Code erneuern), **Mitglieder** (Admin: antippen = Name/Farbe ändern, „Neu“ = Person oder Roboter anlegen), **Geräte** (entfernen/entkoppeln), Versionsangabe |
| `#/start` | neue Geräte | Solange der Haushalt (Zuhause bzw. mit `?h=jamborek` Jamborek) nicht eingerichtet ist: „<Name> einrichten“ mit „Wer bist du?“. Danach nur „Ich wurde eingeladen“ mit Feld für den Einladungscode |
| `#/beitreten` | neue Geräte | Koppelt per Einladung und fragt „Wer bist du?“ bzw. „Anzeige“ |

Unten gibt es am Handy eine Navigation: Aufgaben, Board, Statistik, Einstellungen. Auf großen Querformat-Bildschirmen ist sie im
Board ausgeblendet (der Schriftzug „Putzteufel“ führt zurück).

## Phasen

| Phase | Inhalt | Stand |
| --- | --- | --- |
| 0 – Einrichtung | Firebase-Projekt anlegen (durch Christoph), Web-App registrieren, Firestore und anonyme Anmeldung einschalten | **erledigt** (`putzteufel-b6e23`) |
| 1 – Gerüst | Statische PWA, Router mit drei Ansichten, Manifest, Service Worker, Icons, Platzhalter-Daten, GitHub Pages | **erledigt** |
| 2 – Daten & Kopplung | Firebase SDK einbinden, anonyme Anmeldung, Haushalt anlegen, Einladung per Link/QR/Code, „Ich bin …“, Fernseher als Anzeige, Geräteliste, Code erneuern, Firestore-Regeln, ein einziger Haushalt (seit v0.10.0 zwei getrennte: Zuhause, Jamborek) | **erledigt** |
| 3 – Aufgabenlogik | Aufgaben in Firestore (nur Titel), Übernehmen/Zurückgeben/Erledigt in Echtzeit, Wochenreset per Transaktion, `log`-Einträge, einmalige Aufgaben, **interaktives Board mit Drag & Drop**, Wochenaufgaben in den Einstellungen verwalten, Demo- und Test-Code entfernt, Regeln im Emulator geprüft (49 Prüfungen) | **umgesetzt** (v0.3.0) |
| 4 – Ansichten | Nur noch, was Christoph ausdrücklich verlangt (Grundsatz: minimal). Bisher: Aufwand, Bildausschnitt, Statistik (v0.6–0.7); Helfer, „Alle“, Putzroboter, Admin für Mitglieder (v0.8.0); Tablet-Modus mit PIN (v0.9.0); zweiter Haushalt Jamborek (v0.10.0, 151 Regelprüfungen); Wochenreport in der Statistik (v0.11.0); feste Aufgaben und Stimmungsbarometer (v0.12.0, 161 Regelprüfungen); eigene Waschbär-Bilder (v0.13.0); Jahresrückblick als Story (v0.14.0) | laufend |
| 5 – Inbetriebnahme | Echte Aufgaben und Mitglieder anlegen, alle Handys und den Fernseher koppeln, Alltagstest | geplant |

## Später (bewusst nicht jetzt)

- Punkte / Aufwand je Aufgabe
- Weitere Rhythmen (z. B. alle zwei Wochen, monatlich)
- Push-Erinnerungen
- Rotation (Aufgaben reihum verteilen)

## Offene Punkte

- **API-Schlüssel einschränken (empfohlen):** In der Google Cloud Console (APIs & Dienste → Anmeldedaten) den
  Browser-Schlüssel des Projekts auf die Websites `https://de-mattia.github.io/*` und `http://localhost:8137/*`
  beschränken. Die Daten schützen weiterhin die Firestore-Regeln; das erschwert nur fremde Nutzung des Schlüssels.

- **Testdaten:** Getestet wird nur noch im Emulator. In der echten Datenbank liegen keine Testdaten mehr; übrig
  sind nur anonyme Test-Konten aus Phase 2 unter Authentication → Nutzer (harmlos).
- **Gelöschter Browserspeicher:** Löscht jemand die Website-Daten, ist die anonyme Anmeldung weg – das Gerät
  muss neu eingeladen werden; das alte Gerät in der Liste entfernen.
- **Bildschirmschoner am Fire TV:** Die Wake-Lock-API verhindert ihn vermutlich nicht. Ggf. in den
  Fire-TV-Einstellungen (Anzeige & Töne → Bildschirmschoner) abschalten.
