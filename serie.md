# Kanal & Serien

## Kanal-Identität (anpassbar)
- Sprache: Deutsch, „Du"-Perspektive (POV)
- Hauptfigur: Strichmännchen mit **blauer Kapuze** (2D: `{acc:'hood', accColor:'#3a86ff'}`, 3D: `W3.hero()`) – in jeder Episode gleich
- Look: Standard 2D (Strichmännchen in gezeichneten Kulissen, Randlicht, leuchtende Augen, HUD oben, gelbe Schlüsselwörter); 3D Low-Poly auf Wunsch
- Ende jeder Folge: A/B-Abstimmung → nächster Teil nach Kommentaren

## Serien
| Serie | Teil | Ordner | Abstimmung | Ergebnis | gepostet |
|---|---|---|---|---|---|
| One money problem a day (EN) | Day 1 – Broke before payday | `day-01-broke-before-payday` | – (Aufruf: Save) | – | geplant 26.12.2026, 19:00 |
| One money problem a day (EN) | Day 2 – Money that expires | `day-02-money-that-expires` | – (Aufruf: Screenshot) | – | geplant 27.12.2026, 19:00 |
| One money problem a day (EN) | Day 3 – The $9.99 trap | `day-03-the-999-trap` | – (Aufruf: Comment) | – | geplant 28.12.2026, 19:00 |
| One money problem a day (EN) | Day 4 – How stores trick you | `day-04-how-stores-trick-you` | – (Aufruf: Send) | – | geplant 29.12.2026, 19:00 |
| One money problem a day (EN) | Day 5 – How to say no | `day-05-how-to-say-no` | – (Aufruf: Send) | – | geplant 30.12.2026, 19:00 |

### Serie „One money problem a day" (Ziel: Follower)
- **Sprache Englisch**, 65–72 s, Motion-Stil (`engine/motion/`, Anleitung in `engine/motion/ANLEITUNG.md`), 60 Bilder/s.
- **Jede Folge löst genau ein Geldproblem.** Ablauf: Hook (0–3 s, mind. 2 Bild-Ereignisse) → Tafel „DAY n of solving one money problem a day"
  → Warum es passiert (1 geprüfter Fakt) → 3–4 Schritte → Vorher/Nachher → Spickzettel mit einem Aufruf → Vorschau auf morgen → Folgen → Schleife zum Anfang.
- **Follower-Bausteine** (immer drin): Tag-Nummer oben, „x % SOLVED"-Balken, Vorschau auf die nächste Folge, Liste der Folgen mit Schloss, eigener Folgen-Satz.
- **Titelbilder**: `cover.jpg`, immer gleicher Aufbau (DAY n, zwei Titelzeilen, Figur).
- **Profil** (damit Besucher folgen): Bio „Solving one money problem for you a day 💸 New video every day, 7 PM". Day 1 oben anpinnen. Immer die passende `cover.jpg` benutzen.
- Bereits angekündigt: **Day 6 = Rabatt bekommen, nur durch Fragen**, **Day 7 = Was, wenn jeder deinen Kontostand sehen könnte?**
- Figuren: *Him* (blaue Kapuze, macht die Fehler), *Her* (grün, Dutt, hat's im Griff), *Max* (rot, blonde Zacken, gibt gern aus), *Zoe* (pink, Bob), *Penny* (Münze mit Hüten).

## Stimmen pro Serie
(Je Serie festhalten, welche Rolle welche Stimme hat, damit sie in jedem Teil gleich klingt.)
- **One money problem a day**: Erzählerin = ElevenLabs „Jessica" (`cgSgspJ2msm6clMCkdW9`, Modell `eleven_v4`), Zwischenrufe = ElevenLabs „Liam" (`TX3LPaxmHKxFdv7VOQHJ`).
  Tempo 1.05. Aufnahmen liegen in `episodes/<folge>/voice_cache/`. Gratisplan: „elevenlabs.io" muss im Titel stehen, nicht zum Geldverdienen.
