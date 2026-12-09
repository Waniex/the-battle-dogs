import type { DogForm, DogId, EnemyId } from '../game/types';

/**
 * Hunde- und Gegner-Lexikon: kurze, absurde Hintergrundgeschichten zu jeder Hunde-Form und jedem Gegner.
 * Jeder Eintrag hat eine feste Lexikon-ID; neu freigeschaltete Einträge bringen einmalig LORE_REWARD_BONES Knochen.
 */

export const LORE_REWARD_BONES = 10;

export type DogLoreId = `dog:${DogId}:${DogForm}`;
export type EnemyLoreId = `enemy:${EnemyId}`;
export type LoreId = DogLoreId | EnemyLoreId;

export const LORE_FORMS: ReadonlyArray<DogForm> = ['normal', 'evolved', 'true'];

export const DOG_LORE: Record<DogId, Record<DogForm, string>> = {
  dackel: {
    normal:
      'Ist eigentlich zu kurz für jede Aufgabe und genau deshalb für alle geeignet. Hat einmal einen Staubsauger aufgehalten, indem er sich quer davorlegte und behauptete, er sei ein Teppich.',
    evolved:
      'Seit ihm jemand ein Brötchen umgebunden hat, hält er sich für unverwundbar. Der Senf ist Tarnfarbe, sagt er. Niemand hat ihm je widersprochen, weil er dabei so ernst guckt.',
    true:
      'Hat so lange in die Sterne geschaut, bis sie zurückgeschaut haben. Jetzt bellt er im Takt von Pulsaren und ist trotzdem nur 22 Zentimeter hoch. Das Universum findet das süß.',
  },
  mops: {
    normal:
      'Schnarcht im Stehen, kämpft im Liegen und versteht unter „Taktik“ vor allem Umfallen. Katzenkrallen prallen an seinem Gesicht ab, weil dort schlicht keine Fläche zum Kratzen übrig ist.',
    evolved:
      'Trägt einen Blecheimer als Helm, seit er ihn bei der Futtersuche nicht mehr vom Kopf bekam. Er hat beschlossen, dass das Absicht war. Der Eimer hat beschlossen, dass er nun Ritter ist.',
    true:
      'Wurde beim Mittagsschlaf von einem Lichtstrahl getroffen und ist mit Heiligenschein aufgewacht. Er hält Predigten über das Schlafen, schläft dabei ein und gilt dadurch als besonders glaubwürdig.',
  },
  windhund: {
    normal:
      'Ist schneller als sein eigener Schatten, der deshalb seit Jahren schmollt. Jagt Katzen nicht aus Hass, sondern weil sie die einzigen sind, die beim Rennen mithalten wollen.',
    evolved:
      'Hat sich nach einer Wette mit einem Rasenmäher-Roboter Turbinen einbauen lassen. Der Rasenmäher hat die Wette trotzdem verloren und mäht seitdem nur noch traurig im Kreis.',
    true:
      'Lief einmal so schnell um die Erde, dass er sich selbst überholt und begrüßt hat. Er zieht jetzt einen Schweif aus Sternenstaub hinter sich her, den er „nur ein bisschen Fell“ nennt.',
  },
  pudel: {
    normal:
      'Hält jede Schlacht für einen Laufsteg und jeden Gegner für einen schlechten Fotografen. Ihre Frisur ist aerodynamisch, wasserdicht und laut eigener Aussage beleidigt, wenn man sie anfasst.',
    evolved:
      'Hat ihre Föhnhaube gegen eine E-Gitarre getauscht und spielt seitdem nur einen Akkord. Der reicht aber, um Tauben aus drei Straßen Entfernung vom Himmel zu holen.',
    true:
      'Ihre Locken haben irgendwann eine eigene Schwerkraft entwickelt. Kleine Monde kreisen um ihren Kopf, und sie besteht darauf, dass das ein ganz normaler Bad-Hair-Day ist.',
  },
  bernhardiner: {
    normal:
      'Trägt ein Fässchen um den Hals, in dem sich ausschließlich warmer Kakao befindet. Rettet Verschüttete, Verirrte und gelegentlich Leute, die nur kurz Brötchen holen wollten.',
    evolved:
      'Wurde nach einer Lawine zum Kaiser der Alpen gekrönt, weil er sie einfach weggeschnaubt hat. Seine Krone ist aus Eis und schmilzt bei jeder Umarmung ein bisschen.',
    true:
      'Ist inzwischen so groß wie ein Gletscher und genauso schwer zu verschieben. Wanderer bauen auf seinem Rücken Hütten, und er hat nichts dagegen, solange sie ihm Käse dalassen.',
  },
  chihuahua: {
    normal:
      'Wiegt so viel wie ein Butterbrot und hat das Selbstbewusstsein eines Vulkans. Trainiert Ninjutsu, weil ihn sonst niemand ernst nimmt. Der Saugroboter nimmt ihn inzwischen sehr ernst.',
    evolved:
      'Hat gelernt, sich in Schatten zu verstecken, was bei seiner Größe auch der Schatten eines Bleistifts sein kann. Taucht immer genau dann auf, wenn eine Blechtonne glaubt, sie sei sicher.',
    true:
      'Ist so leise geworden, dass selbst sein Bellen auf Zehenspitzen läuft. Die Katzen erzählen sich Gruselgeschichten über ihn, und alle enden mit einem winzigen Pfotenabdruck auf ihrer Rüstung.',
  },
  shiba: {
    normal:
      'Verbeugt sich vor jedem Kampf und erwartet, dass die Gegner es auch tun. Wer es nicht tut, wird mit einem sehr langsamen, sehr vorwurfsvollen Blick bestraft, der tatsächlich bremst.',
    evolved:
      'Hat ein Schloss aus Kauknochen gebaut und regiert von dort aus die Nachbarschaft. Seine Befehle bestehen hauptsächlich aus „Nein“ und dem berühmten Shiba-Schrei, der Katzen erstarren lässt.',
    true:
      'Thront auf einer Wolke aus Kirschblüten und erlässt Gesetze für das gesamte Hundereich. Das wichtigste lautet: Wer seinen Napf nicht pünktlich füllt, wird für immer ignoriert.',
  },
  dalmatiner: {
    normal:
      'Ist Feuerwehrhund aus Leidenschaft und löscht alles, was nicht schnell genug wegläuft, auch Geburtstagskerzen. Seine Flecken sind angeblich Ruß von 101 Einsätzen.',
    evolved:
      'Hat bei einem Großbrand beschlossen, dass Feuer eigentlich gar nicht so schlimm ist. Spritzt jetzt brennendes Wasser, was physikalisch unmöglich ist, aber er hat nie Physik gelernt.',
    true:
      'Ist aus der Asche eines Grillabends wiedergeboren worden, mit Flügeln und dem Geruch von Würstchen. Jedes Mal, wenn er fällt, steht er wieder auf und verlangt Senf.',
  },
  husky: {
    normal:
      'Kommt aus dem ewigen Eis und findet jede Temperatur über null zu warm. Hat aus Versehen den Kühlschrank seines Halters verzaubert, der seitdem nur noch Schnee ausgibt.',
    evolved:
      'Führt ein Rudel aus Schneemännern an, die ihm blind folgen, weil sie keine Augen haben. Heult nachts den Mond an, bis dieser friert und sich eine Decke holt.',
    true:
      'Malt mit seinem Schwanz Polarlichter an den Himmel. Wenn er gut gelaunt ist, sind sie grün, wenn er hungrig ist, leuchten sie in Leberwurst-Rosa.',
  },
  cerberus: {
    normal:
      'Drei Köpfe, ein Magen und ständiger Streit darüber, wer das Leckerli bekommt. Im Kampf sind sich alle drei ausnahmsweise einig: Bosse schmecken am besten.',
    evolved:
      'Hat die Unterwelt verlassen, weil es dort keine Tennisbälle gab. Bewacht jetzt das Tor zum Hundepark und lässt nur durch, wer drei Mal das Passwort „Wuff“ sagt.',
    true:
      'Ist zurück in die Unterwelt gezogen und hat sie renoviert: Lavabäder, Knochenregale, Kuschelecken. Der Totengott wohnt jetzt im Gästezimmer und darf mittwochs Gassi gehen.',
  },
  goldwachhund: {
    normal:
      'Wurde aus dem Gold von sieben gesammelten Stempelkarten gegossen. Glänzt so sehr, dass Gegner geblendet stolpern, und lässt sich jeden Morgen polieren, sonst wird er grummelig.',
    evolved:
      'Hat Platin entdeckt und sofort beschlossen, dass Gold „so letzte Saison“ ist. Bewacht die Hütte mit der Würde eines Museumsstücks und der Geduld eines Hundes vor dem Kühlschrank.',
    true:
      'Wacht inzwischen über den ganzen Himmel. Wenn eine Sternschnuppe fällt, war er es, der sie zur Hütte apportiert hat, damit sich jemand etwas wünschen kann.',
  },
  donnerterrier: {
    normal:
      'Hat beim Gassigehen in eine Steckdose geschnüffelt und lädt seitdem sein Handy mit dem Schwanz. Tauben meiden ihn, weil jedes Schwanzwedeln einen kleinen Blitz auslöst.',
    evolved:
      'Trägt eine Gewitterwolke auf dem Rücken wie andere einen Rucksack. Wenn er bellt, donnert es, und wenn er niest, gibt es leichten Nieselregen mit Wetterleuchten.',
    true:
      'Wohnt jetzt auf dem höchsten Berg und wirft Blitze nach allem, was fliegt. Behauptet, die alten Götter hätten bei ihm abgeschrieben, und zeigt jedem stolz seine Blitz-Sammlung.',
  },
  felsdogge: {
    normal:
      'Ist eines Morgens aus einem Steinbruch gestiefelt und hat nie erklärt, wie. Zerbeißt Mülltonnen wie Zwieback und findet Panzerung „knusprig“.',
    evolved:
      'Hat sich mit Granit verstärkt und wiegt jetzt so viel wie ein kleiner Kleinbus. Sitzt er auf dem Sofa, sitzt das Sofa danach im Keller.',
    true:
      'Ist so alt wie das Gebirge und genauso geduldig. Hat einmal drei Wochen auf einen Saugroboter gewartet, nur um ihn dann mit einem einzigen Gähnen zu zerlegen.',
  },
  sturmspitz: {
    normal:
      'Sein Fell ist so flauschig, dass sich darin kleine Wirbelstürme verfangen. Schüttelt er sich, fliegen Gegner, Laub und gelegentlich Gartenzwerge durch die Gegend.',
    evolved:
      'Hat gelernt, seine Stürme zu bündeln, und föhnt jetzt ganze Katzenarmeen vom Feld. Seine Lieblingsbeschäftigung: Frisuren ruinieren, vor allem die der Pudel-Diva.',
    true:
      'Reitet auf einem Orkan wie auf einem Skateboard. Wettervorhersagen nennen ihn inzwischen beim Namen, und Meteorologen haben Angst vor seinem Napf-Termin.',
  },
  saebelzahn: {
    normal:
      'Wurde aus einem Eisblock im Naturkundemuseum aufgetaut und hat sofort angefangen zu boxen. Weiß nicht, welches Jahrhundert ist, aber er weiß, wo der Kühlschrank steht.',
    evolved:
      'Hat sich nach dem Auftauen gleich wieder eingefroren, weil es ihm zu warm war. Seine Zähne sind jetzt Eiszapfen, was das Fressen schwierig, das Kämpfen aber leicht macht.',
    true:
      'Ist der Urahn aller Raufbolde und behauptet, das erste Bellen der Weltgeschichte erfunden zu haben. Die Steinzeitmenschen haben ihm angeblich die Höhlenmalereien gewidmet.',
  },
  mammut: {
    normal:
      'Ist halb Neufundländer, halb Mammut und ganz Kuscheltier. Verschiebt Katzen, indem er sich langsam nach vorne lehnt. Hat noch nie einen Kampf gewonnen, den er nicht einfach überkuschelt hat.',
    evolved:
      'Hat eine Eiszeit mitgebracht und vergisst gelegentlich, sie wieder mitzunehmen. Seine Stoßzähne sind gleichzeitig Waffen, Kleiderhaken und Halter für sehr große Kauknochen.',
    true:
      'Erinnert sich noch an die Zeit, als die Kontinente zusammen waren, und gibt ihnen gerne Tipps zum Wiedervereinen. Sein Trompeten lässt Gletscher kalben und Katzen kündigen.',
  },
  raptor: {
    normal:
      'Rennt nie allein, weil er glaubt, er sei ein ganzes Rudel. Wenn man ihn fragt, wo die anderen sind, zeigt er nur ernst auf seinen eigenen Schatten.',
    evolved:
      'Hat beim Zoobesuch eine Dokumentation über Velociraptoren gesehen und seitdem eine sehr klare Vorstellung davon, wie Türen funktionieren. Keine Tür ist mehr vor ihm sicher.',
    true:
      'Hat sich an einem Meteoriten ein Sternenfell geholt und behauptet, die Dinosaurier seien nur ausgestorben, weil sie ihn nicht ins Team geholt haben.',
  },
  trex: {
    normal:
      'Hat winzige Ärmchen und ein riesiges Ego. Kann keinen Ball werfen, keine Tür öffnen und kein Leckerli halten, aber er kann alles, was er nicht halten kann, einfach zerbeißen.',
    evolved:
      'Hat in einem Vulkan gebadet und fand es „angenehm lauwarm“. Spuckt jetzt Lava, wenn er sich über zu kleine Futterportionen beschwert, also ständig.',
    true:
      'Ist auf einem Meteoriten geritten, der ihn eigentlich erledigen sollte, und hat ihn als Haustier behalten. Der Meteorit heißt Brocken und apportiert erstaunlich gut.',
  },
  cyberpinscher: {
    normal:
      'Hat ein Laser-Monokel, das er bei einem Elektronik-Ausverkauf gefunden hat. Zielt damit auf alles, was sich bewegt, und auf einiges, was sich nicht bewegt, zum Beispiel den Briefkasten.',
    evolved:
      'Leuchtet seit einem Update in allen Neonfarben und kann nachts nicht mehr schlafen, weil er sich selbst blendet. Trägt deshalb eine Sonnenbrille, auch drinnen, auch unter Wasser.',
    true:
      'Existiert jetzt in mehreren Zuständen gleichzeitig: schlafend, kämpfend und vor dem Napf wartend. Erst wenn man ihn beobachtet, entscheidet er sich, meistens für den Napf.',
  },
  anubis: {
    normal:
      'Wiegt die Herzen seiner Gegner gegen eine Feder ab. Bei Katzen wiegt die Feder meistens mehr, was er mit einem kosmischen Strahl kommentiert, der durch drei Galaxien reicht.',
    evolved:
      'Hat eine Pyramide geerbt und sie zur größten Hundehütte der Welt umgebaut. Die Hieroglyphen an den Wänden erzählen fast ausschließlich von Leckerlis.',
    true:
      'Ist älter als die Zeit selbst und hat sie in seiner Jugend noch mit Stöckchen beworfen. Wer seinen Strahl sieht, sieht die Ewigkeit, und die Ewigkeit riecht leicht nach nassem Fell.',
  },
  fenrir: {
    normal:
      'Ein mechanischer Wolf, gebaut von einem Erfinder, der eigentlich nur einen automatischen Ballwerfer wollte. Frisst jetzt alles, auch die Bauanleitung, auch den Erfinder (nur kurz, er kam wieder raus).',
    evolved:
      'Hat beschlossen, dass Ragnarök ein schöner Name für einen Hundespielplatz wäre, und den Weltuntergang zum Spaß-Event umgedeutet. Die Götter sind skeptisch, die Hunde begeistert.',
    true:
      'Hat die Götterdämmerung verschluckt und die Sonne gleich hinterher, sie dann aber wieder ausgespuckt, weil sie zu scharf war. Seitdem ist er eher Team Mond.',
  },
  crazed_dackel: {
    normal:
      'Ist der Schatten eines ganz normalen Dackels, der zu lange in einen Spiegel geschaut hat. Rennt so schnell, dass er schon vor dem Kampf da ist und sich beschwert, dass noch niemand kommt.',
    evolved:
      'Ist aus den Albträumen aller Briefträger entstiegen. Er bellt nicht, er flüstert, und das ist viel unheimlicher. Sogar sein Schwanzwedeln klingt bedrohlich.',
    true:
      'Wohnt am Boden des tiefsten Abgrunds und kommt nur zum Spielen hoch. Was er unter „Spielen“ versteht, wissen nur die Katzen, die nie davon erzählen wollen.',
  },
  crazed_mops: {
    normal:
      'Ein Mops, der einmal zu oft beim Mittagsschlaf geweckt wurde. Seitdem rammt er alles aus dem Weg, was nach Wecker aussieht, also eigentlich alles.',
    evolved:
      'Hat sich in einen Albtraum verwandelt, der ausschließlich aus lautem Schnarchen besteht. Ganze Katzenreihen werden von seiner Schnarch-Druckwelle durch die Gegend geschoben.',
    true:
      'Ist so tief in den Abgrund gerollt, dass er unten wieder herausgekommen ist. Niemand weiß, wo „unten“ jetzt ist, aber er hat einen Souvenir-Knochen mitgebracht.',
  },
  crazed_windhund: {
    normal:
      'Ist so schnell, dass er die eigene Verrücktheit überholt hat. Jagt Katzen, Schatten, Erinnerungen und gelegentlich die Frage, warum er eigentlich rennt.',
    evolved:
      'Lebt in einem endlosen Albtraum-Rennen gegen sich selbst und verliert jedes Mal knapp. Ist dabei aber so schnell, dass Gegner nur noch eine Staubwolke sehen.',
    true:
      'Ist am Abgrund entlanggelaufen, bis der Abgrund außer Atem war. Er hält jetzt den Rekord im Schattenlauf, den er sich selbst überreicht hat, zu schnell für jedes Foto.',
  },
};

export const ENEMY_LORE: Record<EnemyId, string> = {
  wollmaus:
    'Entsteht unter dem Sofa aus Staub, Krümeln und schlechter Laune. Rollt in Rudeln auf die Hütte zu und hält das für eine Invasion. Ist eigentlich nur sehr entschlossener Dreck.',
  strassenkater:
    'Hat mehr Narben als Leben und mehr Leben als Manieren. Kratzt alles, was ihm zu nahe kommt, und behauptet, er habe die Straße erfunden, auf der er wohnt.',
  saugroboter:
    'Wurde gebaut, um Wohnungen zu saugen, und hat irgendwann beschlossen, die ganze Welt sei eine Wohnung. Angetrieben wird er von verschluckten Socken, Krümeln und dem tiefen Hass auf Hundehaare.',
  brieftraeger:
    'Wirft Briefe mit der Präzision eines Profi-Werfers und dem Gesichtsausdruck eines Menschen, der schon zu oft gebissen wurde. Seine Tasche enthält nur Rechnungen und Katzenwerbung.',
  taube:
    'Gurrt sich durch den Luftraum und wirft Federn wie Bomben. Arbeitet für die Katzen gegen Brotkrümel und hält sich für den Spionage-Chef der ganzen Stadt.',
  oberkater:
    'Der dickste, fieseste Kater des Viertels. Hat den Riesen-Kauknochen der Hunde entführt und liegt seitdem darauf wie auf einem Thron. Behauptet, er habe ihn „gefunden“.',
  drspritze:
    'Ein Tierarzt, der zur dunklen Seite gewechselt ist, weil die Katzen bessere Kekse anboten. Schwingt eine Riesenspritze und schickt Druckwellen aus Desinfektionsmittel.',
  blechtonne:
    'Eine Mülltonne, die so viele Saugroboter-Ersatzteile gegessen hat, dass sie selbst lebendig wurde. Stinkt gepanzert, rollt gepanzert und lässt sich nur von kritischen Bissen beeindrucken.',
  ninjakater:
    'Hat in einem Bergkloster gelernt, unsichtbar zu sein, aber vergessen, wie man es wieder abschaltet. Weicht jedem dritten Angriff aus und lacht dabei höhnisch aus dem Nichts.',
  laserdrohne:
    'Ein fliegender Laserpointer, den die Katzen erfunden haben, um Hunde verrückt zu machen. Leider jagen die Katzen den roten Punkt selbst am liebsten, weshalb die Drohne sehr einsam ist.',
  imperator:
    'Herrscher über das Katzen-Imperium, mit einer Krone aus Wollknäueln und einem Umhang aus gestohlenen Gardinen. Seine Druckwelle reicht weiter als sein Verstand, und das will etwas heißen.',
  cyberkater:
    'Ein Straßenkater, der sich im Elektronikmarkt komplett aufgerüstet hat, inklusive Laser-Schnurrhaaren. Sein Metallpanzer klirrt bei jedem Schritt, was das Anschleichen etwas erschwert.',
  alchemist:
    'Ein Perserkater mit Laborkittel, der seit Jahren versucht, Thunfisch in Gold zu verwandeln. Das hat nie geklappt, aber dabei sind sehr viele explodierende Flaschen entstanden.',
  samurailuchs:
    'Ein Luchs mit zwei Schwertern und null Humor. Hat geschworen, nie zurückzuweichen, und hält diesen Schwur so streng, dass er auch Rückwärts-Einparken verweigert.',
  zeppelin:
    'Ein riesiges Luftschiff in Katzenform, angetrieben von einer Million schnurrender Kätzchen im Inneren. Wirft Bomben, Wollknäuel und gelegentlich schlechte Laune ab.',
  sphinxgott:
    'Uralter Katzengott aus den Sternen, der früher Rätsel stellte. Seit niemand mehr Rätsel lösen will, schießt er einfach mit kosmischen Druckwellen. Die Lösung ist übrigens immer „Thunfisch“.',
  sensenkater:
    'Taucht auf, wenn ein Kampf zu lange dauert, und beendet ihn persönlich. Trägt eine Sense, eine Kapuze und eine Stoppuhr, auf die er sehr stolz ist. Lässt nicht mit sich verhandeln.',
  mumienkater:
    'Hat sich in einer Pyramide in Klopapier gewickelt, um ewig zu leben. Funktioniert erstaunlich gut: Fällt er um, steht er einfach wieder auf und wickelt sich neu ein.',
  krakenkatze:
    'Halb Katze, halb Krake, ganz schlechte Idee. Hat acht Arme zum Kratzen und schlägt dreimal hintereinander zu, weil sie nie entscheiden kann, welcher Arm anfangen darf.',
  seraphkater:
    'Ein Kater mit sechs Flügeln, der behauptet, er komme aus dem Himmel. Heilt alle Katzen um sich herum und verlangt dafür nur ewige Anbetung und ein warmes Kissen.',
  omegaloewe:
    'Ein riesiger Mecha-Löwe, gebaut aus allen Saugrobotern, die die Hunde je zerlegt haben. Hat einen Laser im Maul und brüllt in Dolby Surround.',
  daemonenluchs:
    'Ein Luchs aus der Unterwelt, der sich von nichts umwerfen lässt, nicht mal von schlechten Nachrichten. Sein Gift kostet Kraft, seine Sprüche kosten Nerven.',
  bastetomega:
    'Die Ur-Katzen-Göttin, die alle Katzen erschaffen hat, angeblich an einem Montag. Hat ein Portal in die Alpha-Dimension gekratzt, weil ihr das normale Universum als Kratzbaum zu klein war.',
  crazed_dackel_boss:
    'Ein Dackel, der den Verstand verloren und dafür unendlich Geschwindigkeit gefunden hat. Taucht an Wochenenden auf und beißt so schnell, dass man nur das Echo hört.',
  crazed_mops_boss:
    'Ein Mops aus purer Schattenmasse, der ganze Hunde-Reihen mit seinem Bauch zurückschubst. Wer ihn besiegt, kann ihn zähmen, aber er schnarcht dann im eigenen Team.',
  crazed_windhund_boss:
    'Ein Windhund, der so lange im Kreis gerannt ist, dass er in eine andere Dimension gefallen ist. Kommt nur zurück, um sich zu rächen und um Hallo zu sagen.',
};

/** Lexikon-ID einer Hunde-Form. */
export function dogLoreId(id: DogId, form: DogForm): DogLoreId {
  return `dog:${id}:${form}`;
}

/** Lexikon-ID eines Gegners. */
export function enemyLoreId(id: EnemyId): EnemyLoreId {
  return `enemy:${id}`;
}

/** Alle Lexikon-IDs in fester Reihenfolge: erst alle Hunde-Formen, dann alle Gegner. */
export const ALL_LORE_IDS: ReadonlyArray<LoreId> = [
  ...(Object.keys(DOG_LORE) as DogId[]).flatMap((id) => LORE_FORMS.map((form) => dogLoreId(id, form))),
  ...(Object.keys(ENEMY_LORE) as EnemyId[]).map((id) => enemyLoreId(id)),
];

const LORE_ID_SET: ReadonlySet<string> = new Set(ALL_LORE_IDS);

export function isLoreId(value: unknown): value is LoreId {
  return typeof value === 'string' && LORE_ID_SET.has(value);
}
