# The Battle Dogs – v13.0 Komfort-Update

2D-Lane-Defense mit Hunden. React + TypeScript + Tailwind für Menü und HUD,
eigene 60-FPS-Game-Loop auf einem HTML5-Canvas, alle Grafiken und Sounds prozedural.

**Online spielen:** https://waniex.github.io/the-battle-dogs/ (mit Konto, Cloud-Save und globaler Bestenliste).
Jeder Push auf `main` baut und veröffentlicht das Spiel automatisch über GitHub Actions
(`.github/workflows/deploy.yml`). Supabase-URL und Publishable-Key stehen als Repository-Variablen
`VITE_SUPABASE_URL` und `VITE_SUPABASE_ANON_KEY` unter Settings → Secrets and variables → Actions.

## Lexikon, Story-Comics, Kratzbaum-Turm und App-Installation (v14.0)

- **📖 Lexikon** (Knopf oben rechts, roter Zähler = wartende Belohnungen): Reiter „Hunde-Rudel“ mit einer absurden
  Geschichte für jede der 72 Hunde-Formen (Grundform, Evolution, True Form) und „Gegner-Akte“ für alle 26 Gegner.
  Hunde-Formen öffnen sich mit Besitz bzw. Freischaltung der Form, Gegner nach der ersten Begegnung im Kampf. Jeder neue
  Eintrag bringt einmalig **+10 Knochen** („+10 Knochen abholen“ oder „Alle Belohnungen abholen“). Texte:
  `src/data/lore.ts`, Logik: `src/game/codex.ts`.
- **💥 Story-Comics** (`src/data/comics.ts`, `ComicIntroModal.tsx`): drei Comics mit je drei Canvas-Panels, Sprechblasen
  und Lautwörtern, gezeichnet mit denselben Figuren wie im Kampf. Sie starten beim ersten Betreten von Stage 1-1, 6-1
  und 7-1 (der dritte auch nach der ersten Alpha-Wiedergeburt); Weiter, Überspringen, Pfeiltasten. Auf der Weltkarte
  öffnet „Story-Comic ansehen“ den Comic des jeweiligen Kapitels.
- **🗼 Kratzbaum-Turm** (Reiter Modi, frei nach Stage 2-1): 50 Etagen pro Kalendermonat, jeder Monat beginnt auf
  Etage 1. Jede Etage hat eine Sonderregel, die im Turm-Fenster, in der Vorbereitung und im Kampf-HUD steht:
  🌬️ Gegenwind (Hunde werden mit 18 px/s zurückgedrückt), ⚡ Turbo-Chaos (doppeltes Leckerli-Lager und -Tempo, Gegner
  laufen und schlagen doppelt so schnell), 🐺 Einsamer Wolf (nur 1 Hund auf dem Feld, schwächere Gegner),
  🚫 Ohne Aufsatz (Hütten-Aufsatz abgeschaltet), 🪨 Schwerkraft (alle Einheiten 35 % langsamer, halber Rückstoß).
  Bosse auf jeder 5. Etage, drei Bosse auf dem Gipfel. Meilensteine (einmal je Kalendermonat): Etage 10 🦴 150 + 2×
  Silber, 20 🦴 250 + 2× Gold, 30 🦴 400 + 1× Regenbogen, 40 🦴 600 + 2× Regenbogen, 50 🦴 1.500 (eine 10+1-Ziehung)
  und das Abzeichen **Turm-Bezwinger**. „🧪 Test-Werkzeuge → Monats-Reset simulieren“ setzt den Turm auf Etage 1;
  bereits gezahlte Meilensteine des Monats gibt es dabei nicht doppelt. Daten: `src/data/towerFloors.ts`, Logik:
  `src/game/tower.ts`.
- **📲 Als App installierbar (PWA):** `vite-plugin-pwa` erzeugt Manifest, Service Worker (Offline-Cache, automatische
  Updates) und Icons (`public/icon-192.svg`, `public/icon-512.svg`). In den Einstellungen startet „App installieren“
  die Installation (Chrome, Edge, Android); auf iPhone und iPad erklärt er den Weg „Teilen → Zum Home-Bildschirm“.
  `sofort-spielen.html` (`npm run build:single`) bleibt eine einzelne Datei ohne Offline-Modus.
- **Spielstand:** neue Felder `encounteredEnemies`, `claimedLoreIds`, `seenComics`, `towerMonthId`,
  `towerCurrentFloor`, `towerFinished`, `towerMilestonesPaid`, `towerConquests`. Ältere Stände kennen automatisch alle
  Gegner ihrer geschafften Stages, und Comics zu schon geschafften Stages gelten als gesehen.

## Dojo ohne Hunde-Limit (v13.2)

- Im **Hundeschul-Dojo** und in der **Dojo-Saison** gibt es kein 15-Hunde-Limit mehr; das HUD zeigt „🐕 N auf dem Feld ·
  kein Limit“. Kampagne, Events und Arena behalten 15 (bzw. 10 mit MAX_DEPLOY_10).
- **Anti-Cheat angepasst:** `supabase/dojo_unlimited_v13.sql` ersetzt die Plausibilitätsgrenzen von `submit_dojo_score`:
  Punkte ≤ Welle × 1.500.000 × (1 + Prestige × 0,1) und ≤ (3.000.000 + Deck-Stärke × 40.000) × (1 + Prestige × 0,1).
  Die Werte stammen aus Simulationen der stärksten Decks ohne Limit (Level 50: bis ~6,9 Mio. Punkte, Prestige 20: bis
  ~23 Mio.) mit Sicherheitsabstand. Die SQL-Datei muss **vor** dem Ausrollen im Supabase-SQL-Editor laufen.
- Saison-Rekorde werden bis 2 Mrd. Punkte gespeichert (vorher 10 Mio.), Einreichungen werden auf diesen Wert begrenzt.

## Aufgeräumtes Hauptmenü (v13.1)

- **Untere Navigationsleiste** mit fünf Reitern statt der Kachel-Wand: 🗺️ Kampagne · 🐕 Zwinger · 🎁 Kapseln ·
  ⚔️ Modi (Event-Kalender, Arena, Dojo-Saison, Hundeschul-Dojo) · 🏆 Mehr (Rudel-Clans, Bestenliste, Alpha-Prestige).
  Gesperrte Reiter zeigen 🔒 und „ab 1-5“. Rote Punkte melden, wo etwas wartet: Duplikate, offene Rache,
  Saison-Belohnung, Clan-Truhe oder eine bereite Wiedergeburt.
- **Kampagne:** Ganz oben steht der große Knopf „▶ Weiter spielen: Stage X-Y“, darunter eine Zeile mit dem nächsten
  Freischalt-Ziel. Die Weltkarte blättert mit „◀ Welt ▶“ statt sechs Welt-Kacheln. Sterne-Stufe und Welt-Bonus stehen in den
  Stage-Details; die Sterne-Stufe erscheint erst, wenn 2★ offen ist. Der Alpha-Umschalter kommt erst ab Prestige 1.
- **Ausgelagert:** Das Rudel lebt im Zwinger-Tab 🃏 Decks, die Gegnerliste im neuen Zwinger-Tab 📖 Lexikon, das Dojo im
  Reiter Modi.
- **Kopfzeile:** Der Live-Ticker bleibt. Account/Cloud-Save und Ton liegen jetzt in ⚙️ (roter Punkt bei Sync-Fehler);
  die 🎁 Tagesbelohnung bleibt als eigenes Symbol.

## Deck-Presets und schrittweise Menü-Freischaltung (v13.0, Schritt 2)

- **3 Deck-Presets:** Im Zwinger gibt es den neuen Tab **🃏 Decks**. Dort liegen drei speicherbare Decks
  („Allrounder“, „Anti-Metall“, „Dojo / Boss“). Jedes lässt sich umbenennen (höchstens 20 Zeichen) und eigenständig bestücken.
  In der Kampfvorbereitung (Gegner-Radar) wechselst du das Deck mit den Tabs `Deck 1 | Deck 2 | Deck 3` per Klick.
- **Speicherstand:** Neu sind `deckPresets`, `activePresetIndex` und `featuresAnnounced`. `deck` bleibt das Deck des aktiven
  Presets, damit ältere Versionen und Cloud-Saves weiter funktionieren. Bei alten Ständen landet das bisherige Deck in allen
  drei Presets.
- **Freischaltung im Hauptmenü:** Gesperrte Bereiche bleiben mit 🔒 und dem Hinweis „Freigeschaltet nach Stage X-Y“
  sichtbar. Für jeden neu freigeschalteten Bereich erscheint einmal ein Jubel-Banner.

  | Bereich | frei nach |
  |---|---|
  | Kampagne, Zwinger | sofort |
  | Kapseln (Gacha) | Stage 1-2 |
  | AUTO-Kampf | Stage 1-3 |
  | Tech-Labor, Hütten-Aufsätze | Stage 1-4 |
  | Dojo, Bestenliste | Stage 1-5 |
  | Event-Kalender | Stage 2-3 |
  | Arena, Rudel-Clans | Stage 2-5 |
  | Opferschrein | Stage 3-5 |
  | Alpha-Prestige | Stage 6-5 |

  Nach einer Wiedergeburt bleibt alles frei. Bei alten Ständen gilt alles bereits Freie als angekündigt, damit keine
  Banner-Flut entsteht.
- **⚙️ Einstellungen:** Der Schalter „Alle Menüs sofort entsperren (Test-Modus)“ gilt nur auf diesem Gerät und ändert den
  Spielstand nicht.

## Kampf-Komfort: Tempo, Auto-Kampf, Schadenszahlen und Boss-Balken (v13.0, Schritt 1)

- **2x / 3x Tempo:** Der Knopf oben rechts im Kampf-HUD (oder Taste S) schaltet 1x → 2x → 3x. Die Engine rechnet
  dabei jeden 1/60-s-Schritt zwei- bzw. dreimal (`GameEngine.advance`, Sub-Steps) statt mit größerem Zeitschritt,
  damit Kollisionen, Reichweiten und Rückstöße exakt gleich bleiben. Der 3:00-Countdown im Dojo läuft im selben Tempo mit.
- **Auto-Rudel-CPU kostenlos:** Ab Stage 1-3 (und nach jeder Wiedergeburt) gibt es im HUD den Knopf `AUTO: AN / AUS`
  (Taste A). Die KI hält 2 günstige Nahkampf-Blocker an der Front, sobald Gegner in der Nähe sind (3 bei Bossen oder
  Gruppen), baut den Fressnapf aus, wenn die Front steht, spart gezielt auf den teuersten Angreifer und zündet den
  Hütten-Aufsatz. Manuelles Eingreifen geht jederzeit.
- **Festungs-Schild** (50 🦴) ersetzt den alten Auto-CPU-Booster: Die Hütte startet mit +30 % HP.
- **Schadenszahlen-Filter:** `Zahlen: Alle / Nur Crit / Aus` im HUD. Hinweise wie „AUSGEWICHEN“ bleiben sichtbar.
- **Boss-Lebensbalken:** Sobald ein Boss auf dem Feld ist, zeigt ein großer Balken unter der Wellen-Anzeige Name,
  Attribute, exakte HP und Kerben an den Schwellen, an denen er Verstärkung ruft. Mehrere Bosse: der vorderste plus
  Badge `+1 Boss`.
- Tempo, AUTO und Zahlen-Filter merkt sich das Gerät unter `battle-dogs-battle-settings-v1`; der Spielstand bleibt
  unverändert.

## Datengetriebener DogRenderer und Bestenlisten-Schutz (v12.0)

- **Aussehen als Daten:** [src/data/dogVisuals.ts](src/data/dogVisuals.ts) beschreibt jeden Hund in allen drei Formen
  (normal, Evolution, True Form) als `DogVisualProfile`: Körperform, Haupt- und Zweitfarbe, Augenfarbe, Ohren,
  Größe, Zubehör-Ebenen, Aura-Farbe und ob er ein Verrückter Hund ist. Jede Zubehör-Ebene (Hotdog-Brötchen,
  Ritterhelm, Feuerhelm, Engelsflügel, Heiligenschein, Königsmantel …) wird nur gezeichnet, wenn sie im Profil steht.
- **Ein Renderer für alles:** [src/engine/DogRenderer.ts](src/engine/DogRenderer.ts) zeichnet Hunde mit
  `DogRenderer.render(ctx, unit, timestamp)` im Kampf und mit `renderPreview` im Zwinger, Deck-Bau und allen Porträts.
  Bewegungszustände WALK, WINDUP (Aufladeglühen), ATTACK und KNOCKBACK (Salto) sowie Treffer-Blitz, Eis und
  Elite-Schimmer kommen aus derselben Stelle. Gegner zeichnen weiter die Sprites aus `src/game/sprites.ts`.
- **Bestenliste nur noch per RPC:** [supabase/anticheat_v12.sql](supabase/anticheat_v12.sql) entzieht Clients das
  direkte Schreiben in `dojo_leaderboard` und `dojo_weekly_leaderboard`. Ergebnisse gehen über
  `submit_dojo_score` (SECURITY DEFINER) mit Login-Pflicht, Welle 1–60, höchstens 40.000 Punkte je Welle
  (mit Prestige-Zuschlag), Stärke-Obergrenze `60.000 + Deck-Levelsumme × 1.500 + Prestige × 120.000`,
  45 Sekunden Sperre zwischen zwei Einreichungen und Wochen-Eintrag in einem Schritt. Deck-Level und Prestige
  nimmt der Server aus dem Cloud-Save; Werte vom Client können sie nur senken. Bei Sperre versucht das Spiel
  es nach Ablauf einmal erneut.
- **Supabase:** Das Skript einmal im SQL-Editor ausführen, **nach** `prestige_v10.sql`. Danach können ältere
  Spielversionen keine Dojo-Ergebnisse mehr hochladen.

## Alpha-Dimension: Welten 7 bis 12 (v11.0)

- **30 neue Stages (7-1 bis 12-5)** in `src/data/stages.ts`, offen ab Alpha-Prestige 1 (`isAlphaDimensionOpen`):
  - 7-1 ist ab Prestige 1 sofort spielbar, ohne erneuten Sieg auf 6-5. Danach läuft die Kette 7-1 bis 12-5 getrennt von
    der Erde; 2★ und 3★ öffnen sich je Welt wie gewohnt.
  - Weitere Wiedergeburten setzen auch die Alpha-Stages zurück, die Dimension selbst bleibt offen.
  - Stärke auf 1★: Welt 7 1.800–2.200 %, Welt 8 2.400–2.900 %, Welt 9 3.100–3.700 %, Welt 10 4.000–4.800 %,
    Welt 11 5.200–6.200 %, Welt 12 6.800–8.500 % (dazu Sterne-Stufe und New-Game+-Zuschlag).
  - Erstsiege bringen zusätzlich Hundemarken (`ALPHA_FIRST_CLEAR_TAGS`): 1★ 1 Gold, 2★ 2 Gold + 1 Regenbogen,
    3★ 2 Gold + 2 Regenbogen.
- **Doppelte Alpha-Kristalle:** Alpha-Stages bringen 20 / 30 / 50 Kristalle je 1★ / 2★ / 3★ (`alphaStageFactor`).
- **Neue Welt-Schätze und Boni** (alle 5 Schätze einer Welt, Stärke nach Qualität):
  - Pharao-Napf (Welt 7): +15 % Alpha-Kristalle bei der nächsten Wiedergeburt.
  - Poseidon-Halsband (Welt 8): −30 % Frost- und Bremsdauer auf eigenen Hunden.
  - Himmelsflügel (Welt 9): +12 % Lauf- und Angriffstempo aller Hunde.
  - Quanten-Chip (Welt 10): +8 % Krit-Chance für Hunde mit Krit.
  - Unterwelt-Knochen (Welt 11): +20 % Schaden gegen Bosse und Katzen.
  - Urknall-Relikt (Welt 12): +25 % HP und Angriff aller Hunde.
- **Sechs neue Gegner** (`src/game/config.ts`) und drei neue Fähigkeiten in der Engine:
  - Mumien-Kater (`REVIVE`): wickelt sich beim ersten Tod ein und steht nach 2,5 s mit 50 % HP wieder auf.
  - Kraken-Katze: alle 4 s Flächenschlag, der bremst und zurückschleudert.
  - Seraph-Erzengel-Kater (`HEAL_AURA`): heilt alle 5 s alle Katzen in 250 Umkreis um 10 % ihrer Max-HP.
  - Omega-Mecha-Löwe: gepanzert (ohne Krit 1 Schaden) mit Laser-Fern-Druckwelle.
  - Dämonen-Luchs: unverrückbar, Gift mit 20 % der Max-HP.
  - Ur-Katzen-Göttin Bastet-Omega (`KNOCKBACK_HEAL`, Final-Boss 12-5): Druckwellen, heilt sich bei jedem Knockback
    um 3 % und ruft bei 75, 50 und 25 % HP die Wächter der Welten 7 bis 11.
- Das Gegner-Radar warnt vor Wiederauferstehung und Heil-Aura; das Prestige-Fenster zeigt Erde- und Alpha-Stages
  getrennt und den Pharao-Napf-Zuschlag.
- Die Weltkarte hat einen Kampagnen-Umschalter „Erde (Welten 1–6)“ / „Alpha-Dimension (Welten 7–12)“ mit
  Fortschritt je Kampagne. Vor Prestige 1 ist der Alpha-Reiter mit Schloss gesperrt („Benötigt Alpha-Prestige 1“).
- Jede Alpha-Welt hat eine eigene animierte Kulisse mit Parallaxe und eigenem Boden (`src/game/alphaBackdrops.ts`):
  Pyramiden mit Oase und Sandwehen, versunkenes Atlantis mit Lichtfingern, Fischen und Luftblasen, schwebende
  Wolkentempel, Matrix-Datenregen mit Server-Türmen, Unterwelt mit Blutmond, Geisterlichtern und Fackeln sowie
  ein Kosmos mit Nebeln, Spiralgalaxie, Ringplanet und Kristallen.
- Die sechs Alpha-Gegner haben eigene Sprites; der Mumien-Kater wickelt sich beim Wiederauferstehen sichtbar in
  Bandagen, mit Fortschrittsbalken und goldenem Aufglühen kurz vor dem Aufstehen.

## Kampf-Balance und Gegner-Bedrohung (v9.5, Schritt 1)

- **True Form erst ab Gesamtlevel 35** (plus Hundemarken). Das Zwinger-Menü zeigt „Benötigt Lvl 35 + Hundemarken“
  mit Fortschrittsbalken. True Forms, die ein Spielstand vorher schon freigeschaltet hatte, bleiben erhalten;
  Arena-Teams aus dieser Zeit gelten ab der alten Grenze 20 weiter als gültig (`LEGACY_TRUE_FORM_LEVEL`).
- **Soft-Cap ab Level 30:** Bis Level 30 bringt jedes Level +10 % HP und Angriff, ab Level 31 nur noch +5 %
  (`dogStatMultiplier` in `src/game/progress.ts`). Level 30 = 390 %, Level 50 = 490 %.
- **Höchstens 15 eigene Hunde gleichzeitig** auf dem Feld (`MAX_PLAYER_UNITS`); die Stage-Regel MAX_DEPLOY_10
  senkt das weiter auf 10. Das HUD zählt mit und meldet „Rudel voll (15/15)“. Im Dojo und in der Dojo-Saison gilt
  ab v13.2 kein Limit.
- **Echter Flächenschaden:** Alle Bosse sowie Saugroboter, Samurai-Luchs, Alchemisten-Perser und Katzen-Zeppelin
  treffen jeden Hund in ihrer Reichweite gleichzeitig.
- **Neue Gegner-Fähigkeiten** (`src/game/combat.ts`):
  - `OMNI_STRIKE` (Imperator-Kater, Sphinx-Gott): trifft zusätzlich bis 150 Einheiten hinter der Reichweite.
  - `TOXIC` (Alchemisten-Perser, Katzen-Zeppelin, Sphinx-Gott): jeder Treffer kostet zusätzlich 15 % der
    maximalen HP. Status-immune Hunde (Mecha-Fenrir) sind gegen Gift geschützt.
  - `PUSHBACK`: Der Samurai-Luchs und alle Elite-Katzen stoßen getroffene Hunde Richtung Hundehütte zurück.
- **Sudden Death:** Dauert ein Kampagnen- oder Event-Kampf länger als 3 Minuten, springt der unbesiegbare
  Schatten-Sensenmann-Kater aus der Gegner-Basis (99.999 Schaden, extrem schnell). 30 Sekunden vorher warnt ein
  Banner, die Wellen-Anzeige zählt die letzte Minute herunter. Dojo und Arena haben eigene Zeitlimits und bleiben verschont.
- **Boss-Eskorten:** Erscheint ein Boss über eine Basis-HP-Schwelle, rücken drei schnelle Angreifer und zwei
  gepanzerte Blocker aus dem Gegner-Pool der Stage mit an.

## Alpha-Prestige und New Game+ (v10.0)

- **Spielstand:** neue Felder `prestigeLevel`, `alphaCrystals`, `prestigeUpgrades` (5 Upgrades, je Stufe 0 bis 20)
  und `trueFormRights`. Ältere localStorage- und Cloud-Stände starten mit Prestige 0, 0 Kristallen und leerem Skillbaum.
- **Freischaltung:** Die Alpha-Wiedergeburt ist möglich, sobald Stage 6-5 auf 1★ geschafft ist (`canPrestige`).
- **Reset** (`performPrestige` in `src/game/progress.ts`): Kampagne auf allen Sterne-Stufen, Welt-Schätze, gekaufte
  Hunde-Level (zurück auf 1), Technologie-Labor und unverbrauchte XP. Es bleiben alle Hunde, Bonus-Level aus
  Duplikaten, Goldene Knochen, Hundemarken, Arena-Wertung, Dojo-Rekorde, Rudel, Hütten-Aufsätze und -Skins.
  Freigeschaltete True Forms werden zu Rechten: Sie kehren ohne neue Hundemarken zurück, sobald der Hund wieder
  Gesamtlevel 35 erreicht. Der Zwinger zeigt dafür „🐺 Alpha-Recht: ab Lvl 35 wieder aktiv“.
- **Alpha-Kristalle** (`prestigeCrystalPreview`): +10 je Stage auf 1★, +15 je 2★, +25 je 3★, +2 je Welt-Schatz und
  +1 je 10 Zwinger-Ränge.
- **Skillbaum** (`src/game/prestige.ts`, Kauf mit `buyPrestigeUpgrade`): Alpha-Weisheit (+15 % XP aus allen Kämpfen),
  Knochen-Instinkt (+5 % Knochen aus Stages und Dojo), Kriegs-Veteran (+10 % HP und Angriff), Schatz-Magnet (+5 %
  Schatz-Fundchance), Meister-Fütterung (+150 Start-Leckerlis, +8 % Regeneration), jeweils pro Stufe. Ein Upgrade
  kostet je nach Art 15 bis 30 Kristalle für Stufe 1, jede weitere Stufe 10 bis 18 mehr.
- **Level-Cap:** 50 + 5 je Prestige-Stufe (P1: 55, P2: 60).
- **New Game+:** Auf Prestige-Stufe n haben alle Gegner und Bosse der Kampagnen-Stages (1 + 0,2 · n)-fache HP und
  Angriff. Dojo, Arena und Events bleiben unverändert. Gegner-Radar und Deck-Empfehlung rechnen die Verstärkung mit ein.
- **Prestige-Abzeichen** vor dem Zwinger-Namen in Dojo-Bestenliste, Saison-Rangliste, Arena (Gegner und Rangliste)
  und Rudel: P1 Bronze-Stern, P2 Silber-Stern, P3 und P4 Gold-Krone, ab P5 der Kosmische Alpha-Wolf.
- **Supabase:** [supabase/prestige_v10.sql](supabase/prestige_v10.sql) einmal im SQL-Editor ausführen. Es ergänzt
  `prestige_level` in `player_saves` (aus dem Spielstand berechnet), `dojo_leaderboard`, `dojo_weekly_leaderboard`,
  `arena_defenses` und `clan_members`. Bis das Skript läuft, liest und schreibt das Spiel einfach ohne die Spalte weiter.

- **Prestige-Fenster** (`src/components/PrestigeModal.tsx`), erreichbar über die breite Kachel „Alpha-Prestige“ im
  Hauptmenü (mit „!“, sobald eine Wiedergeburt bereitsteht):
  - Reiter **Wiedergeburt:** Kristall-Ausbeute live nach Quelle aufgeschlüsselt, Gegenüberstellung „Wird
    zurückgesetzt“ / „Bleibt erhalten“ mit den aktuellen Zahlen des Spielstands, Vorschau auf die nächste Stufe
    (Level-Cap, Gegner-Verstärkung, Abzeichen) und eine zweistufige Bestätigung.
  - Reiter **Skillbaum:** die fünf Upgrades mit Stufenbalken (0 bis 20), aktueller Gesamtwirkung und Preis der
    nächsten Stufe.
- Nach der Wiedergeburt springt die Weltkarte auf Welt 1 (1★). Angemeldete Spieler tragen die neue Prestige-Stufe
  sofort in Dojo-Bestenliste, Arena-Team und Rudel ein. Neben XP und Knochen zeigt das Hauptmenü das Abzeichen und die
  Alpha-Kristalle, sobald es welche gibt.

## Wirtschaft, Stage-Stärke und Gegner-Radar (v9.5, Schritt 2)

- **Belohnungen um rund 70 % gekürzt:**
  - Startgeschenk 300 Goldene Knochen (`START_BONES`). Alte Spielstände behalten ihren Kontostand.
  - Stage-XP: Der erste Sieg bringt den Stage-Wert einmal (90 XP in 1-1 bis 4.800 XP in 6-5, statt bisher doppelt),
    jede Wiederholung nur noch 50 % davon (`REWARD_RULES` in `src/data/stages.ts`).
  - Knochen: Der erste 1★-Sieg bringt 25 (Stage 1-1) bis 50 (Stage 6-5), jede Wiederholung 30 % davon.
    Der erste Sieg auf 2★ bringt 60 Knochen, auf 3★ 100 (plus Hundemarken wie bisher).
  - Stempelkarte und Sonntags-Truhe zahlen 30 % der alten Werte.
- **Magnification je Welt:** Die Gegner-Stärke (HP und Angriff) kommt jetzt aus einer Tabelle
  (`WORLD_MAGNIFICATION`), von Stage 1 bis Stage 5 der Welt linear ansteigend:

  | Welt | 1★ | 2★ (×1,8) | 3★ (×2,8) |
  |---:|---|---|---|
  | 1 | 100–150 % | 180–270 % | 280–420 % |
  | 2 | 170–250 % | 306–450 % | 476–700 % |
  | 3 | 280–400 % | 504–720 % | 784–1.120 % |
  | 4 | 450–650 % | 810–1.170 % | 1.260–1.820 % |
  | 5 | 700–1.000 % | 1.260–1.800 % | 1.960–2.800 % |
  | 6 | 1.100–1.600 % | 1.980–2.880 % | 3.080–4.480 % |

  Bosse bekommen zusätzlich ihren eigenen Boss-Faktor. Auf 2★ und 3★ rücken die Wellen außerdem 25 % schneller an.
- **Vorhut-Wellen:** Ab Stage 3 der Kampagne rennen die schnellsten Gegner der Stage schon nach 2 bis 4 Sekunden los
  (Welt 1: zwei, Welt 2 und 3: drei, ab Welt 4: vier). Wer am Anfang nur den Fressnapf levelt, verliert Hütten-HP.
- **Gegner-Radar mit Warnungen:** Jede Stage zeigt ihre Stärke in Prozent und Gefahren-Hinweise wie
  „⚠️ Flächenschaden“, „⚠️ Prozent-Schaden“, „⚠️ Metall-Panzerung“, „⚠️ Fern-Druckwelle“, „⚠️ Rückstoß“ und
  „💀 Sensenmann ab 3:00“. Dazu kommt das empfohlene Durchschnitts-Level fürs Deck im Vergleich zum eigenen Deck;
  ist das Rudel zu schwach, färbt sich der Hinweis rot.

## Legend-Gacha, Kapsel-Banner und Hütten-Design (v8.0, Schritt 2)

- **Neue Seltenheit „Legend Selten“** (0,5 %, hellblau-kristallene Kapsel mit eigener Fanfare). Legend-Hunde
  zählen wie Ultra-Seltene als „Uber“ (Stage-Regel NO_UBER, Live-Ticker), ein Duplikat bringt 2.500 XP und die
  True Form kostet 4 Gold- und 2 Regenbogen-Marken.
- **10 neue Banner-Hunde**, jeder mit Normal-, Evolutions- (Level 10) und True-Form-Optik (Level 20):

  | Banner | Hunde |
  |---|---|
  | ⚡ Elementar-Wächter (Konter gegen Fliegend und Gepanzert) | Donner-Terrier (Selten), Fels-Dogge (Super), Sturm-Spitz (Ultra) |
  | 🦖 Urzeit-Bestien (Flächenschaden und Boss-Killer) | Säbelzahn-Boxer (Selten), Mammut-Neufundländer (Super), Raptor-Terrier (Super), T-Rex-Bulldogge (Ultra) |
  | 🌌 Cyber- & Götter-Rudel | Cyber-Pinscher (Super), **Kosmischer Anubis-Wächter** (Legend), **Mecha-Fenrir der Weltenfresser** (Legend) |

  Der Anubis schießt einen Fernkampf-Strahl mit 100 % Einfrieren und 3× Schaden gegen Bosse und Katzen. Der
  Fenrir ist ein extrem schneller Krit-Panzerbrecher (60 % Krit) und immun gegen alle Statuseffekte (neue
  Fähigkeit `STATUS_IMMUNE`).
- **3 rotierende Kapsel-Banner** (`src/game/gacha.ts`): Jedes Banner enthält die allgemeinen Kapsel-Hunde plus
  seine eigenen Fokus-Hunde, die es nur dort gibt. 50 % jeder Seltenheit fallen auf die Fokus-Hunde, im Banner des
  Tages 75 %. Das Tages-Banner wechselt um Mitternacht, alle drei sind jederzeit wählbar. Legend-Seltene gibt es nur
  im Cyber- & Götter-Banner.
- **Hütten-Design** (neuer Tab im Zwinger-Menü, `src/game/houseSkins.ts`): Für Goldene Knochen gibt es dauerhafte
  Skins, die im Kampf gezeichnet werden. Nur der ausgerüstete Skin bringt seinen Bonus:

  | Skin | Preis | Bonus |
  |---|---|---|
  | 🏠 Standard-Hundehütte | gratis | – |
  | 🌃 Cyber-Neon-Bunker | 1.000 🦴 | +5 % kritischer Schaden für alle Hunde |
  | 🏯 Goldener Kaiser-Palast | 2.500 🦴 | +10 % XP aus allen Kämpfen |
  | 🚀 Galaktisches Raumschiff | 5.000 🦴 | −10 % Abklingzeit für alle Einheiten |

Alte Spielstände bekommen die Standard-Hütte; die neuen Hunde starten mit Level 1 und ohne Duplikate.
## Wirtschafts-Rebalance, Tech-Labor und Kampf-Booster (v8.0, Schritt 1)

Alle Kurven und Werte stehen in `src/game/economy.ts` und `src/game/boosters.ts`.

- **Level 50:** Hunde steigen bis Gesamtlevel 50 (gekaufte Level plus Plus-Level aus Duplikaten). Die
  XP-Kosten sind gestaffelt: Level 1 bis 10 günstig, 11 bis 20 moderat, ab 21
  `Math.floor(basisKosten * 1.22^(level - 1))`.
- **Zwinger-Rang:** Summe der Level aller eigenen Hunde. Alle 25 Ränge gibt es einen dauerhaften Meilenstein im
  Wechsel: Start-Leckerlis (+500 bei Rang 25, danach +200), +5 % Hunde-HP, +5 % Hunde-Angriff und ein
  Knochenpaket (1.500 🦴). Pakete werden beim nächsten Speichern automatisch gutgeschrieben, jedes genau
  einmal (`rankRewardsPaid`). Der Knopf im Hauptmenü öffnet die Meilenstein-Liste.
- **Technologie-Labor** (je bis Level 30): Hütten-Panzerung (Hütten-HP), Fressnapf-Turbo (Regeneration),
  Leckerli-Silo (+3 % Max-Leckerlis pro Level), Wissenschafts-Halsband (+3 % XP pro Level, bis +90 %),
  Schatz-Spürnase (+2 %-Punkte Schatz-Fundchance pro Level) und Turm-Kühlung (−1,5 % Aufsatz-Ladezeit pro Level).
  Die bisherigen Hütten- und Napf-Upgrades laufen als die ersten beiden Techs weiter.
- **XP-Opferschrein:** Überschüssige XP in Stufen zu 10.000, 100.000 oder 500.000 spenden. Level n braucht
  insgesamt 10.000 × (1 + 2 + … + n) XP, höchstens Level 20. Jedes Level bringt +0,5 % Super-/Ultra-Chance in
  Kapseln (zu 80/20 verteilt) und +2 % Chance auf Bonus-Hundemarken in Events.
- **Kampf-Booster** in der Kampfvorbereitung von Stages und Events (nicht im Dojo, in der Saison oder in der
  Arena). Bezahlt wird beim Start, „Nochmal spielen" startet ohne Booster:

  | Booster | Kosten | Wirkung |
  |---|---|---|
  | 📡 100%-Schatz-Radar | 150 🦴 | Sieg bringt garantiert den Gold-Schatz (nur Kampagnen-Stages) |
  | 🍲 Max-Napf-Start | 100 🦴 | Fressnapf beginnt auf Level 8 |
  | 🛡️ Festungs-Schild | 50 🦴 | Hundehütte startet mit +30 % Bonus-HP (ersetzt ab v13 die Auto-Rudel-CPU, die jetzt kostenlos ist) |
  | 🎯 Scharfschützen-Hund | 100 🦴 | Alle 8 s ein Krit-Schuss vom Hüttendach auf den stärksten Gegner mit Rückstoß (Bosse bleiben stehen) |

Alte Spielstände bleiben gültig: Fehlende Techs starten bei 0, Schrein und Rang-Auszahlung bei 0, Hütte und
Napf behalten ihr Level. Der Supabase-Cloud-Save speichert den Stand weiter als JSON in `player_saves`.
## Endgame: Welten 4 bis 6 (v7.0, Schritt 1)

Nach dem Thronsaal des Imperators geht die Kampagne mit 15 neuen Stages (`w4-1` bis `w6-5`) weiter.

| Welt | Schauplatz | Welt-Schatz (alle 5 Schätze in Gold) |
|---|---|---|
| 4 | Cyber-Katzen-Labor | Quantum-Napf: +20 % Max-Leckerlis, +300 Start-Leckerlis |
| 5 | Vulkan & Geister-Schlucht | Phönix-Halsband: −15 % Spawn-Cooldown aller Hunde |
| 6 | Katzen-Mondstation | Kosmischer Sternenknochen: +25 % Krit-Schaden, +25 % Frost- und Bremsdauer |

Wie bei Welt 1 bis 3 wirkt der Bonus erst mit allen 5 Schätzen der Welt und skaliert mit ihrer Qualität
(Bronze ⅓, Silber ⅔, Gold voll).

**Neue Gegner:**

| Gegner | Attribute | Besonderheit |
|---|---|---|
| Cyber-Kater | Gepanzert, Katze | Extrem schnell, Metallpanzer: ohne Krit nur 1 Schaden |
| Samurai-Luchs | Katze | Gewaltiger Katana-Schaden, `KNOCKBACK_IMMUNE` (kein Rückstoß, kein Schubsen) |
| Alchemisten-Perser | Boss | Fernkampf, Gift-/Eisflaschen mit Spritzbereich; Eis friert Hunde 1,5 s ein |
| Katzen-Zeppelin | Fliegend, Boss | Größte Reichweite, Bomben mit Flächenschaden und Verlangsamung |
| Galaktischer Sphinx-Gott | Boss, Fliegend | Finalboss: Druckwelle alle 8 s, ruft bei 66 % und 33 % HP Cyber-Kater und Samurai-Luchse |

**Boss-Trigger nach Basis-HP.** Stages können Bosse an eigene Schwellen der Gegner-Basis binden (`bossTriggers`,
z. B. 80 %, 50 %, 20 %). Bosse mit gleicher Schwelle erscheinen gemeinsam, ein Treffer über mehrere Schwellen ruft
alle fälligen Bosse. Beispiele: Dr. Meowenstein bei 70 % und Cyber-Kater-Alpha (Elite) bei 40 % in Stage 4-5,
die Sternen-Garde 6-3 mit allen früheren Welt-Bossen bei 80/65/50/35/20 %. Stages ohne Trigger behalten den
bisherigen Auftritt bei 70 %.

**Stage-Regeln** (im Gegner-Radar, in der Kampfvorbereitung und im Kampf sichtbar):
`MAX_DEPLOY_10` erlaubt höchstens 10 eigene Hunde gleichzeitig auf dem Feld, `NO_UBER` sperrt Ultra-Seltene
(Deck-Prüfung vor dem Start, gesperrte Slots im Kampf), `FAST_ENEMY_SPAWN` halbiert Wellen- und Spawn-Abstand.

Alte Spielstände bleiben gültig: Neue Stage-IDs werden einfach ergänzt, Welt 4 öffnet sich nach Stage 3-5.

## 3-Sterne-System und Endgame-Kulissen (v7.0, Schritt 2)

Jede Welt lässt sich auf drei Sterne-Stufen spielen. Der Umschalter sitzt in der Weltkarte direkt unter den
Welt-Reitern. Er zeigt den Fortschritt je Stufe und sperrt Stufen, die noch nicht offen sind.

| Stufe | Freischaltung | Gegner-HP und -Angriff | Erster Sieg auf der Stufe |
|---|---|---|---|
| 1★ | sofort (Kampagnen-Kette) | Welt-Magnification | Stage-XP und 25–50 Knochen, Schatz sicher |
| 2★ | alle 5 Stages der Welt auf 1★ | 1,8× davon, 25 % schnellere Wellen | 60 Knochen, 2 Silber- und 1 Gold-Marke |
| 3★ | alle 5 Stages der Welt auf 2★ | 2,8× davon, 25 % schnellere Wellen | 100 Knochen, 1 Regenbogen-Marke |

Auf 2★ und 3★ beginnt die Stage-Kette in jeder Welt neu bei Stage 1. Der erste Sieg bringt die volle Stage-XP,
Wiederholungen die Hälfte; der Welt-Schatz kann wie bei jedem Wiederholungs-Sieg gefunden oder verbessert werden.
Die Stufe skaliert über `starStage()` die Werte `enemyScale` und `bossScale` der Stage, also auch Bosse, Elites
und Boss-Trigger. Die Knoten der Karte zeigen das beste Ergebnis (☆☆☆ bis ★★★).

Der Fortschritt wird je Stufe gespeichert: `clearedStages` (1★, unverändert für alte Spielstände),
`clearedStagesStar2` und `clearedStagesStar3`. Fehlen die neuen Listen in einem alten localStorage- oder
Supabase-Spielstand, starten sie leer.

**Eigene Kampf-Kulissen** (`StageTheme.skyline`):

- `lab` (Welt 4): Laborwand mit Raster, Rohre, flackernde Neonröhren, Klon-Tanks mit schwebenden Katzen-Klonen und Blasen, blinkende Konsolen, Geländer mit Warnstreifen und ein Gitterrost-Boden.
- `volcano` (Welt 5): zwei Vulkane mit Rauchsäule, Lavaströmen und ausgeworfenen Lavabrocken, Aschewolken, treibende Geisterlichter, aufsteigende Glut, verkohlte Pfähle und ein Ascheboden mit glühenden Rissen.
- `moon` (Welt 6): dichter Sternenhimmel mit Sternschnuppe, die Erde mit ziehenden Kontinenten, Wolken und Nachtseite, eine Mondbasis mit Glaskuppeln, Funkmast und Satellitenschüssel, Kraterhügel, Leitbaken mit Lauflicht und ein Regolith-Boden mit Kratern.

## Arena-Rache, Live-Ticker und Rudel-Clans (v6.0)

Drei soziale Systeme über Supabase. Ohne Server oder ohne Anmeldung laufen alle drei mit lokalen Demo-Daten.

**Arena-Rache.** Jeder online gewertete Arena-Angriff landet im Kampflog (`arena_battles`), mit dem Deck des
Angreifers. Im Arena-Menü zeigt der Tab **Verteidigungs-Log** die letzten 20 Angriffe auf den eigenen Zwinger.
Bei verlorenen Verteidigungen pulsiert **RACHE! (2x Punkte)**: Der Rückkampf läuft gegen genau das gespeicherte
Angriffs-Deck, ein Sieg bringt +50 statt +25 Arena-Punkte und markiert den Eintrag als gerächt. Offene Rachen
zeigt der Arena-Knopf im Hauptmenü mit einem roten Ausrufezeichen. Offline greifen jeden Tag neue KI-Rudel an.

**Live-Jubel-Ticker.** Ganz oben im Hauptmenü läuft ein Nachrichtenband mit großen Erfolgen aller Spieler:
Ultra-Seltene aus Kapseln (regenbogenfarben), True Forms auf Level 20 (gold), besiegte Rudel-Bosse und Welle 15+
im Dojo. Angemeldete Spieler mit Zwinger-Name schreiben ihre Erfolge in `global_ticker_events`; der Ticker lädt
die letzten 15 Meldungen und hört per Supabase Realtime (`postgres_changes`, INSERT) auf neue. Offline zeigt er
Demo-Meldungen und die eigenen Erfolge.

**Rudel-Clans.** Der Knopf **Rudel-Clan** öffnet das Clan-Fenster: offene Rudel suchen (Mitglieder X/20,
Mindest-Wertung, Truhen-Fortschritt) oder für 500 Goldene Knochen ein eigenes gründen (Name, Kürzel `[TAG]` mit
3–4 Zeichen, Pfoten-Wappenfarbe). Mitglieder sammeln gemeinsam Wochenpunkte:

| Quelle | Rudel-Punkte |
|---|---|
| Kampagnen-Sieg | +50 |
| Arena-Sieg / Rache-Sieg | +100 / +200 |
| Dojo-Lauf | Punktestand ÷ 200 (höchstens 1.500) |

Die **Sonntags-Truhe** hat fünf Stufen: 2.500 Punkte (45 🦴 + 300 XP), 7.500 (90 🦴 + 2× Bronze),
15.000 (150 🦴 + 2× Silber), 30.000 (270 🦴 + 1× Gold) und 50.000 (450 🦴 + 1× Regenbogen).
Sonntags (montags nachträglich für die Vorwoche) öffnet jedes Mitglied mit mindestens 100 eigenen Wochenpunkten
die erreichte Truhe, einmal pro Woche. Der Schalter **Sonntag simulieren (Test)** im Clan-Fenster öffnet sie sofort.
Online gilt das Rudel auf dem Server, offline ein lokales Rudel im Spielstand.

**Supabase:** `supabase/social_v6.sql` legt `arena_battles`, `global_ticker_events`, `clans` und `clan_members`
an, mit RLS, Realtime für den Ticker und den Server-Funktionen `arena_attack`, `clan_create`, `clan_join`,
`clan_leave`, `clan_add_points` und `clan_claim_chest`. Wertung, Rudel-Punkte und Truhen schreibt das Spiel
nur über diese Funktionen; der Server prüft Abklingzeiten, Mitgliedschaft und Wochengrenzen.

## True Form und Hütten-Aufsätze (v5.0, Phase 1)

**True Form (Stufe 3):** Ab Gesamtlevel 35 (seit v9.5, vorher 20; Level plus Bonus-Level) lässt sich im Zwinger die True Form
freischalten. Sie kostet Hundemarken je nach Seltenheit (Basis 5× Bronze + 2× Silber, Selten 4× Silber + 1× Gold,
Super 3× Silber + 2× Gold, Ultra 3× Gold + 1× Regenbogen, Exklusiv 2× Gold + 1× Regenbogen) und gibt
+25 % HP und Schaden auf die Evolution, dazu eine stärkere Fähigkeit (`TRUE_FORMS` in `src/game/config.ts`).
Auf dem Canvas trägt sie eine kosmische Aura, leuchtende Flügel, einen Heiligenschein und kreisende Sterne.
Zwischen Normal, Evolution und True Form kann jederzeit gewechselt werden.

**Hütten-Aufsätze:** Die feste Bell-Kanone ist jetzt einer von vier Aufsätzen, die vor jedem Kampf gewählt
und im Zwinger mit XP bis Level 10 ausgebaut werden (+15 % Wirkung pro Level):

| Aufsatz | Ladezeit | Wirkung (Level 1) |
| --- | --- | --- |
| Mega-Bell-Kanone | 30 s | 130 Schaden an allen Gegnern, Rückstoß |
| Hydranten-Werfer | 36 s | Wasserwelle: 2,5 s Einfrieren, 40 Schaden, löscht Boss-Druckwellen |
| Katzenminze-Katapult | 32 s | alle Gegner 5 s langsam und −30 % Schaden |
| Knochen-Mörser | 24 s | 700 Krit-Schaden am vordersten Gegner, durchschlägt Panzerung |

Bosse sind wie bei allen Statuseffekten nur halb so lange eingefroren bzw. verlangsamt.

**Supabase:** `supabase/arena_season.sql` legt die Tabellen für Zwinger-Arena (`arena_defenses`) und
wöchentliche Dojo-Saisons (`dojo_weekly_leaderboard`) an. Die Arena-Wertung ändert sich nur über die
Funktion `arena_record_battle`, Saison-Einträge nur in der laufenden Kalenderwoche.

## Event-Kalender (v5.0, Phase 2)

Im Hauptmenü öffnet der Knopf **Event-Kalender** das Event des Tages (nach `new Date().getDay()`):

| Tag | Event | Inhalt |
| --- | --- | --- |
| Mo, Do | Knochenjagd | 3 Stufen (Leicht, Mittel, Schwer) mit dreifacher XP: 900, 2100 und 4500 XP |
| Di, Fr | Marken-Prüfung | 3 Stufen mit garantierten Hundemarken: 3× Bronze (50 % +1 Silber), 2× Bronze + 2× Silber (35 % +1 Gold), 2× Silber + 1× Gold (20 % +1 Regenbogen) |
| Mi | Dojo-Boost | doppelte Goldene Knochen für jeden Dojo-Durchgang, auch für die Rang-Prämien |
| Sa, So | Verrückte Rudel-Bosse | ein Schatten-Boss, der jede ISO-Kalenderwoche wechselt: Dackel, Mops, Windhund; dazu 1× Gold-Marke pro Sieg |

Der erste Sieg gegen einen Rudel-Boss schaltet den passenden **Verrückten Hund** als Einheit frei:
billig, extrem schnell und mit sehr hoher Angriffsrate. Verrückte Hunde gibt es nicht in Kapseln, und sie
haben eigene Evolutionen und True Forms. Auf dem Canvas sind sie schwarze Schatten-Silhouetten mit leuchtend
violetten Augen, violetten Rauchschwaden und Tempo-Streifen. Die Bosse sind größer gezeichnet.

Für Tests lässt sich im Kalender **Wochentag simulieren** einschalten und jeder Tag antippen. Die
Simulation gilt auch für den Dojo-Boost und endet beim Neuladen der Seite.

## Zwinger-Arena und Dojo-Saisons (v5.0, Phase 3)

**Zwinger-Arena (asynchrones PvP):** Im Arena-Menü stellst du ein Verteidigungs-Team aus bis zu 5 Hunden
in Spawn-Reihenfolge auf und lädst es nach Supabase hoch (`arena_defenses`, mit Form und Gesamtlevel jedes
Hundes). „Gegner suchen" lädt bis zu 3 echte Teams mit ähnlicher Wertung (±200, Start 1000). Fehlen Spieler
oder ist der Server nicht erreichbar, springen KI-Rudel ein, deren Level sich nach deinem Team und der Wertung
richtet. Im Kampf (Modus `ARENA`) steht gegenüber eine gespiegelte Rivalen-Hütte. Sie schickt die gegnerischen
Hunde strikt in der festgelegten Reihenfolge, sobald ihre eigene Leckerli-Kasse reicht. Ihr Fressnapf steigt
alle 22 Sekunden, ihr Regenerations-Upgrade und ihre Hütten-HP folgen dem Team-Level. Ein Sieg bringt +25
Arena-Punkte, 60 bis 200 Goldene Knochen (mehr gegen Stärkere) und 250 XP, eine Niederlage −15 Punkte und
60 XP. Nach 5 Minuten gewinnt die Hütte mit dem höheren HP-Anteil. Angemeldet wertet der Server jeden Kampf
über `arena_record_battle`, sonst zählt die Wertung nur lokal.

**Wöchentliche Dojo-Saisons:** Jede ISO-Kalenderwoche ist eine Saison (`season_id` wie `2026-W50`) mit
Live-Countdown bis Sonntag 23:59. Im Saison-Dojo gilt eine Regel, die nach Wochennummer rotiert:

| Regel | Name | Wirkung |
| --- | --- | --- |
| A | Basis & Selten | nur Basis- und Seltene Hunde |
| B | Leichtgewicht | nur Hunde bis 450 Leckerlis |
| C | Turbo-Fütterung | doppelte Leckerli-Regeneration |

Ein Saison-Durchgang zählt zusätzlich wie ein normaler Dojo-Durchgang (Rang, Rekord, Dojo-Boost am Mittwoch).
Der Wochen-Bestwert landet in `dojo_weekly_leaderboard`. Ab Montag zeigt die Saison-Ansicht die Belohnung
der Vorwoche: Top 10 bekommt 1500 Knochen, 2× Gold und 1× Regenbogen; Top 50 bekommt 600 Knochen,
2× Silber und 1× Gold; jede Teilnahme bringt 150 Knochen und 2× Bronze. Jede Saison wird nur einmal ausgezahlt.
Ohne Server rechnet eine lokale Saison-Liste mit KI-Rivalen.

**Wichtig:** Arena und Saison-Rangliste brauchen `supabase/arena_season.sql` im Supabase-Projekt. Ohne die
Tabellen läuft beides im Offline-Modus mit KI-Gegnern weiter.

## 3 Welten mit 15 Stages (v4.3)

Die Kampagne steht in [src/data/stages.ts](src/data/stages.ts):

| Welt | Stages | Stimmung | Welt-Bonus |
| ---- | ------ | -------- | ---------- |
| 1 Vorstadt & Stadtpark | Vorgarten-Patrouille, Postboten-Alarm, Hinterhof-Scharmützel, Staubsauger-Invasion, Park-Showdown (Ober-Kater) | Tag, Bäume | +15 % Leckerli-Tempo |
| 2 Großstadt & Baustelle | Tauben-Plage, Blechlawine, Rushhour-Chaos, Tierarzt-Praxis (Dr. Spritze), Dachgarten-Belagerung (Doppel-Boss) | Abend, Hochhäuser, Kräne | +15 % Hunde-HP |
| 3 Das Katzen-Imperium | Schatten-Gasse, Drohnen-Schwarm, Stahl-Bunker, Die Leibgarde (Elite-Gegner), Thronsaal des Imperators | Nacht, Neon | +15 % Hunde-Angriff |

Neue Gegner:

- **Blech-Mülltonne** (gepanzert): dreifache Roboter-HP, schubst zurück. Nur Krit-Hunde kommen durch.
- **Ninja-Kater** (Katze): sehr schnell, weicht jedem 3. Treffer aus („AUSGEWICHEN").
- **Laserpointer-Drohne** (fliegend): Laser über 220 Einheiten, bremst getroffene Hunde mit 35 % Chance.
- **Imperator-Kater** (Katze + Boss): Endboss mit Druckwelle alle 11 s, ruft alle 14 s zwei Ninja-Kater.
- **Elite-Gegner** in der Leibgarde: 2,6-fache Werte, größer gezeichnet, goldene Krone, dreifache Leckerli-Beute.

**Welt-Schätze:** Jede Stage hat einen Schatz. Der erste Sieg findet ihn garantiert, jeder weitere Sieg mit
50 % Chance. Qualität: Bronze (55 %), Silber (33 %), Gold (12 %). Ein besserer Fund ersetzt einen schwächeren.
Sind alle 5 Schätze einer Welt gefunden, wirkt der Welt-Bonus dauerhaft in Kampagne und Dojo:
15 % mal die durchschnittliche Kraft der Schätze (Bronze 33 %, Silber 66 %, Gold 100 %). Alles in Gold = +15 %.

**Alte Spielstände:** Geschaffte Stages der alten 4-Stage-Kampagne werden beim Laden übertragen
(Vorgarten → 1-1, Postweg → bis 1-2, Hof des Ober-Katers → Welt 1, Praxis Dr. Spritze → bis 2-4).

**Globale Dojo-Bestenliste:** [supabase/dojo_leaderboard.sql](supabase/dojo_leaderboard.sql) einmal im
SQL-Editor ausführen (nach `setup.sql`). Jeder darf lesen, nur der eigene Eintrag ist schreibbar, Punkte
sind auf 0 bis 10.000.000 begrenzt und können per Update nie sinken.

**Weltkarte:** Drei Welt-Tabs (gesperrte Welten mit 🔒), darunter ein Pfad mit 5 Stage-Knoten im Farbthema der
Welt. Geschaffte Stages tragen einen Haken und eine goldene Spur, die aktuelle Stage pulsiert, Boss- und
Elite-Stages zeigen eine Krone, gefundene Schätze ein Abzeichen in Bronze, Silber oder Gold. Ein Klick auf
einen Knoten zeigt Details: Gegner-Radar, Belohnung, Hunde-Preis, Schatz-Status und „Kampf vorbereiten".
Darunter das Schatz-Regal der Welt mit dem aktiven Welt-Bonus.

**Bestenliste im Spiel:** „🏆 Globale Bestenliste" im Dojo-Bereich öffnet die Top 50 nach Punkten mit Pokalen
für die Plätze 1–3, Name, Welle, Punkten und Deck-Hunden. Der eigene Platz steht fest unten
(„Dein Rang: #12 – 48.250 Pkt."). Beim ersten Öffnen wählst du einen **Zwinger-Namen** (3–16 Zeichen,
Buchstaben, Ziffern, Leerzeichen, - und _); ändern lässt er sich dort oder im Konto-Dialog. Angemeldet wird
jeder neue Dojo-Rekord automatisch mit Welle und Deck hochgeladen, ebenso nach dem Login und nach dem
Namenswechsel. Ohne Supabase zeigt die Liste 18 KI-Rivalen, zwischen die dein Rekord einsortiert wird.

## Tägliche Belohnung (7-Tage-Stempelkarte)

Öffnet man das Spiel an einem neuen Kalendertag, erscheint die Stempelkarte von selbst; sonst über
den 🎁-Knopf oben rechts. Verpasste Tage setzen nichts zurück, der nächste Stempel rückt nur um eins vor.
Nach Tag 7 beginnt die Karte wieder bei Tag 1. Gespeichert werden `lastClaimDate` (YYYY-MM-DD, lokale Zeit)
und `dailyStep` (zuletzt gestempelter Tag, 0 bis 7); ältere Spielstände bekommen die Felder automatisch.

| Tag | Belohnung |
|----:|-----------|
| 1 | +150 XP |
| 2 | +45 Goldene Knochen |
| 3 | +360 XP |
| 4 | +90 Goldene Knochen |
| 5 | +750 XP |
| 6 | +150 Goldene Knochen |
| 7 | +450 Goldene Knochen, beim ersten Mal dazu der exklusive **Goldene Wachhund** |

Der Goldene Wachhund (Allround-Wächter, 750 Leckerlis, 20 % Krit, immun gegen Boss-Druckwellen;
Evolution Platin-Wachhund mit Flächenangriff und 30 % Krit) kommt nicht in Kapseln vor.

## Account und Cloud-Save (Supabase)

Ohne Konfiguration läuft alles im Gast-Modus mit `localStorage`. Für den Cloud-Save:

1. In Supabase ein Projekt anlegen und [supabase/setup.sql](supabase/setup.sql) im SQL-Editor ausführen.
   Das legt die Tabelle `player_saves` (`user_id`, `save_data` als JSONB, `updated_at`) mit
   Row Level Security an: Jeder angemeldete Benutzer liest und schreibt nur seine eigene Zeile.
2. `.env.example` nach `.env.local` kopieren und `VITE_SUPABASE_URL` sowie `VITE_SUPABASE_ANON_KEY`
   eintragen (nur den öffentlichen anon-Key, nie den service_role-Key). Dev-Server neu starten.
3. Im Hauptmenü über „☁️ Account / Cloud-Save“ registrieren oder anmelden.

Nach dem Login wird der lokale Stand hochgeladen. Liegt in der Cloud schon ein anderer Stand, fragt ein
Dialog, ob der Cloud-Stand geladen oder der lokale hochgeladen werden soll. Danach wird nach jedem
gewonnenen Kampf, jedem Dojo-Durchgang, jeder Kapsel-Ziehung und jeder Tagesbelohnung im Hintergrund
synchronisiert; im Konto-Dialog gibt es zusätzlich „Jetzt synchronisieren“.

Hinweis zur Ein-Datei-Version `sofort-spielen.html`: Die Supabase-Werte werden beim Build eingebaut.
Ohne sie ist auch diese Datei ein reines Offline-Spiel.

## Game Feel: Animationen, Skins und Sound (v4.1)

Rein optisch und akustisch. Balancing-Werte und die `localStorage`-Struktur sind unverändert;
die Lauf-Simulationen liefern dieselben Ergebnisse wie in Meilenstein 3.

- **Vier Animationsphasen:** WALK mit Squash & Stretch, wackelnden Ohren und wedelndem Schwanz;
  WINDUP mit Zurücklehnen, Ducken und Aufleuchten; ATTACK mit Krallen-Bögen bzw. Bissen im Nahkampf,
  Geschossen (Rockstar-Pudel: E-Gitarren-Schallwellen, Schatten-Chihuahua: doppelte Wurfsterne)
  und Druckwellen-Ringen bei Flächenangriffen und Boss-Auftritten; KNOCKBACK als Rückwärtssalto
  entlang der Wurfparabel mit kreisenden Sternchen.
- **Status:** FREEZE als durchsichtiger Eisblock mit Kristallzacken, SLOW als violette Ringe
  um die Füße mit Schnecke, ARMORED mit metallischem Glanzstreifen und grauem Schild beim Abblocken,
  CRIT mit gelbem Blitz und 40 ms Hitstop.
- **Popups:** normal weiß, Krit als gelbes „CRIT!“, 3×-Konter als orangerotes „3x KONTER!“,
  abgeblockt als kleine graue 1.
- **Bildschirmwackeln** bei Bell-Kanone, Boss-Druckwellen und zerstörter Basis.
- **Parallaxe:** Himmel, Sonne, ferne und nahe Wolken, Stadt- oder Baum-Silhouette (je Stage),
  Hügel, Zaun und Wiese mit Pfotenspur, die beim Wackeln unterschiedlich stark mitgehen.
- **Basen** unter 50 % HP zeigen Risse und Rauch und wackeln bei Treffern heftiger.
- **Evolutions-Skins** mit goldener Partikel-Aura: Brötchen und Senf (Dackel), silberner Topfhelm und
  Wappenschild (Mops), Neon-Visier und blaue Schlieren (Windhund), pinker Irokese, Sonnenbrille und
  E-Gitarre (Pudel), Krone, roter Umhang und großes Goldfass (Bernhardiner), Ninja-Maske, roter Schal
  und Wurfsterne (Chihuahua), Kabuto-Hörnerhelm und leuchtendes Katana (Shiba), roter Helm mit
  Blaulicht und Wasserkanone (Dalmatiner), Eiskristall-Krone und Schneeflocken-Aura (Husky),
  drei fletschende Köpfe mit glühenden Augen und Feuermähne (Cerberus).
- **`SoundManager`:** Oszillatoren plus gefiltertes Rauschen über einen Master-Gain. Spawn-Plopp,
  Münz-Klimpern beim Napf-Ausbau, Menü-Klick, dumpfer Treffer, metallisches „Pling“ bei Panzerung,
  Krit-Boom, Kanonen-Bellen mit Sweep, Boss-Sirene, Trommelwirbel beim Kapsel-Wackeln, eigene
  Fanfaren-Akkorde für selten, super-selten und ultra-selten, kurze Sieges- und Niederlagenmelodie.
  Der erste Klick schaltet den AudioContext frei; der Ton-Knopf sitzt auf jedem Bildschirm oben rechts.

## Feinschliff und Balancing (v4.0, Meilenstein 3)

- **Gewichtete Deck-Empfehlung:** Konter zählen jetzt nach Wirkung. 3 = besiegt das Attribut
  (3× Schaden, Krit gegen Panzer), 2 = deutlich besser (stark, resistent), 1 = nur Unterstützung
  (Verlangsamen, Einfrieren, Rückstoß, Druckwellen-Immunität). Dazu kommt, wie häufig ein Attribut
  in der Stage vorkommt. Vorher galt zum Beispiel der Rückstoß des Dalmatiners als Panzer-Konter;
  damit starben Saugroboter nie. Im Radar steht ein Attribut mit nur unterstützenden Kontern gelb
  als „nur Unterstützung".
- **Stage 3 entschärft:** Briefträger kommen nur noch jede vierte Welle (sie stauten sich zu acht
  bis zehn hinter dem Boss), Wellen alle 15 statt 13 Sekunden, Ober-Kater 1,3× statt 1,6× stark.
- **Schmale Fenster und Handys:** Unter 1024 Pixel Breite stehen Leckerlis, Welle oder Timer und die
  Knöpfe als eigene Leiste über dem Spielfeld statt darauf. Unter 640 Pixel stehen Fressnapf und
  Bell-Kanone nebeneinander, die fünf Slots als Raster darunter. Pause, Sieg, Niederlage und das
  Dojo-Zeugnis liegen über dem ganzen Fenster und werden nicht mehr abgeschnitten.

**Simulierter Spielverlauf.** Ein Bot spielt immer die nächste offene Stage mit dem empfohlenen Deck,
spielt nach jeder Niederlage eine Dojo-Runde, kauft jeweils das billigste Upgrade und zieht Kapseln.
In zehn Läufen schaffte er die ganze Kampagne nach 18 bis 54 Kämpfen (Dojo-Runden mitgezählt):

| Stage | geschafft nach | Ø Hunde-Level |
| ----- | -------------- | ------------- |
| 1 Der Vorgarten | 1 Kampf | 1 |
| 2 Der Postweg | 2 bis 16 Kämpfen | 2 bis 3 |
| 3 Hof des Ober-Katers | 3 bis 17 Kämpfen | 3 bis 4 |
| 4 Praxis Dr. Spritze | 18 bis 54 Kämpfen | 6 bis 8 |

Dojo-Rekorde lagen dabei zwischen 69.000 und 141.000 Punkten. Die Alpha-Legende (150.000) hat der
Bot nie erreicht; sie bleibt ein Ziel für Fortgeschrittene. Ohne Chihuahua (Krit) sind Saugroboter
nicht zu knacken. Fehlt er nach der ersten 10+1-Ziehung, helfen Einzelkapseln aus den Knochen
der ersten Siege.

## Kampfvorbereitung, Bestenliste, Dojo-Sounds (v4.0, Meilenstein 2)

- **Kampfvorbereitung:** „Kampf vorbereiten" und „Dojo vorbereiten" öffnen vor jedem Kampf
  einen eigenen Bildschirm. Dort stehen das Gegner-Radar mit allen Gegnern und je Attribut
  die Hunde im Deck, die es kontern, oder ein rotes „kein Konter im Deck".
- **Deck-Builder:** Fünf Slots mit Tastennummer, Hunde lassen sich nach vorn oder hinten schieben
  und auf die Bank setzen. Im Zwinger darunter zeigt jeder Hund seine Konter als farbige Abzeichen.
  Konter gegen Gegner dieser Stage leuchten kräftig, Hunde mit passenden Kontern auf der Bank sind
  blau umrandet.
- **Empfohlenes Deck:** Ein Knopf stellt ein Deck aus eigenen Hunden zusammen: den günstigsten
  Hund als Blocker, dann gewichtet die besten Konter (siehe Meilenstein 3), sortiert nach Kosten.
- **Dojo-Bestenliste:** Die fünf besten Durchgänge mit Punkten, Welle, Datum, Rang und Deck
  stehen neben dem Dojo auf der Karte. Das Zeugnis nennt den Platz. Ein Rekord aus Meilenstein 1
  wird als erster Eintrag übernommen.
- **Dojo-Sounds:** Die letzten zehn Sekunden ticken hörbar, ab drei Sekunden lauter. Am Ende
  ertönt ein Gong. Ein neuer Rang wird mitten im Kampf mit Banner und Fanfare angekündigt.
- **Bellen:** Die Kapsel-Hunde bellen beim Losschicken jetzt eigene Töne,
  der Cerberus dreimal mit seinen drei Köpfen.
- Der Bernhardiner heißt wie in der Spezifikation jetzt **Bernhardiner-Titan**.

Die Konter-Auswertung steht in `src/game/deck.ts`, der Bildschirm in `src/components/PrepScreen.tsx`.

## Hundeschul-Dojo (v4.0, Meilenstein 1)

Eigener Endlosmodus, auf der Karte unter den Stages („Dojo betreten").
Die Engine läuft dafür mit `mode: 'DOJO'`, die Kampagne mit `mode: 'CAMPAIGN'`.

- **3:00 Minuten:** Der Countdown läuft oben in der Mitte. Endet die Zeit oder fällt die
  Hundehütte, wird abgerechnet.
- **Meister-Kratzbaum:** Rechts steht ein unzerstörbarer Kratzbaum (`invincible`). Jeder Schadenspunkt
  an Gegnern und am Kratzbaum zählt 1:1 als Punkt. Überschaden beim letzten Treffer zählt nicht.
- **Wellen:** Alle 25 Sekunden, oder 1,5 Sekunden nachdem eine Welle komplett besiegt ist, kommt die
  nächste. Die Rotation lautet Normal → Katze → Fliegend → Gepanzert → Boss → gemischter Schwarm,
  danach von vorn mit mehr Gegnern. HP und Schaden wachsen pro Welle um 25 %.
- **Bosse im Dojo:** Ober-Kater und Dr. Spritze wechseln sich in den Boss-Wellen ab. Eigene Festlegung:
  Sie kommen mit 30 % ihrer Kampagnenstärke, sonst wären sie in den ersten Runden unbesiegbar.
- **HUD:** Restzeit, Welle mit Thema, Live-Punkte und aktueller Rang mit Abstand zum nächsten.
- **Zeugnis:** Punkte, erreichte Welle, „NEUER HIGHSCORE!", Rang und Belohnung.

| Rang | ab Punkten | pro Durchgang | einmalig beim ersten Erreichen |
| ---- | ---------- | ------------- | ------------------------------ |
| Welpen-Anfänger | 0 | 40 XP | – |
| Fährtenleser | 6.000 | 120 XP, 20 Knochen | 150 Knochen |
| Wachhund-Meister | 40.000 | 250 XP, 40 Knochen | 300 Knochen |
| Alpha-Legende | 150.000 | 450 XP, 80 Knochen | 600 Knochen |

Gespeichert werden `dojoHighscore` und die bereits ausgezahlten Ränge (`dojoRanks`).
Die Regeln stehen in `src/game/dojo.ts`.

## Attribute und Konter (v3.0, Meilenstein 1)

Jeder Gegner trägt ein oder mehrere Attribute, im Kampf als farbige Raute über der Figur:

| Attribut | Farbe | Gegner |
| -------- | ----- | ------ |
| Normal | hellgrau | Wollmaus, Briefträger |
| Katze | orange | Straßenkater, Ober-Kater |
| Gepanzert | blau | Saugroboter |
| Fliegend | violett | Freche Taube |
| Boss | rot | Ober-Kater, Dr. Spritze |

- **Gepanzert:** Jeder Treffer ohne Krit macht exakt 1 Schaden, auch die Bell-Kanone.
  Nur ein Krit durchbricht die Panzerung.
- **Mops-Tank:** resistent gegen Katze (¼ Schaden erlitten).
- **Windhund:** 3-facher Schaden gegen Katze.
- **Bernhardiner:** 3-facher Schaden gegen Boss.
- **Pudel-Diva:** stark gegen Fliegend (1,5× Schaden, halber Schaden erlitten).
- **Chihuahua-Ninja:** 25 % Krit mit doppeltem Schaden.
- **Popups:** normal klein und weiß, Konter groß und orange mit Ausrufezeichen,
  Krit gelb mit Blitz, Panzerung und Resistenz klein in Grau bzw. Blau.
- **Deck:** Bis zu zehn Hunde, fünf Slots. Auf der Karte unter „Dein Rudel" legst du fest, wer mitkämpft.

Die Schadensformel steht als reine Funktion in `src/game/combat.ts`.

## Evolution, neue Gegner, Radar (v3.0, Meilenstein 2)

Ab Level 10 hat jeder Hund eine Evolutionsform mit eigener Optik und leuchtender Aura.
Im Menü „Zwinger & Upgrades" wechselst du frei zwischen Normal und Evolution.

| Hund | Evolution | Zusätzlich zu +25 % HP und Schaden |
| ---- | --------- | ---------------------------------- |
| Dackel | Hotdog-Dackel | +30 % statt +25 % HP |
| Mops-Tank | Ritter-Mops | resistent gegen Katze und Normal |
| Windhund | Cyber-Windhund | Angriff alle 0,55 s statt 0,8 s |
| Chihuahua-Ninja | Schatten-Chihuahua | 35 % Krit |
| Pudel-Diva | Rockstar-Pudel | Flächenangriff, 3× Schaden gegen Fliegend |
| Bernhardiner | Alpen-Kaiser | immun gegen Boss-Druckwellen |

- **Freche Taube** schwebt über dem Boden und wirft Federn aus mittlerer Distanz.
- **Tierarzt Dr. Spritze** ist der Boss von Stage 4 und schickt alle 9 Sekunden eine Druckwelle.
- **Stage 4 „Praxis Dr. Spritze"** ist für Level 8 bis 10 gedacht.
- **Gegner-Radar:** Jede Stage-Karte zeigt vor dem Kampf die vorkommenden Attribute und Gegner,
  seit v9.5 auch Stärke in Prozent, Gefahren-Warnungen und das empfohlene Deck-Level.

## Gacha und Kapsel-Hunde (v3.0, Meilenstein 3)

- **Goldene Knochen:** 300 als Startgeschenk, dazu 25 bis 50 für den ersten Stage-Sieg
  (Wiederholungen 30 % davon, seit v9.5).
- **Ziehung:** 1 Kapsel für 150 oder 10 + 1 Kapseln für 1.500 mit mindestens einem
  Super-Selten-Fund. Chancen: Selten 70 %, Super Selten 25 %, Ultra Selten 5 %.
- **Duplikate:** Im Kapsel-Bildschirm einlösen, entweder als +1 Bonus-Level (höchstens +10)
  oder gegen XP (150 / 400 / 1.000 je nach Seltenheit). Bonus-Level zählen für Werte
  und für die Evolution ab Gesamtlevel 10.
- **Start:** Dackel, Mops-Tank und Windhund. Die Pudel-Diva gibt es für Stage 1,
  den Bernhardiner für Stage 2. Ältere Spielstände behalten ihre sechs Hunde und
  bekommen das Startgeschenk nachträglich.

| Kapsel-Hund | Seltenheit | Fähigkeit | Evolution |
| ----------- | ---------- | --------- | --------- |
| Chihuahua-Ninja | Selten | 25 % Krit | Schatten-Chihuahua: 35 % Krit |
| Shiba-Samurai | Selten | Fläche, 40 % Verlangsamen gegen Katze und Normal | Shogun-Shiba: 60 % |
| Dalmatiner-Feuerwehr | Super Selten | Fernkampf, 50 % Rückstoß gegen Gepanzert und Fliegend | Inferno-Dalmatiner: Flächenangriff |
| Husky-Eismagier | Super Selten | mittlere Reichweite, 40 % Einfrieren gegen Fliegend und Katze | Arktis-Alpha-Husky: Flächenangriff |
| Cerberus-Welpe | Ultra Selten | Fläche, 3× Schaden gegen Boss und Katze, immun gegen Druckwellen | Höllenhund-Kaiser: +40 % HP und Schaden |

Statuseffekte: Verlangsamen halbiert das Tempo für 2 s, Einfrieren stoppt Bewegung und
Angriff für 1,5 s. Eigene Festlegung, nicht aus der Spezifikation: Bosse sind nur halb
so lange betroffen und lassen sich per Fähigkeit nicht zurückschleudern.

Die Ziehungs-Logik steht in `src/game/gacha.ts`, der Bildschirm in
`src/components/GachaScreen.tsx`.

## Starten

**Ohne Installation:** `sofort-spielen.html` per Doppelklick im Browser öffnen.
Die Datei ist ein fertiger Build des aktuellen Stands. Sie ändert sich nicht von selbst mit,
wenn du den Quellcode bearbeitest; `npm run build:single` erzeugt sie neu.

**Entwicklung (Node.js 20 oder neuer):**

```
npm install
npm run dev
```

`npm run build` prüft die Typen und legt einen Produktions-Build in `dist/` ab.

## Steuerung

| Aktion              | Maus                  | Taste |
| ------------------- | --------------------- | ----- |
| Hund aus Deck-Slot 1 bis 5 schicken | Slot anklicken | 1 bis 5 |
| Fressnapf aufwerten | Button unten links    | Q     |
| Hütten-Aufsatz auslösen | Button unten rechts | W     |
| Pause               | Button oben rechts    | P     |

## Aufbau

```
src/
  game/
    GameEngine.ts   reine Spiellogik: Bewegung, Kampf, Knockback, Wellen, Leckerlis
    combat.ts       Schadensformel: Attribute, Konter, Krit, Panzerung
    config.ts       Balancing-Werte für Hunde, Gegner, Fressnapf, Kanone, Boss, Elite
    kennel.ts       Zwinger-Name: Länge, erlaubte Zeichen, Fehlermeldungen
    progress.ts     XP, Knochen, Besitz, Level, Formen, Deck, Belohnungen, Schätze, Dojo-Zeugnis (reine Logik)
    dojo.ts         Dojo: Dauer, Wellen-Rotation, Skalierung, Ränge
    deck.ts         Konter je Hund, Deck-Abdeckung, Deck-Empfehlung
    gacha.ts        Kapsel-Ziehung: Kosten, Chancen, Garantie, Duplikate
    types.ts        gemeinsame Typen
    Renderer.ts     zeichnet den Engine-Zustand aufs Canvas
    sprites.ts      prozedurale Figuren
    SoundManager.ts Soundeffekte per Web Audio API (Oszillatoren und Rauschen)
    daily.ts        7-Tage-Stempelkarte
    arena.ts        Zwinger-Arena: Verteidigungs-Teams, KI-Rudel, Arena-Schauplatz, Wertung
    season.ts       Dojo-Saisons: Saison-ID, Countdown, Wochenregel, Platzierungs-Belohnungen
    clan.ts         Rudel-Clans: Punkte-Regeln, Sonntags-Truhe, Wochenwechsel, Demo-Rudel
    ticker.ts       Live-Ticker: Meldungsarten, Texte, Demo-Meldungen
  data/
    stages.ts       3 Welten, 15 Stages (Basis-HP, Wellen, Bosse, Elite, Farbthema, Belohnung),
                    Welt-Schätze und Welt-Boni, Migration alter Stage-IDs, Gegner-Radar
    events.ts       Event-Kalender: Wochenplan, Knochenjagd, Marken-Prüfung, Rudel-Boss-Rotation, Dojo-Boost
  components/
    EventCalendar.tsx  Event-Kalender mit Wochenplan, Event-Kämpfen und Wochentag-Simulation
    ArenaScreen.tsx Verteidigungs-Team, Gegnersuche, Arena-Rangliste und Verteidigungs-Log mit Rache
    ClanModal.tsx   Rudel suchen, gründen, Mitglieder, Wochenwertung und Sonntags-Truhe
    LiveTicker.tsx  Jubel-Ticker im Hauptmenü mit Supabase Realtime
    SeasonScreen.tsx  Saison-Countdown, Wochenregel, Saison-Rangliste, Wochen-Belohnung
    GameScreen.tsx  Canvas, Game-Loop und HUD
    UpgradeScreen.tsx  Upgrade-Menü
    PrepScreen.tsx  Kampfvorbereitung: Radar, Konter-Abdeckung, Deck-Builder
    GachaScreen.tsx Kapsel-Ziehung und Sammlung
    DailyRewardModal.tsx  Stempelkarte mit Abholen
    WorldMap.tsx    Weltkarte: Welt-Tabs, Stage-Pfad, Schatz-Regal, Stage-Details
    LeaderboardModal.tsx  globale Dojo-Bestenliste mit Zwinger-Name und eigenem Rang
    AuthModal.tsx   Anmelden/Registrieren, Konto-Status, Zwinger-Name, Konflikt-Dialog Cloud oder lokal
    UnitIcon.tsx    Porträts für die Slots
  lib/
    supabaseClient.ts  Supabase-Client aus den VITE_-Umgebungsvariablen (null im Gast-Modus)
    auth.ts         Anmelden, Registrieren, Abmelden, Sitzung, deutsche Fehlermeldungen
    leaderboard.ts  Bestenliste laden, Rekord hochladen, eigener Rang, KI-Rivalen offline
    arena.ts        Arena-Teams speichern und suchen, Angriff werten, Kampflog, Arena-Rangliste
    season.ts       Saison-Rangliste, Saison-Bestwert hochladen, eigener Saison-Platz, Offline-Saison
    clans.ts        Rudel suchen, gründen, beitreten, verlassen, Punkte melden, Truhe öffnen
    ticker.ts       Ticker laden, Erfolg melden, Realtime-Abo
  storage.ts        Speicher-Manager: localStorage und Cloud-Spielstand (player_saves)
supabase/
  setup.sql         Tabelle player_saves mit Row Level Security
  dojo_leaderboard.sql  globale Dojo-Bestenliste mit RLS, Score-Prüfung und Rang-Funktion
  arena_season.sql  Arena-Teams und wöchentliche Dojo-Saisons
  social_v6.sql     Kampflog, Live-Ticker mit Realtime, Rudel-Clans und Sonntags-Truhe
src/App.tsx         Hauptmenü mit Weltkarte, Bildschirmwechsel, XP-Verbuchung, Rekord-Upload
```

Die Engine kennt weder React noch das DOM. Sie bekommt beim Erzeugen Stage und
Upgrade-Level übergeben. React ruft `engine.update(dt)` im festen Zeitschritt auf,
liest pro Frame `getHudSnapshot()` und schickt Klicks über `deploy()`,
`upgradeBowl()` und `fireCannon()` an die Engine.

## Balancing

Einheiten-Werte stehen in `src/game/config.ts`, Stage-Werte in `src/data/stages.ts`,
Upgrade-Kosten und -Wirkung in `src/game/progress.ts`. Reines Dackel-Spammen verliert überall.

Die Stage-Stärken sind per Simulation abgestimmt (Bot-Spieler, der Upgrades kauft, Kapseln zieht und
die Deck-Empfehlung nutzt). Ungefähres Gesamtlevel des Decks beim ersten Sieg:

| Welt | Stage 1 | Stage 2 | Stage 3 | Stage 4 | Stage 5 |
| ---- | ------- | ------- | ------- | ------- | ------- |
| 1 | Start | 3 | 3 bis 4 | 4 | 4 bis 5 |
| 2 | 5 | 6 | 5 | 6 bis 7 | 8 |
| 3 | 10 (Evolution) | 10 bis 11 | 11 | 11 bis 12 | 12 bis 13 |

Die ganze Kampagne dauert im Mittel etwa 45 Kämpfe (Spanne 33 bis 120).

## Fortschritt (Meilenstein 3)

- **XP:** Der erste Sieg bringt die Stage-Belohnung, jede Wiederholung die Hälfte (seit v9.5).
  Eine Niederlage bringt bis zu 30 % der Wiederholungs-XP, je nach Schaden an der Gegner-Basis.
- **Upgrades:** Jeder eigene Hund (+12 % HP und Schaden pro Level), die Hundehütte
  (+20 % HP) und die Leckerli-Regeneration (+8 %) lassen sich bis Level 10 steigern.
- **Stages:** Stage 2 und 3 öffnen sich, sobald die Stage davor geschafft ist.
- **Speichern:** Der Stand liegt im Browser unter dem Schlüssel `battle-dogs-progress-v1`
  und lässt sich im Upgrade-Menü zurücksetzen.
- Alle Stages nutzen dieselbe Gegner-Basis-Grafik; sie unterscheiden sich in Farbthema,
  Wellen und Stärke.

## Neu in Meilenstein 2

- **Pudel-Diva** (Fernkampf) und **Bernhardiner** (Flächenschaden) als Slots 4 und 5.
- **Briefträger** wirft Briefe aus der Distanz, kommt ab Welle 4.
- **Der Ober-Kater** erscheint einmalig, sobald die Gegner-Basis unter 70 % HP fällt,
  und schleudert alle Hunde mit einer Druckwelle zurück.
- **Bell-Kanone** lädt 30 Sekunden und schickt dann eine Schallwelle über die ganze Lane.
- Geschosse sind rein optisch: Der Treffer eines Fernkämpfers landet sofort.
