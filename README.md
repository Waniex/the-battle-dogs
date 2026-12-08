# The Battle Dogs – v8.0 Wirtschaft, Legend-Gacha und Hütten-Design

2D-Lane-Defense mit Hunden. React + TypeScript + Tailwind für Menü und HUD,
eigene 60-FPS-Game-Loop auf einem HTML5-Canvas, alle Grafiken und Sounds prozedural.

**Online spielen:** https://waniex.github.io/the-battle-dogs/ (mit Konto, Cloud-Save und globaler Bestenliste).
Jeder Push auf `main` baut und veröffentlicht das Spiel automatisch über GitHub Actions
(`.github/workflows/deploy.yml`). Supabase-URL und Publishable-Key stehen als Repository-Variablen
`VITE_SUPABASE_URL` und `VITE_SUPABASE_ANON_KEY` unter Settings → Secrets and variables → Actions.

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
  | 🤖 Auto-Rudel-CPU | 50 🦴 | KI baut den Napf aus, schickt Hunde und zündet den Aufsatz |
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
| 1★ | sofort (Kampagnen-Kette) | 1× | doppelte XP und Knochen, Schatz sicher |
| 2★ | alle 5 Stages der Welt auf 1★ | 1,5× | +150 Knochen, 2 Silber- und 1 Gold-Marke |
| 3★ | alle 5 Stages der Welt auf 2★ | 2,2× | +300 Knochen, 1 Regenbogen-Marke |

Auf 2★ und 3★ beginnt die Stage-Kette in jeder Welt neu bei Stage 1. Jeder Sieg bringt die einfache
Stage-Belohnung, und der Welt-Schatz kann wie bei jedem Wiederholungs-Sieg gefunden oder verbessert werden.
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

Die **Sonntags-Truhe** hat fünf Stufen: 2.500 Punkte (150 🦴 + 1.000 XP), 7.500 (300 🦴 + 2× Bronze),
15.000 (500 🦴 + 2× Silber), 30.000 (900 🦴 + 1× Gold) und 50.000 (1.500 🦴 für eine 10+1-Ziehung + 1× Regenbogen).
Sonntags (montags nachträglich für die Vorwoche) öffnet jedes Mitglied mit mindestens 100 eigenen Wochenpunkten
die erreichte Truhe, einmal pro Woche. Der Schalter **Sonntag simulieren (Test)** im Clan-Fenster öffnet sie sofort.
Online gilt das Rudel auf dem Server, offline ein lokales Rudel im Spielstand.

**Supabase:** `supabase/social_v6.sql` legt `arena_battles`, `global_ticker_events`, `clans` und `clan_members`
an, mit RLS, Realtime für den Ticker und den Server-Funktionen `arena_attack`, `clan_create`, `clan_join`,
`clan_leave`, `clan_add_points` und `clan_claim_chest`. Wertung, Rudel-Punkte und Truhen schreibt das Spiel
nur über diese Funktionen; der Server prüft Abklingzeiten, Mitgliedschaft und Wochengrenzen.

## True Form und Hütten-Aufsätze (v5.0, Phase 1)

**True Form (Stufe 3):** Ab Gesamtlevel 20 (Level plus Bonus-Level) lässt sich im Zwinger die True Form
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
| 1 | +500 XP |
| 2 | +150 Goldene Knochen |
| 3 | +1.200 XP |
| 4 | +300 Goldene Knochen |
| 5 | +2.500 XP |
| 6 | +500 Goldene Knochen |
| 7 | +1.500 Goldene Knochen, beim ersten Mal dazu der exklusive **Goldene Wachhund** |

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
- **Gegner-Radar:** Jede Stage-Karte zeigt vor dem Kampf die vorkommenden Attribute und Gegner.

## Gacha und Kapsel-Hunde (v3.0, Meilenstein 3)

- **Goldene Knochen:** 1.500 als Startgeschenk, dazu 60 / 90 / 130 / 200 pro Stage-Sieg
  (beim ersten Sieg das Doppelte).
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

- **XP:** Ein Sieg bringt die Stage-Belohnung (150 / 300 / 500), der erste Sieg das Doppelte.
  Eine Niederlage bringt bis zu 30 % davon, je nach Schaden an der Gegner-Basis.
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
