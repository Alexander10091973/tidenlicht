# Tidenlicht

**Spielen / Play / Jouer: https://alexander10091973.github.io/tidenlicht/**

## Deutsch

Zwei Völker streiten eine lange Nacht um einen Leuchtturm. Ein Strategiespiel auf Sechseckfeldern in 3D: Treffen zwei Figuren aufeinander, entscheidet ein Kampf in Echtzeit. Es läuft im Browser, am Handy mit Berührung und am Rechner mit Maus und Tastatur.

- **Gegen den Computer** in mehreren Stufen
- **Zu zweit an einem Gerät**
- **Online zu zweit:** „Online spielen“ antippen, Raum öffnen und den Link verschicken. Weitere Personen können zuschauen.

Der Online-Modus verbindet die Geräte direkt miteinander (WebRTC). Nur der Verbindungsaufbau läuft über den öffentlichen Vermittlungsdienst von PeerJS. In manchen Firmen- oder Mobilfunknetzen kann die direkte Verbindung scheitern.

## English

Two peoples fight over a lighthouse through one long night. A 3D strategy game on hexagons: when two figures meet, a real-time duel decides. Play against the computer, together on one device, or online with a room link. It runs in the browser on phones and computers.

## Français

Deux peuples se disputent un phare pendant une longue nuit. Un jeu de stratégie en 3D sur des hexagones : quand deux figurines se rencontrent, un duel en temps réel décide. Contre l’ordinateur, à deux sur un appareil ou en ligne avec un lien de salon.

## Eine Sprache hinzufügen / Adding a language

1. `js/lang/de.js` (oder `en.js`) kopieren, zum Beispiel nach `js/lang/it.js`, und die Texte übersetzen. Platzhalter wie `{name}` bleiben stehen.
2. In `js/i18n.js` eine `import`-Zeile ergänzen und das Kürzel in `LANGS` eintragen. Der Knopf im Menü erscheint von selbst.
3. `node test/lang.mjs` meldet fehlende Texte.

## Entwicklung

Es gibt keinen Build-Schritt. Zum Ausprobieren genügt ein Webserver im Ordner, etwa `python3 -m http.server`. Die Tests brauchen `npm install` und einen installierten Chromium. `DESIGN.md`, `ENV.md` und `AUDIO.md` beschreiben den Aufbau.

Online-Test mit zwei Spielern und Zuschauer: `node test/net.mjs`. Mit `TL=de-DE` davor laufen die Browser-Tests auf Deutsch.

## Android-App

`android/` enthält eine schlanke App, die das Spiel mitbringt. Gegen den Computer läuft sie ohne Internet, online ist sie mit der Webseite verbunden. Gebaut wird mit `android/build.sh` (Aufruf steht in der Datei). Der Schlüssel zum Signieren liegt bewusst nicht im Repository.

## Lizenzen fremder Teile

Three.js (`vendor/LICENSE`), PeerJS (`vendor/LICENSE-peerjs.txt`), Schriften Alegreya Sans und Grenze Gotisch (`vendor/OFL-*.txt`).
