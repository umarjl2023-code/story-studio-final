# Motion-Stil (Erklärvideos wie „One money problem a day")

Schneller 2D-Stil ohne Browser (skia-canvas): dunkle Bühne, große Zahlen, Figuren mit Mimik, Wort-für-Wort-Untertitel, 60 Bilder/s.
Ein Video (70 s) rechnet in rund 3 Minuten, ein Kontaktbogen in 3 Sekunden. Einrichtung: `npm install` und `pip install -r requirements.txt faster-whisper scipy`.

## Neue Folge in 6 Schritten
1. Ordner `episodes/day-0n-<slug>/` anlegen, `script.json` nach dem Muster der letzten Folge (Felder `day`, `title`, `voice.file`, `fact_source`, `lines`).
   In `text`: `*Wort*` = farbig, `$86|86_dollars` = angezeigt | gesprochen. `pause` = Stille nach der Zeile, `clip` = Tondatei einer Gaststimme.
2. Sprachaufnahme (ganzes Skript am Stück) als `voice_cache/raw.mp3` ablegen, Stimmen siehe `serie.md`.
   `python3 tools/motion_voice.py episodes/<slug>` → `voice.wav` + `timing.json` (alle Wortzeiten). „nicht erkannt" sollte leer sein.
3. `scenes.cjs` schreiben (Muster: letzte Folge). Jede Szene: `[start, uebergang, (t, u, d) => { … }]`. Alle Zeiten hängen an Wörtern:
   `a('zeile')` Anfang, `e('zeile')` Ende, `w('zeile', 'wort', n)` das n-te Vorkommen. Übergänge: `whip whipL up down zoom out`.
4. `node tools/motion.cjs episodes/<slug> sheet 1.4` → `sheet.jpg` ansehen. Einzelbilder: `… stills 1.2 5.5`, Vergleich: `node tools/montage.cjs <ordner> 330 7 aus.jpg 0 0.4 0.8 …`.
5. `node tools/motion.cjs episodes/<slug> cues && python3 tools/motion_sound.py episodes/<slug>` → `audio.wav` (−14 LUFS).
6. `node tools/motion.cjs episodes/<slug> cover` und `… video` → `cover.jpg`, `final.mp4`. Kleine Korrektur: `… video --from 12 --to 15` rechnet nur diese Sekunden neu.
Danach `post.txt`, Eintrag in `serie.md`.

## Regeln, die sich bewährt haben
- In den ersten 3 Sekunden mindestens zwei neue Bild-Ereignisse, das erste Bild muss ohne Ton verständlich sein.
- Alle 1,5–3 s ein neues Bild oder Ereignis, nie länger als 3 s stillstehen. Jedes Ereignis bekommt einen Ton.
- Titel y ≈ 390–440, Hauptbild y 330–1240, Untertitel y ≈ 1392, darunter nichts Wichtiges. Rechts ab x 960 liegen die TikTok-Knöpfe.
- Keine echten Marken. Höchstens 4 Schritte, jeder in 5 Wörtern lesbar.

## Bausteine
- `core.cjs`: Zeit (`seg an pop kick wob count`), Zeichnen (`at box circ line pathd glow txt words pill icon`), Effekte (`burst confetti ring speedLines cam shakeXY`).
- `cast.cjs`: `guy` (Posen: idle hips cheer shrug phone point think hold pray head slump sip wave up cross carry run …; Mimik über `mood`), `coin` (Penny), `bust`.
- `props.cjs`: Geld, Handy, Kartenleser, Tacho, Kalender, Tresor, Bon, Essen, Abo-Wesen `app`, Laden mit Gesicht `store`, Einkaufswagen, Stempel, Schritt-Titel `step`,
  Serien-Bausteine `bumper` (DAY n), `cheat` (Spickzettel), `teaser` (morgen), `follow` (Folgenliste + Knopf), `coverArt` (Titelbild). Folgen-Namen in `DAYS`.
- `kit.cjs`: feste Figuren `him her max zoe leo` und Kurzformen. `stage.cjs`: Bühne, Übergänge, Untertitel, Kopfzeile.
- `tools/motion_sound.py`: Musik und alle Effekte werden selbst erzeugt (keine fremden Töne, keine Lizenzfragen).
- Symbole: Tabler Icons (MIT, siehe `LICENSE-tabler-icons.txt`).
