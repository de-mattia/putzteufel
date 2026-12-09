# Putzteufel – Vorgaben und Designentscheidungen

Diese Datei sammelt **alle Vorgaben von Christoph** (Auftraggeber) und **alle Designentscheidungen** mit
Begründung. Technische Einzelheiten (Datenmodell, Phasen, offene Punkte) stehen in [PLAN.md](PLAN.md).

> **Regel für alle künftigen Arbeiten:** Jede neue Anweisung von Christoph wird mit Datum in das
> [Vorgaben-Protokoll](#1-vorgaben-protokoll) eingetragen, und betroffene Entscheidungen in Abschnitt 2 werden
> in derselben Änderung angepasst. Ältere Einträge werden nicht gelöscht, sondern als „ersetzt durch …“ markiert.

## 1. Vorgaben-Protokoll

### 2026-10-21 – Ausgangsauftrag (über die Planungssitzung)

| # | Vorgabe |
| --- | --- |
| V1 | Familien-Putzplan-App **„Putzteufel“** als **Kanban-Board**, **Progressive Web App**, **kostenlos** betrieben. |
| V2 | Sprache der Oberfläche und der Doku: **Deutsch**. |
| V3 | Nutzer: **Christoph** (Auftraggeber, GitHub `de-mattia`), **Sandra, Moira, Paula, Laura** – alle mit **Android**, Installation über **Chrome**. |
| V4 | Das Board läuft zusätzlich auf dem **Fernseher** (Fire-TV-Stick, **Silk-Browser**, 1920×1080), **nur Anzeige, keine Bedienung**. |
| V5 | Statische App aus HTML/CSS/JavaScript (ES-Module), **kein Build-Schritt**, Hosting auf **GitHub Pages** aus einem **öffentlichen** Repo `putzteufel`; alle Pfade relativ, Hash-Routing. |
| V6 | Datenbank: **Firebase Firestore** im kostenlosen **Spark-Tarif** (Echtzeit, Offline-Cache), SDK per CDN mit **fest gepinnter Version**. **Keine Cloud Functions, kein Firebase Storage.** |
| V7 | Anmeldung: **kein Google-Login, kein Passwort**. Jedes Gerät meldet sich **anonym** an und wird per **Einladungslink/QR-Code mit Code** gekoppelt („**Ich bin …**“). Der Fernseher wird als **„Anzeige“** gekoppelt. Regeln lassen nur gekoppelte Geräte zu; der Beitritt prüft den Code per `get()` auf ein **nicht lesbares Secret-Dokument**. |
| V8 | Datenmodell: `households/{id}` mit `members`, `devices`, `tasks`, `log` (Verlauf nur anhängen). |
| V9 | **Wochenkarten:** Jede Wochenaufgabe ist **genau eine dauerhafte Karte**. Zum Wochenwechsel **Sonntag 20:00** (änderbar) springt sie auf „Offen“ und verliert die Person. Die Anzeige berechnet den effektiven Status selbst; das Zurücksetzen schreibt das nächste Handy per Transaktion. Jeder Klick auf „Erledigt“ schreibt einen `log`-Eintrag. |
| V10 | **Einmalige Aufgaben** bleiben, bis sie erledigt sind; erledigte verschwinden beim nächsten Wochenwechsel. |
| V11 | Ansichten: `#/board` (TV: dunkel, große Schrift, Offen/Übernommen/Erledigt, Initiale im Farbkreis, KW, „11 von 18 erledigt“), `#/` „Meine Aufgaben“ (Bei mir mit ✓ Erledigt/Zurückgeben, Noch offen mit Übernehmen, Plus-Knopf), `#/einstellungen` (Wochenaufgaben, Mitglieder, Einladungs-QR, Geräte, Reset-Zeitpunkt). |
| V12 | Profilbild (später): auf ca. **128×128** verkleinern, als **Base64** im Member-Dokument. |
| V13 | Später, nicht jetzt: Statistik, Punkte/Aufwand, weitere Rhythmen, Push-Erinnerungen, Rotation. |
| V14 | Commits enden mit `Co-Authored-By: Claude …`. Nichts unter `D:\Michi` ablegen. |

### 2026-10-21 – im Verlauf von Phase 1 und 2

| # | Vorgabe |
| --- | --- |
| V15 | Phase 0 erledigt: Firebase-Projekt **`putzteufel-b6e23`** (Firestore europe-west3, anonyme Anmeldung, Web-App `putzteufel-web`). Die Web-Konfiguration darf ins öffentliche Repo. |
| V16 | GitHub meldet den Firebase-API-Schlüssel als „Secret“ → siehe Entscheidung D6. |
| V17 | Go für **Phase 2** (Datenbank-Anbindung und Kopplung der Geräte). |
| V18 | **Eigenes App-Icon** von Christoph: Waschbär mit Teufelshörnern, Sprühflasche und Tuch, Schriftzug „Putzteufel“ (Datei `icons/putzteufel-original.png`). Ersetzt das zuvor generierte Icon. *(ersetzt durch V41/V42)* |
| V19 | „Es reicht mir, **einen einzigen Haushalt** zu haben.“ *(erweitert durch V51)* |
| V20 | Eine Markdown-Datei mit **allen Designentscheidungen**, insbesondere Christophs Vorgaben, anlegen und **alle künftigen Anweisungen** dort eintragen (diese Datei). |
| V21 | Die drei Test-Haushalte aus der Entwicklung (`avwg98`, `uh6erm`, `c489xw`) löschen – erledigt am 2026-10-21. |
| V22 | Phase 3 (echte Aufgaben, live auf allen Geräten) **noch nicht** beginnen – Christoph testet zuerst Phase 2 und gibt dann das Go. *(erledigt durch V23)* |

### 2026-10-22 – nach Christophs Test von Phase 2 (über die Planungssitzung)

| # | Vorgabe |
| --- | --- |
| V23 | **Go für Phase 3**: Aufgaben in Firestore, Wochenkarten mit Status-Woche und Reset Sonntag 20:00 (effektiver Status in der Anzeige, Zurücksetzen per Transaktion beim nächsten Laden), einmalige Aufgaben bleiben bis erledigt, jeder Wechsel nach „Erledigt“ schreibt einen Verlaufseintrag, alles in Echtzeit auf allen Geräten. |
| V24 | **Grundsatz: Features bleiben minimal.** Nichts einbauen, was nicht ausdrücklich verlangt ist („Neue Ideen kommen dann sicher später von alleine“). Was überflüssig wirkt, als Vorschlag nennen statt selbst entfernen. |
| V25 | **Keine Tags mehr:** kein Raum (Datenfeld, Eingabe, Vorschläge, Sortierung), keine „einmalig“-Marke, kein Zusatz „Wochenaufgabe“. Eine Karte zeigt nur **Titel und Person**. *(ersetzt den Raum aus V8/V11)* |
| V26 | **Keine Mehrfach-Haushalte im Code:** keine Test-Haushalte, kein Wechsel zwischen Haushalten. Der Pfad `households/{id}` darf bleiben. *(präzisiert V19; zweiter fester Haushalt durch V51 – Test-Haushalte und Wechsel gibt es weiterhin nicht)* |
| V27 | **Interaktives Board:** Mauszeiger sichtbar; Karten per **Drag & Drop** (Pointer Events, Maus und Touch) in andere Spalten schieben. Gerät mit Person → diese Person übernimmt/erledigt; Gerät ohne Person (Fernseher) → beim Ablegen in „Übernommen“/„Erledigt“ Auswahl der fünf Avatare, sofern die Karte noch niemandem gehört; „Übernommen“ → „Erledigt“ behält die Person; zurück nach „Offen“ entfernt die Person. Die Rolle „Anzeige“ darf dafür Aufgaben ändern und Verlaufseinträge anlegen. *(ersetzt „nur Anzeige, keine Bedienung“ aus V4)* |
| V28 | **Vorgezogen:** minimale Verwaltung der Wochenaufgaben in den Einstellungen – anlegen, umbenennen, löschen. Christoph trägt seine Liste selbst ein; keine Startliste, keine Demo-Daten mehr. |
| V29 | **Testen** ohne Test-Haushalte, z. B. mit dem Firestore-Emulator. Am echten Haushalt nur nach Absprache mit Christoph und mit klar markierten Testkarten, die danach wieder entfernt werden. |
| V30 | **Ergänzung zu V27:** Am Fernseher wird nicht geklickt – das Board wird dort nur angeschaut und muss ohne jede Bedienung sauber und live laufen. Bedient wird das Board mit der **Maus**, z. B. am Laptop. Kein Aufwand für die Fire-TV-Fernbedienung; Touch darf nebenbei funktionieren, wenn es nichts extra kostet. Die Personenauswahl beim Ablegen gibt es nur für Geräte ohne Person (z. B. ein gemeinsamer Laptop); ein Laptop mit Person verschiebt ohne Nachfrage für diese Person. |

### 2026-10-22 – direkt von Christoph

| # | Vorgabe |
| --- | --- |
| V31 | „Bau auf der Übersichtsseite einen Button **Join** ein; wenn man den klickt, kommt ein **QR-Code**, mit dem ich das Ding im Handy öffnen kann.“ |
| V32 | „Jetzt hätte ich die **Handy-App** gerne noch ein bisschen **cleaner und übersichtlicher**.“ |
| V33 | GitHub-Warnung zum Firebase-API-Schlüssel als „Won't fix“ schließen – erledigt am 2026-10-22. |
| V34 | „Ja, die vorgeschlagenen Extras sollen alle raus: Erledigt-diese-Woche-Liste und Fortschrittsbalken am Handy, doppelter Teilen/Kopieren-Link, angezeigter Wochenwechsel, App-Block, Gerätezahl, Uhr am Board, Kompaktstufen.“ (über die Planungssitzung) – Präzisiert: ein Link-Knopf bleibt (teilt, sonst kopiert); KW und Fortschritt im Board-Kopf bleiben; der Wochenwechsel bleibt fest auf Sonntag 20:00, nur seine Anzeige in den Einstellungen entfällt; ohne Kompaktstufen müssen bei normaler Kartenzahl (ca. 20) am Fernseher alle Karten sichtbar bleiben. |
| V35 | „Eine **Farbe für Wochenaufgaben** und eine **andere Farbe für einmalige Aufgaben**.“ |
| V36 | „Das **eigene Profilbild** wäre schon nice.“ (Ausbaustufe „Mein Profil“ aus V12) |

### 2026-11-07 – Einrichtung vereinfachen (über die Planungssitzung)

| # | Vorgabe |
| --- | --- |
| V37 | *(Haushaltszahl erweitert durch V51)* „Mach das ganze noch einfacher – es gibt nur genau einen Haushalt, nämlich **Zuhause**.“ Umsetzung: fester Haushalt „Zuhause“ ohne Namensfeld; Einrichtung direkt auf der Startseite, solange „Zuhause“ noch nicht angelegt ist (kein Sonderlink `?einrichten=1`); kürzerer Einladungscode ohne Haushalts-ID, aber sicher gegen Durchprobieren; falschen Hinweis „Namen und Farben lassen sich später anpassen“ entfernen. *(präzisiert V19/V26)* |
| V38 | Den alten Haushalt `cj9qs5` (am 2026-10-21 mit der alten Version angelegt) samt Unterdaten und das alte Sperrdokument `einrichtung/abgeschlossen` endgültig löschen, damit „Zuhause“ frisch eingerichtet werden kann – erledigt am 2026-11-07. |

### 2026-11-08 – nach den ersten echten Daten (über die Planungssitzung)

| # | Vorgabe |
| --- | --- |
| V39 | „Für die Aufgaben einen **Aufwandslevel: klein/groß**.“ Für Wochen- und einmalige Aufgaben; wählbar beim Anlegen und änderbar, wo Aufgaben bearbeitet werden; dezent sichtbar auf Board und Handy (nicht mit Typ- oder Personenfarben verwechselbar); beim Erledigen in den Verlauf schreiben (für eine spätere Statistik, die jetzt nicht gebaut wird). Rückwärtskompatibel: bestehende Aufgaben ohne Aufwand gelten als „klein“; nichts löschen oder umschreiben. |
| V40 | „Beim Foto auswählen einen **Bereichswähler** einbauen.“ Nach der Fotoauswahl ein quadratischer Ausschnitt zum Verschieben (Finger) und Vergrößern (Schieberegler oder zwei Finger); erst dann speichern; Ergebnis weiter 128 × 128; ohne schwere Bibliothek. |

### 2026-11-08 – neues App-Icon (über die Planungssitzung)

| # | Vorgabe |
| --- | --- |
| V41 | „Nimm dieses Bild als App-Icon.“ – Quelle `icons/putzteufel-icon-quelle.webp` (Waschbärkopf mit roten Teufelshörnern im roten Kreis, ohne Schriftzug). Alle Größen daraus; Maskable-Varianten ohne abgeschnittenen Kopf und ohne weiße Ecken; Logo auf Start- und Beitrittsseite tauschen; Quelldatei im Repo behalten. *(ersetzt V18)* |
| V42 | „Wirf das andere Icon komplett weg, auch beim Laden der Seite.“ – alte Quelle `icons/putzteufel-original.png` und nicht mehr gebrauchte Dateien entfernen, keine Verweise übrig lassen; Startbildschirm der installierten App (Manifest-Icon und `background_color`) auf das neue Icon abstimmen. |

### 2026-11-08 – direkt von Christoph

| # | Vorgabe |
| --- | --- |
| V43 | „Du könntest auch den **Fortschrittsbalken** so machen, dass die **Länge der Aufgaben dem Aufwand** entspricht.“ |
| V44 | „Ich hätte auch gerne noch eine **Statistik-Seite**, wo man sehen kann, wie viel jeder Einzelne gemacht hat.“ |

### 2026-11-15 – direkt von Christoph

| # | Vorgabe |
| --- | --- |
| V45 | „Die Möglichkeit, eine **Aufgabe an Alle zuzuweisen**, und dann kann das jeder ausführen.“ Auf Rückfrage: **„Alle machen sie zusammen“** – eine Person übernimmt und tippt bei den Helfern auf „Alle“; jeder darf sie abhaken, alle bekommen die Credits. |
| V46 | „Es gibt noch einen weiteren Arbeiter bei uns, nämlich den **Putzroboter**. Den würde ich auch gerne erfassen.“ |
| V47 | „Mach es am besten so, dass man grundsätzlich, wenn man eine Aufgabe übernommen hat, **weitere Personen als Helfer hinzufügen** kann, die dann auch die **Credits der Aufgabe mitbekommen**.“ Helfer bekommen die **vollen** Credits (Rückfrage unbeantwortet → Vorschlag von Claude übernommen). |
| V48 | „Gib mir (Christoph) **Admin-Rechte**, dass ich auch **neue Familienmitglieder anlegen** und **editieren** kann.“ |
| V49 | Ein eigenes Cloud-Environment „putzteufel“ für Claude-Sitzungen (Firebase-SDK von `www.gstatic.com` erreichbar, Firebase-CLI und Firestore-Emulator per Setup-Skript) – eingerichtet am 2026-11-15. |
| V50 | „Noch ein weiteres Feature: **Tablet-Modus**. Für die, die nicht immer ans Handy können, eine Seite, wo man das **Board auch bearbeiten** kann **auf dem Tablet**. Hier muss man noch eine **PIN** eingeben, damit nicht einfach jeder das machen kann.“ Umsetzung (Vorschlag von Claude, D14b): **eine** Familien-PIN, die Christoph festlegt; gilt für alle Geräte ohne Person (Tablet, gemeinsamer Laptop) und schützt auch den Join-QR-Code. |

### 2026-11-27 – direkt von Christoph

| # | Vorgabe |
| --- | --- |
| V51 | „Es gibt einen **zweiten Haushalt**, bau einfach noch den Haushalt **Jamborek** mit **Kim, Dani, Emilia und Leonie**, **Kim ist Admin** – **komplett getrennter Haushalt**, wir können nicht bei ihnen zugreifen.“ Umsetzung siehe D8a. |
| V52 | „Ich hätte auch gerne in der **Statistik einen Report**, so dass man sieht, **wer letzte Woche nichts gemacht** hat und **wer wie viel** gemacht hat und **welche Aufgaben liegen geblieben** sind.“ |

### 2026-11-29 – direkt von Christoph

| # | Vorgabe |
| --- | --- |
| V53 | „Ein bisschen mehr **Gamification**: ein **Stimmungsbarometer**, das **steigt, wenn man was tut**, und **sinkt, wenn man länger nichts mehr tut**. In regelmäßigen Abständen **gutes Feedback** bzw. **schlechtes Feedback**, wenn man länger nichts getan hat. Vielleicht generiere ich dafür noch **Waschbären, die freundlich oder unfreundlich schauen**.“ Auf Rückfrage: **pro Person und am Board**; der Waschbär meldet sich **einmal am Tag beim Öffnen** und **nach jedem Erledigen**. Die Waschbär-Bilder liefert Christoph später (Claude kann sie nicht im Stil des Icons zeichnen); bis dahin Platzhalter (geliefert mit V56). Umsetzung D20g. |
| V54 | „Ein weiterer Aufgabentyp: **feste Aufgaben** wie Wäsche aufhängen, aufräumen, waschen …, die **immer da** sind und wo man **einfach auf „Erledigt“** klicken kann.“ Umsetzung D19f. |
| V55 | „Schau bitte, dass die **UI so einfach und selbsterklärend wie möglich** ist, um die User nicht mit unnötig vielen Dingen zu verwirren (insbesondere mit den **verschiedenen Aufgabentypen**).“ → D0a. |

### 2026-12-02 – direkt von Christoph

| # | Vorgabe |
| --- | --- |
| V56 | Christoph liefert die **Waschbär-Bilder** für das Stimmungsbarometer (V53): ein Blatt mit fünf Köpfen im Stil des App-Icons – sauer, grummelig, skeptisch, zufrieden, begeistert –, erzeugt aus der Icon-Quelle. „Geht das?“ → eingebaut, Umsetzung D20g. |
| V57 | Nach dem ersten Blick auf die Bilder: „Das Bild kann gerne **kleiner** angezeigt werden, den **Text drunter**.“ (Das eigene Bild füllte die ganze Karte und schob den Text hinaus.) → D20g: Waschbär in der Karte 5 rem, Text und Balken darunter. |

### 2026-12-09 – direkt von Christoph

| # | Vorgabe |
| --- | --- |
| V58 | „Feature Request für die Putzteufel-App. Kannst du ein **Jahreswrap-up pro Person** irgendwie generieren lassen?“ Auf Rückfrage: als **Story zum Wischen** (wie Spotify Wrapped); **jeder sieht nur seinen eigenen**, dazu ein kurzer Familien-Rückblick; erreichbar **ab 1. Dezember** mit einem Hinweis auf „Aufgaben“, bis Ende Januar. Umsetzung D20h. |

## 2. Designentscheidungen

Quelle: **V…** = Vorgabe von Christoph, **C** = von Claude vorgeschlagen bzw. umgesetzt.

### Grundsatz

| # | Entscheidung | Warum | Quelle |
| --- | --- | --- | --- |
| D0a | **So einfach und selbsterklärend wie möglich:** Neue Dinge bekommen keine neuen Farben, Marken oder Legenden-Einträge, wenn ein eigener Abschnitt mit klarer Überschrift reicht; wo nötig ein einziger Erklärsatz (z. B. unter „Wochenaufgaben“ und „Feste Aufgaben“ in den Einstellungen). Keine Zahlen, wo ein Bild reicht (Stimmung ohne Prozent). | Die Familie soll nichts lernen müssen. | V55 |
| D0 | **Features bleiben minimal.** Gebaut wird nur, was ausdrücklich verlangt ist. Was überflüssig wirkt, wird als Vorschlag genannt statt eigenmächtig entfernt. | „Neue Ideen kommen dann sicher später von alleine.“ | V24 |

### Plattform und Betrieb

| # | Entscheidung | Warum | Quelle |
| --- | --- | --- | --- |
| D1 | PWA aus HTML/CSS/ES-Modulen ohne Build-Schritt. | Einfach zu ändern, keine Werkzeugkette, läuft auf Handy und TV. | V1, V5 |
| D2 | Hosting GitHub Pages (`main`, Wurzel), Adresse `https://de-mattia.github.io/putzteufel/`, alle Pfade relativ, Hash-Routing. | Kostenlos; Pages kann keine Server-Umleitungen. | V5 |
| D3 | Firestore (Spark), keine Cloud Functions/Storage; alle Logik im Browser, Schutz über Sicherheitsregeln. | Kostenlos. | V6 |
| D4 | Firebase JS SDK **12.19.0** per CDN, fest gepinnt in `js/config.js`. | Letzte 12er-Version, seit Wochen stabil; 13.x war beim Einbau erst wenige Tage bis zwei Wochen alt. Nur bewusst anheben. | V6, C |
| D5 | Service Worker: App-Dateien „Netz zuerst“ (nach 4 s bzw. offline aus dem Cache), Firebase SDK „Cache zuerst“. Bei jeder Veröffentlichung `CACHE_VERSION` (sw.js) und `APP_VERSION` (js/config.js) erhöhen – offene Seiten laden dann einmal neu. | Immer aktueller Stand, trotzdem offline nutzbar; der Fernseher aktualisiert sich ohne Bedienung. | C |
| D6 | Die Firebase-Web-Konfiguration (inkl. API-Schlüssel) liegt öffentlich im Repo; die GitHub-Warnung (Secret-Scanning #1) ist als „Won't fix“ geschlossen. Empfohlen: Schlüssel in der Google Cloud Console auf `https://de-mattia.github.io/*` und `http://localhost:8137/*` beschränken. | Der Schlüssel ist eine Projektkennung und muss ohnehin an jeden Browser ausgeliefert werden; geschützt wird über die Regeln. | V15, V16, V33, C |

### Anmeldung, Haushalt und Geräte

| # | Entscheidung | Warum | Quelle |
| --- | --- | --- | --- |
| D7 | Anonyme Firebase-Anmeldung je Gerät, kein Login, kein Passwort. | Kinderleicht, keine Konten nötig. | V7 |
| D8 | *(seit V51 einer von zwei Haushalten, siehe D8a)* **Haushalt „Zuhause“** (`households/zuhause`, feste ID, kein Name, nichts umzubenennen). Solange er nicht eingerichtet ist, bietet die Startseite direkt **„Zuhause einrichten“** mit „Wer bist du?“ an (kein Sonderlink). Dabei entsteht `einrichtung/abgeschlossen` (für angemeldete Geräte lesbar, damit die Startseite weiß, was sie anbieten soll); danach verbieten die Regeln **jede** weitere Einrichtung, und die Startseite zeigt nur noch „Ich wurde eingeladen“. Gekoppelt ist ein Gerät, wenn sein Gerätedokument existiert – kein `localStorage`. | So einfach wie möglich; Fremde können nach der Einrichtung nichts mehr anlegen. | V19, V26, V37, C |
| D8a | **Zwei komplett getrennte Haushalte:** Zuhause (Admin Christoph) und **Jamborek** (Admin **Kim**; Mitglieder beim Einrichten Kim, Dani, Emilia, Leonie, Farben wie bei Zuhause). Die Liste ist fest – `HAUSHALTE` in `js/config.js` und `haushaltAdmin()`/`einrichtungsSperre()` in `firestore.rules`; kein Anlegen weiterer Haushalte in der App, kein Wechsel. Ein Gerät gehört zu genau einem Haushalt (beim Start fragt die App ihr Gerätedokument in allen Haushalten ab); jede Regel prüft das Gerät im jeweiligen Haushalt, daher kann **Zuhause nichts von Jamborek lesen oder ändern und umgekehrt** (41 eigene Regelprüfungen). Jamborek wird einmalig über **`#/start?h=jamborek`** eingerichtet (Merkdokument `einrichtung/jamborek`); bis dahin könnte jeder mit diesem Link es einrichten – Kim sollte es also bald tun. Die Fußzeile der Einstellungen nennt den Haushalt. Zuhause bleibt unverändert (Daten, Sperre `einrichtung/abgeschlossen`). | Zweite Familie mit derselben App, ohne gegenseitigen Einblick und ohne Konten. | V51, C |
| D9 | Einladung = Link/QR mit dem Code (`#/beitreten?c=…`). Am Fernseher stattdessen den **Einladungscode** abtippen: **8 Zeichen** in zwei Vierergruppen, z. B. `K3M9-X2QA`, ohne verwechselbare Zeichen 0/1/i/l/o, Groß-/Kleinschreibung und Leerzeichen egal. 31⁸ ≈ 8,5 · 10¹¹ Möglichkeiten: kurz genug für die Fernbedienung, Durchprobieren aussichtslos; „Code erneuern“ macht alte Codes ungültig. Der Code nennt den Haushalt nicht: Die App probiert ihn in jedem Haushalt, die Regeln lassen ihn nur im richtigen zu (V51). | QR für Handys, kurzer Code für den Fernseher; der Teil nach `#` geht nicht an den Server. | V7, V37, V51, C |
| D10 | Beitritt in zwei Schritten: Gerät meldet sich mit Code an (Rolle „neu“, darf nur lesen), dann „**Ich bin …**“ (Rolle „person“) oder „**Anzeige**“. Eine Anzeige kann sich nicht selbst zur Person machen. | Vor dem Beitritt darf niemand die Mitgliederliste lesen. | V7, C |
| D11 | Der Beitrittscode (`households/{id}/geheim/beitritt`) ist für Außenstehende und neue Geräte nicht lesbar, für Personen-Geräte schon (QR-Code in den Einstellungen) und für Geräte ohne Person **nur mit Tablet-PIN** (Join-Knopf am Board, D14b). Ändern dürfen ihn nur Personen. „**Code erneuern**“ macht alte Einladungen ungültig; gekoppelte Geräte bleiben gekoppelt. | Einladungen müssen anzeigbar sein – auch am Board eines Geräts ohne Person; dort aber nicht für jeden, sonst könnte jeder Gast sein Handy koppeln. | V7, V31, V50, C |
| D12 | Geräteliste in den Einstellungen: Personen-Geräte können jedes Gerät entfernen, jedes Gerät kann sich selbst entkoppeln. Entfernte Geräte verlieren sofort den Zugriff und landen auf der Startseite. „Dieses Gerät gehört …“ lässt eine Person ihr Gerät umstellen. | Verlorene Handys oder ein neuer Fernseher lassen sich selbst verwalten. | V11, C |
| D13 | Geräte ohne Person haben die Rolle „Anzeige“ (beim Koppeln: „📺 Anzeige oder Tablet“): der Fernseher (nur anschauen, keine Bedienung), ein **Tablet** und z. B. ein gemeinsamer Laptop. Sie sehen immer das Board, ohne Navigation, und dürfen dort **mit Tablet-PIN** (D14b) **Karten verschieben** (nur Status, Person, Helfer, Status-Woche) und Verlaufseinträge anlegen – aber keine Aufgaben anlegen, umbenennen oder löschen, keine Mitglieder oder Geräte ändern. Ohne PIN schreiben sie gar nichts (auch nicht den Wochenwechsel, D15). Start- und Beitrittsseite werden auf großen Bildschirmen größer dargestellt. | Tablet und gemeinsamer Laptop können das Board bedienen, aber nicht jeder; alles andere bleibt geschützt. | V4, V27, V30, V50, C |
| D14 | Der Verlauf (`log`) darf nur ergänzt, nie geändert oder gelöscht werden. | Grundlage für spätere Statistik. | V8 |
| D14b | **Tablet-Modus mit PIN:** **Eine** Tablet-PIN für die ganze Familie (4–8 Ziffern), festgelegt vom **Admin** in den Einstellungen („Tablet-PIN“; dort steht nur, ob eine festgelegt ist, nach dem Speichern einmal die neue PIN). Ein Gerät ohne Person fragt **vor jeder Änderung** (Karte ablegen, „Wer macht mit?“) und **vor dem Join-QR-Code** nach der PIN – per großem Ziffernblock (Finger) oder Tastatur; ohne festgelegte PIN kann dort niemand etwas ändern. Danach bleibt es entsperrt, bis **2 Minuten** lang niemand das Gerät berührt, die Seite in den Hintergrund geht oder jemand „🔓 Sperren“ im Board-Kopf tippt (gesperrt zeigt der Kopf ein kleines 🔒, das ebenfalls nach der PIN fragt). Nach 5 falschen Versuchen 30 Sekunden Pause. **Geprüft wird in den Firestore-Regeln:** Die App schreibt `entsperrt/{uid}` mit der eingegebenen PIN, was die Regel nur bei Übereinstimmung mit `geheim/tablet` zulässt (das nur der Admin lesen kann); Karten-, Verlaufs- und Code-Zugriffe einer Anzeige verlangen eine Freigabe zur **aktuellen** PIN, höchstens **30 Minuten** alt. Eine neue PIN macht alle Freigaben sofort ungültig (die App sperrt dann mit Hinweis). Personen-Geräte brauchen keine PIN. | Wer kein Handy dabeihat, kann am Tablet abhaken, aber nicht jeder Gast. Eine PIN statt einer je Person: einfach, wie gewünscht „eine PIN“; „Wer übernimmt?“ fragt wie bisher nach der Person. | V50, C |
| D14a | **Admin = Christoph** (in Jamborek **Kim**, D8a): Nur ein Gerät, das zum Admin seines Haushalts gehört, darf **Mitglieder anlegen** (Person oder Roboter) und **Name und Farbe** jedes Mitglieds ändern – in den Einstellungen unter „Mitglieder“ (antippen = bearbeiten, „Neu“ = anlegen). Die Art (Person/Roboter) wird nur beim Anlegen gewählt; Löschen gibt es nicht. Festgelegt an je einer Stelle: `haushaltAdmin()` in `firestore.rules` und `HAUSHALTE` in `js/config.js`. Neue Mitglieder bekommen eine automatische ID und stehen am Ende der Reihe. Hinweis: Wer bei „Wer bist du?“ Christoph wählt, hat diese Rechte – wie bisher vertraut die App darauf, dass jeder sich selbst wählt. | Einfach, ohne Rollenverwaltung; geschützt durch die Regeln. | V48, C |

### Aufgabenlogik

| # | Entscheidung | Warum | Quelle |
| --- | --- | --- | --- |
| D15 | Jede Wochenaufgabe ist eine dauerhafte Karte mit `statusWoche`. Die Anzeige berechnet den effektiven Status selbst (`js/woche.js`); das physische Zurücksetzen schreibt das nächste **Personen-Gerät** beim Laden, je Karte per Transaktion (seit v0.9.0 nicht mehr die Anzeige – ohne PIN darf sie nichts ändern, und eine Ausnahme ließe sich nicht auf echte Wochenwechsel beschränken). | Der Fernseher springt pünktlich um, ohne neu zu laden. | V9, V23, V50, C |
| D16 | Wochenwechsel fest **Sonntag 20:00** (im Datenmodell als `wochenwechsel` von `households/zuhause` hinterlegt und von den Regeln gegen Änderungen gesperrt; in der App nicht einstellbar und in den Einstellungen nicht angezeigt). Eine Putzwoche bekommt die ISO-KW ihrer Mitte (bei So 20:00 die folgende Mo–So-Woche). | Familienabend als natürlicher Abschluss; eindeutige KW. | V9, V34, C |
| D17 | Einmalige Aufgaben bleiben bis erledigt (auch übernommen über den Wechsel hinweg); erledigte verschwinden beim nächsten Wechsel – das nächste Personen-Gerät löscht sie, der Verlauf behält sie. Anlegen über den Plus-Knopf, nur mit Titel. | | V10, C |
| D18 | Jeder Wechsel nach „Erledigt“ (Handy-Knopf oder Board) schreibt im selben Batch einen `log`-Eintrag (Aufgabe, Titel, erledigt von, Zeitpunkt, KW). | | V9, V23 |
| D19 | Eine Karte hat nur **Titel und Person** (dazu ggf. Helfer, siehe D19d; Feld `typ` intern für Woche/einmalig) – keine Räume, keine Marken. Sortiert wird nach Titel. Die Regeln lehnen andere Felder ab. | | V25, V47 |
| D19b | **Farbe je Aufgabentyp:** Wochenaufgaben graublau (`#8b9bb4`), einmalige Aufgaben gelb (`#ffd54a`, am hellen Handy `#e0ae00`) – als Streifen links an der Board-Karte bzw. Listenzeile, dazu eine Legende unten am Board. Bewusst ein Streifen statt Flächenfarbe: Die Kreise bleiben den Personenfarben vorbehalten, die Spaltenköpfe den Status-Farben. | Auf einen Blick erkennbar, ohne mit Personen- oder Spaltenfarben zu verwechseln. | V35, C |
| D19c | **Aufwand klein/groß** (Feld `aufwand`: `klein` \| `gross`). Fehlt das Feld (ältere Aufgaben), gilt die Aufgabe als **klein** – nichts wird umgeschrieben. Neue Aufgaben starten mit „klein“. Wählbar beim Anlegen (Umschalter neben dem Eingabefeld der Wochenaufgaben bzw. im Dialog des Plus-Knopfs) und für Wochenaufgaben in den Einstellungen jederzeit umschaltbar. **Sichtbar nur „groß“**: eine dezente, umrandete Marke ohne Farbe auf Board-Karten und Handy-Zeilen – klein bleibt unmarkiert. Beim Erledigen landet der Aufwand im Verlaufseintrag (für eine spätere Statistik). Die Anzeige (Fernseher) darf den Aufwand nicht ändern. | Minimal und ohne Verwechslung mit Typ- und Personenfarben. | V39, C |
| D19a | Wochenaufgaben verwalten Personen in den Einstellungen: **anlegen, umbenennen, löschen** – nicht mehr. Keine Startliste, keine Demo-Daten. | | V28 |
| D19d | **Helfer und „Alle“:** Eine übernommene Karte hat eine Hauptperson (`uebernommenVon`) und optional **Helfer** (`helfer`: Liste von Mitglieder-IDs). Hinzufügen und Entfernen über **„Wer macht mit?“** (👥 an der Zeile in „Bei mir“ bzw. Klick auf eine übernommene Karte am Board): einzelne Mitglieder an- und abwählen oder **„Alle“** (alle Personen ohne Roboter). Wer beteiligt ist, sieht die Karte unter „Bei mir“ und darf sie abhaken. „Zurück“ nimmt nur die eigene Person heraus; bleibt eine andere Person dabei, wird sie Hauptperson, sonst ist die Karte wieder offen. Am Board behält Übernommen ↔ Erledigt alle Beteiligten, nach Offen werden alle entfernt; ein Gerät ohne Person bietet beim Ablegen zusätzlich „Alle“ an. Beim Erledigen stehen die Helfer im Verlaufseintrag (`helfer`), und **jeder Beteiligte bekommt die Aufgabe voll gutgeschrieben** (Anzahl und Aufwandspunkte). Eine offene Karte hat keine Helfer (die Regeln prüfen das); Wochenwechsel und „Offen“ leeren die Liste. | Gemeinsame Aufgaben fair zählen, ohne neues Konzept: „Alle“ ist nur eine Abkürzung für „alle Personen helfen mit“. | V45, V47, C |
| D19f | **Feste Aufgaben** (`typ: 'fest'`): immer da, nie übernommen, keine Woche – „✓ Erledigt“ schreibt nur einen Verlaufseintrag und an der Karte, wer sie **zuletzt** wann gemacht hat (`zuletztVon`, `zuletztAm`, Serverzeit). Beliebig oft am Tag abhakbar, von jedem. Angelegt, umbenannt und gelöscht wie Wochenaufgaben in den Einstellungen (eigene Liste „Feste Aufgaben“ mit Erklärsatz, auch mit Aufwand). Am Handy eigener Abschnitt „**Feste Aufgaben**“ (vor „Offen“) mit „Zuletzt: Sandra, heute 14:20“ und ✓ Erledigt; am Board eine **vierte Spalte** „Feste Aufgaben“ (nur wenn es welche gibt): Karte antippen → „Wer hat … erledigt?“ (zugleich Schutz vor Versehen; am Tablet erst die PIN), Ziehen dorthin geht nicht. Keine eigene Typfarbe und kein Legenden-Eintrag (D0a). Zählen in Statistik und Stimmung mit, aber nie als „liegen geblieben“ und nicht im Fortschrittsbalken. Regeln: feste Aufgaben bleiben „offen“ ohne Status-Woche, `zuletztAm` nur als Serverzeit, eine Anzeige darf `zuletzt…` nur mit PIN setzen. | Haushaltsdinge, die ständig anfallen, ohne Wochenlogik. | V54, V55, C |
| D19e | **Roboter** sind Mitglieder mit `art: 'roboter'` (fehlt das Feld, ist es eine Person). Sie haben **kein Gerät** (nicht wählbar bei „Wer bist du?“, die Regeln lehnen das ab), zeigen 🤖 statt der Initiale, stehen in Legende, Statistik und „Wer macht mit?“, gehören aber **nicht zu „Alle“**. Einem Roboter gibt man eine Karte über „Wer macht mit?“ (sich selbst ab-, den Roboter anwählen) oder am Board über die Personenauswahl. Ist ein Roboter Hauptperson (also keine Person beteiligt), erscheint die Karte am Handy bei allen im Abschnitt **„Roboter“** mit ✓ Erledigt und 👥. Angelegt wird der Putzroboter von Christoph in den Einstellungen (keine Startdaten). | Der Putzroboter arbeitet mit und soll in der Statistik auftauchen, hat aber kein Handy. | V46, C |

### Gestaltung

| # | Entscheidung | Warum | Quelle |
| --- | --- | --- | --- |
| D20c | **Fortschrittsbalken nach Aufwand:** Im Board-Kopf zählt der Text weiter die Aufgaben („3 von 6 erledigt“), der Balken ist gewichtet – eine große Aufgabe ist doppelt so lang wie eine kleine (Gewicht 2 : 1, `aufwandGewicht` in `js/store.js`). | Große Aufgaben sollen im Fortschritt mehr zählen. | V43, C |
| D20d | **Statistik-Seite** `#/statistik` (4. Punkt der Handy-Navigation, Symbol ∑; der erste Punkt heißt dafür kurz „Aufgaben“): je Mitglied (auch Roboter) „Diese Woche“ und „Insgesamt“ aus dem Verlauf (`log`) – Anzahl erledigt, davon groß, dazu ein Balken in der Personenfarbe, gewichtet wie der Fortschrittsbalken; sortiert nach Aufwandspunkten. Helfer zählen voll mit (D19d). Der Verlauf wird nur geladen, solange die Seite offen ist. Keine Regeländerung nötig (gekoppelte Geräte dürfen den Verlauf lesen). | Wer hat wie viel gemacht – einfach und ohne Zusatzdaten. | V44, V47, C |
| D20g | **Stimmungsbarometer (Gamification):** Jede Person hat einen **Waschbären** mit fünf Stufen – sauer 😠, grummelig 😒, skeptisch 😐, zufrieden 🙂, begeistert 🤩 –, berechnet aus dem Verlauf (`js/stimmung.js`, keine eigenen Daten): Jede erledigte Aufgabe zählt (auch als Helfer, groß doppelt) und verliert alle **2 Tage die Hälfte**; Stimmung = 1 − 2^(−Summe), also eine Aufgabe → 50 %, zwei → 75 %. Wer etwa jeden zweiten Tag etwas tut, bleibt zufrieden; nach zwei Tagen ohne etwas sinkt sie um eine Stufe, nach gut einer Woche ist er sauer. In einem **neuen Haushalt** (erste 7 Tage) „wartet“ der Waschbär freundlich, solange jemand noch nichts erledigt hat. Anzeige: am Handy oben auf „Aufgaben“ eine Karte (Waschbär klein und mittig, darunter Überschrift, Balken in der Stimmungsfarbe und ein Satz – ohne Prozentzahl; V57); **einmal am Tag** beim ersten Öffnen ein Fenster mit Lob oder Gemecker (gemerkt nur im Browser); **nach jedem Erledigen** (Handy und Board) eine kurze Meldung „Danke, Kim! Der Waschbär ist jetzt zufrieden.“; am Board steht in der Legende hinter jedem Namen das Gesicht (Roboter ohne). Jedes Gerät liest dafür den Verlauf der letzten 14 Tage (nicht den ganzen). **Waschbär-Bilder** (seit v0.13.0): Christophs fünf Köpfe `icons/waschbaer-0.webp` (sauer) … `-4.webp` (begeistert), 512 × 512, rund mit transparenten Ecken wie das Icon; geschnitten aus seinem Blatt `icons/waschbaer-quelle.png` (bleibt im Repo) mit `tools/waschbaer_schneiden.py`, Kopfgröße wie bei der Icon-Quelle. Die Bilder haben selbst das Gesicht, daher kein Emoji und kein Farbring mehr (der Platzhalter – App-Icon mit Emoji – bleibt im Code für `WASCHBAER_BILDER = false`). Keine Push-Nachrichten (bräuchten Cloud Functions, V6/V13). | Motivation ohne Punktesystem oder neue Daten. | V53, V55, V56, V57, C |
| D20h | **Jahresrückblick „Dein Putzjahr“** (`#/rueckblick`): vom **1. Dezember bis 31. Januar** (im Januar fürs Vorjahr) steht oben auf „Aufgaben“ ein Hinweis „Dein Putzjahr 2026“, der die Story öffnet. Nur Geräte mit Person, **jede Person sieht nur ihren eigenen** Rückblick (keine Auswahl anderer, keine Rangliste). **Story** im Vollbild ohne Navigation: Fortschrittsbalken oben, Tippen rechts = weiter, links = zurück, Wischen und Pfeiltasten gehen auch, ✕ schließt. Folien (fehlende entfallen): Begrüßung mit „Seit dem … zählt der Putzteufel mit“, Anzahl erledigt (davon groß, als Helfer), Nummer 1 der Aufgaben (plus Platz 2 und 3), Putz-Typ nach Tageszeit (Früher Vogel 🐦, Tagaktiv ☀️, Feierabend-Teufel 🌆, Nachteule 🦉) mit Lieblingstag, längste Serie aktiver Tage bzw. stärkste Woche, Putzpartner (mit wem am häufigsten zusammen), Familie (gemeinsame Anzahl, eigener Anteil, Familien-Favorit), Fazit des Waschbären (Stufe nach Aufgaben pro Woche: ab 0,5 / 1,5 / 2,5 / 4) mit „Nochmal“ und „Fertig“. Gezählt wie in der Statistik (Helfer voll); berechnet beim Öffnen aus dem ganzen Verlauf des Jahres (`js/rueckblick.js`), keine neuen Daten, keine Regeländerung. Die Story wird einmal mit dem Stand vom Server gebaut (offline nach 4 s aus dem Gerät) und springt danach nicht mehr um. | Spaß zum Jahresende, nur aus vorhandenen Daten; der eigene Rückblick vergleicht nicht vor anderen. | V58, D20g |
| D20f | **Wochenreport** oben auf der Statistik-Seite, für die **letzte Putzwoche** (vom vorletzten bis zum letzten Wechsel, Sonntag 20:00): Abschnitt „Letzte Woche · KW …“ mit **„Nichts gemacht“** (Personen ohne Erledigt- oder Helfer-Eintrag in dieser Woche, dezent rot hinterlegt; Roboter zählen hier nicht mit, sonst „✓ Alle haben etwas gemacht.“) und darunter der Rangliste **wer wie viel** (wie D20d, auch Roboter). Abschnitt „**Liegen geblieben** · KW …“: alle Aufgaben, die es vor dem letzten Wechsel schon gab (`erstelltAm`) und für die es in der Woche keinen Erledigt-Eintrag gibt – Wochenaufgaben wie einmalige, mit Typ-Streifen und „groß“-Marke. Wer eine liegen gebliebene Wochenaufgabe übernommen hatte, ist nach dem Wechsel nicht mehr bekannt (die Karte wird dabei zurückgesetzt) und steht daher nicht dabei. Ein Haushalt, der letzte Woche noch nicht bestand, bekommt den Hinweis „Der erste Report kommt nach dem ersten Wochenwechsel.“ Alles aus Verlauf und Aufgaben berechnet, keine neuen Daten, keine Regeländerung. | Wochenrückblick: wer war fleißig, wer nicht, was ist offen geblieben. | V52, C |
| D20 | Board immer **dunkel**, große Schrift, drei Spalten (Offen grau, Übernommen orange, Erledigt grün), Karte mit Titel und Initiale im Farbkreis (Helfer kleiner daneben, D19d), Kopfzeile mit KW, Datum, Wechselzeitpunkt und Fortschritt (keine Uhr), unten Legende der Personen. Skaliert mit dem Bildschirm (1920×1080 → 20 px Grundschrift). Jede Spalte ist ein CSS-Raster mit so vielen Zeilen, wie in die Höhe passen (10 bei 1080p); reichen sie nicht, entsteht von selbst eine weitere, gleich breite Kartenspalte – ohne Kompaktstufen. Titel bis zwei Zeilen. Geprüft mit 20 Karten (alle offen, gemischt, alle erledigt): alle sichtbar. Mauszeiger sichtbar. | Aus Sofa-Entfernung lesbar, ohne Scrollen. | V4, V11, V27, V34, C |
| D20b | **Join-Knopf** in der Kopfzeile des Boards (Beschriftung „Join“ wie gewünscht): öffnet einen Dialog mit dem QR-Code des Einladungslinks; das Handy scannt ihn und wählt „Ich bin …“. Auf Geräten mit Person erscheint der Knopf, sobald der Code geladen ist; auf Geräten ohne Person immer, er fragt dort aber erst nach der Tablet-PIN und liest dann den Code (D11, D14b). | Handy schnell vom Laptop/Board aus koppeln – am Tablet nicht für jeden. | V31, V50 |
| D20e | **Board am Tablet:** Im Querformat wie am Fernseher (skaliert mit dem Bildschirm, ab 900 px Breite). Im **Hochformat ab 700 px Breite** ebenfalls **drei Spalten nebeneinander** (Schrift nach der Breite, Fortschritt in eigener Zeile unter dem Kopf); reichen die Zeilen nicht, scrollt die Spalte in sich statt einer zweiten, zu schmalen Kartenspalte. So lassen sich Karten ohne Scrollen der Seite in eine andere Spalte ziehen (Finger: kurz halten, dann ziehen). Handys (schmaler) behalten die Spalten untereinander. Geprüft mit 1280 × 800, 800 × 1280 und 20 Karten. | Tablets stehen oft hochkant; dort sollen die Karten lesbar bleiben. | V50, C |
| D20a | **Drag & Drop am Board** für die **Maus** (Pointer Events, ab 6 px Bewegung); Touch geht nebenbei mit (nach 250 ms Gedrückthalten, vorher bewegt = Seite scrollt). Ablegen: Übernommen ↔ Erledigt behält die Person; nach Offen wird sie entfernt; sonst bekommt die Karte die Person des Geräts, und ein Gerät ohne Person (gemeinsamer Laptop) fragt per Avatar-Auswahl. Für die Fire-TV-Fernbedienung gibt es keine Bedienung. | Bedient wird am Laptop mit der Maus; der Fernseher zeigt nur an. | V27, V30, C |
| D21 | Handy-Ansichten folgen dem System (hell/dunkel), Navigation unten, Plus-Knopf unten rechts. **Schlicht:** „Meine Aufgaben“ = Gruß mit Avatar, darunter nur „Bei mir“ (✓ Erledigt, Zurück, 👥 „Wer macht mit?“; die anderen Beteiligten als kleine Avatare unter dem Titel), „Roboter“ (nur wenn ein Roboter etwas übernommen hat) und „Offen“ (Übernehmen, dezent getönt) als Listen mit einer Zeile je Aufgabe. Einstellungen = Listen für Wochenaufgaben (✎ umbenennen, ✕ löschen, Hinzufügen), Handy einladen (QR-Code, Code, ein Link-Knopf: teilt, wo möglich, sonst kopiert; Code erneuern), Mitglieder (Avatare; für den Admin zum Bearbeiten und mit „Neu“, D14a), Geräte, kleine Versionsangabe. Entfernt: Fortschrittsbalken und „Erledigt diese Woche“ am Handy, Logo in den Kopfzeilen, „Dieses Gerät gehört …“, Block „App“, Gerätezahl je Mitglied, zweiter Link-Knopf, Anzeige des Wochenwechsels. | Übersichtlich, nur das Nötige. Erledigtes und den Fortschritt zeigt das Board. Wer die falsche Person gewählt hat, entkoppelt und koppelt neu. | V11, V32, V34, C |
| D22a | **Profilbild:** Am Handy oben auf den eigenen Avatar tippen (📷) → Foto wählen bzw. aufnehmen → **Bildausschnitt** (eigener kleiner Baustein `js/bildausschnitt.js`, keine Bibliothek): quadratische Vorschau mit rundem Hinweis, verschieben mit Finger/Maus, vergrößern bis 4× per Schieberegler, zwei Fingern oder Mausrad; erst „Übernehmen“ speichert → auf **128 × 128** verkleinert und als JPEG-Data-URL (ca. 10 KB) im Feld `bild` des eigenen Mitglieds gespeichert. Es erscheint überall, wo der Avatar steht (Board-Karten, Legende, Listen), mit einem Ring in der Personenfarbe. Die Regeln erlauben nur das **eigene** Bild, nur `data:image/jpeg;base64,…` bis 100 000 Zeichen; Namen und Farben ändert nur der Admin (D14a). Kein Firebase Storage. | Persönlicher, aber klein und kostenlos. | V12, V36, C |
| D22 | Personenfarben (Start): Christoph Blau `#3b82f6`, Sandra Lila `#a855f7`, Moira Türkis `#14b8a6`, Paula Orange `#f59e0b`, Laura Pink `#ec4899`. Der Admin kann sie ändern; neue Mitglieder bekommen einen noch freien Vorschlag (Roboter grau `#64748b`). Die Initiale wird automatisch hell oder dunkel geschrieben. | Gut unterscheidbar auf dunklem Grund. | C, V48 |
| D23 | Akzentfarbe Teufelsrot `#ff5a4e`, dunkler Grund `#16141f` (auch Theme-Farbe), Grün `#2fbf71` für Erledigt. | Passt zu Name und Icon (Rot/Schwarz/Creme). | C |
| D24 | **App-Icon = Christophs Waschbärkopf mit Teufelshörnern im roten Kreis** (Quelle `icons/putzteufel-icon-quelle.webp`; das frühere Icon aus V18 ist komplett entfernt). `tools/make_icons.py` erzeugt daraus: „any“-Icons und Favicon als runden Kreis mit transparenten Ecken (auch Logo auf Lade-, Start- und Beitrittsseite und im Board-Kopf), „maskable“-Icons auf durchgehend rotem Grund mit dem Kopf in der Sicherheitszone (weitester Punkt bei 37 % Radius statt erlaubter 40 %) und das Apple-Icon. Manifest `background_color` = Icon-Rot `#f00b15`, damit der Startbildschirm der installierten App zum Icon passt; `theme_color` bleibt dunkel. | Eigenes Design der Familie; Android schneidet nichts ab, keine weißen Ecken. | V41, V42, C |
| D25 | Oberfläche, Doku und Bezeichner im Code auf Deutsch. | | V2 |
| D26 | Texte werden immer als Textknoten eingefügt (Helfer `el()`/`fuelle()` in `js/ui.js`, kein `innerHTML`). | Eingaben der Familie können nie als HTML ausgeführt werden. | C |

### Entwicklung und Tests

| # | Entscheidung | Warum | Quelle |
| --- | --- | --- | --- |
| D27 | Getestet wird im **Firebase-Emulator** (Auth + Firestore, braucht Java 21). Die App unter `localhost`/`127.0.0.1` spricht automatisch mit dem Emulator, die Live-Seite immer mit der echten Datenbank. Am echten Haushalt wird nur nach Absprache mit Christoph getestet, mit markierten Testkarten, die danach wieder entfernt werden. | Keine Testdaten in der Familien-Datenbank. | V29, C |
| D28 | Regeln liegen in `firestore.rules` und werden mit `npx firebase-tools@15.34.0 deploy --only firestore:rules` eingespielt (Christoph meldet die CLI selbst an). Geprüft wird vorher im Emulator: `npx firebase-tools@15.34.0 emulators:exec --only auth,firestore "node tools/regeln-pruefen.mjs"`. **Reihenfolge bei neuen Feldern:** erst die Regeln einspielen, dann die App veröffentlichen (sonst lehnt die alte Regel die neuen Felder ab). | Nachvollziehbar und wiederholbar. | V29, C |
| D29 | **Cloud-Environment „putzteufel“** für Claude-Sitzungen: erlaubt zusätzlich `www.gstatic.com` (Firebase SDK), das Setup-Skript installiert `firebase-tools@15.34.0` und den Firestore-Emulator. Damit laufen Regelprüfung und ein Browser-Test mit zwei Geräten (`localhost` und `127.0.0.1`) gegen den Emulator. | Testen ohne die echte Datenbank, auch in der Cloud. | V49, C |
