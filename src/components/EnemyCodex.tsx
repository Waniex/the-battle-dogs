import { TRAIT_INFO } from '../game/combat';
import { ENEMIES } from '../game/config';
import type { EnemyId } from '../game/types';
import { UnitIcon } from './UnitIcon';

const ENEMY_ORDER: EnemyId[] = [
  'wollmaus',
  'strassenkater',
  'ninjakater',
  'cyberkater',
  'samurailuchs',
  'taube',
  'laserdrohne',
  'saugroboter',
  'blechtonne',
  'brieftraeger',
  'oberkater',
  'drspritze',
  'imperator',
  'alchemist',
  'zeppelin',
  'sphinxgott',
  'crazed_dackel_boss',
  'crazed_mops_boss',
  'crazed_windhund_boss',
  'sensenkater',
];
const ENEMY_NOTES: Record<EnemyId, string> = {
  wollmaus: 'Schnell und schwach, kommt in Rudeln.',
  strassenkater: 'Sehr schnell, schlägt pausenlos zu. Mops blockt, Windhund erledigt ihn.',
  saugroboter: 'Nimmt ohne Krit nur 1 Schaden und schubst Hunde zurück. Krit oder Rückstoß helfen.',
  brieftraeger: 'Wirft Briefe aus sicherer Entfernung. Schnell überrennen!',
  taube: 'Schwebt über dem Boden und wirft Federn aus mittlerer Distanz. Pudel-Diva hilft.',
  oberkater: 'Boss. Erscheint mit einer Druckwelle, sobald der Staubsauger unter 70 % fällt.',
  drspritze: 'Boss. Schickt alle 9 Sekunden eine Druckwelle. Bernhardiner macht 3× Schaden.',
  blechtonne: 'Schwer gepanzert mit dreifachen Roboter-HP. Nur Krit-Hunde kommen durch.',
  ninjakater: 'Blitzschnell und weicht jedem 3. Treffer aus. Flächenangriffe und Katzen-Konter helfen.',
  laserdrohne: 'Schießt aus großer Höhe und Distanz; getroffene Hunde werden oft langsamer.',
  imperator: 'Endboss. Fern-Druckwelle trifft auch Fernkämpfer 150 hinter seiner Reichweite; ruft regelmäßig Ninja-Kater.',
  cyberkater: 'Roboter-Katze: extrem schnell und mit Metallpanzer, ohne Krit nur 1 Schaden. Krit-Hunde und Katzen-Konter!',
  samurailuchs: 'Klingen-Wirbel trifft alle Hunde in Reichweite und stößt sie zurück; selbst lässt er sich nie zurückstoßen. Fernkämpfer schicken.',
  alchemist: 'Boss. Flaschen treffen alle Hunde in seiner großen Reichweite; Eis friert ein, Gift kostet 15 % der maximalen HP.',
  zeppelin: 'Fliegender Boss mit der größten Reichweite. Bomben treffen alle Hunde darunter, bremsen sie und vergiften mit 15 % HP.',
  sphinxgott: 'Finaler Boss. Fern-Druckwelle bis 150 hinter seiner Reichweite, Gift mit 15 % HP; bei 66 % und 33 % HP ruft er Verstärkung.',
  crazed_dackel_boss: 'Wochenend-Boss. Rasend schnell, beißt pausenlos und weicht jedem 4. Treffer aus.',
  crazed_mops_boss: 'Wochenend-Boss. Schubst ganze Hunde-Reihen mit Flächenangriffen zurück. Fernkämpfer helfen.',
  crazed_windhund_boss: 'Wochenend-Boss. Rasend schnell, weicht jedem 3. Treffer aus. Flächenangriffe!',
  sensenkater:
    'Sudden Death. Erscheint, wenn ein Kampf länger als 3 Minuten dauert: unbesiegbar und tödlich. Vorher gewinnen!',
  mumienkater:
    'Alpha-Katze. Wickelt sich beim ersten Tod ein und steht nach 2,5 s mit 50 % HP wieder auf. Zweimal umhauen!',
  krakenkatze: 'Alpha-Boss. Alle 4 s eine Dreifach-Kombo: Flächenschlag, der jeden Hund bremst und zurückschleudert.',
  seraphkater:
    'Fliegender Alpha-Boss. Heilt alle 5 s alle Katzen in 250 Umkreis um 10 % ihrer Max-HP. Zuerst ausschalten!',
  omegaloewe:
    'Gepanzerter Alpha-Boss: ohne Krit nur 1 Schaden. Laser-Druckwelle trifft bis 180 hinter seiner Reichweite.',
  daemonenluchs: 'Alpha-Boss. Lässt sich nicht zurückschleudern, Gift kostet 20 % der maximalen HP pro Treffer.',
  bastetomega:
    'Finaler Alpha-Boss. Druckwellen, heilt sich bei jedem Knockback und ruft bei 75, 50 und 25 % HP die Wächter der Alpha-Welten.',
};

/** Gegner-Lexikon: alle bekannten Gegner mit Attributen und Konter-Tipps, dazu die wichtigsten Tasten im Kampf. */
export function EnemyCodex() {
  return (
    <section className="rounded-2xl border-4 border-stone-900 bg-white p-4 shadow-[0_5px_0_0_#1c1917]">
      <h2 className="mb-2 text-lg font-black">Die Gegner</h2>
      <ul className="grid gap-2 md:grid-cols-2">
        {ENEMY_ORDER.map((id) => (
          <li key={id} className="flex items-center gap-3">
            <UnitIcon kind={id} className="h-12 w-auto shrink-0" />
            <div className="text-sm">
              <div className="flex flex-wrap items-center gap-1 font-black">
                {ENEMIES[id].name}
                {ENEMIES[id].traits.map((trait) => (
                  <span
                    key={trait}
                    className="rounded border border-stone-900 px-1.5 text-[10px] font-black uppercase text-stone-900"
                    style={{ backgroundColor: TRAIT_INFO[trait].color }}
                  >
                    {TRAIT_INFO[trait].label}
                  </span>
                ))}
              </div>
              <div className="font-semibold text-stone-600">{ENEMY_NOTES[id]}</div>
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm font-semibold text-stone-600">
        Leckerlis füllen sich von selbst. Mit dem Fressnapf (Taste Q) steigen Tempo und Lager. Der Hütten-Aufsatz (Taste
        W) lädt sich auf und hilft dann gegen alle Gegner: Kanone, Hydrant, Katzenminze oder Mörser, auswählbar vor jedem
        Kampf. Mit P pausierst du, S ändert das Tempo, A schaltet den Auto-Kampf.
      </p>
    </section>
  );
}
