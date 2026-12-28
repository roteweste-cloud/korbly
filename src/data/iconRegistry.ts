import {
  ICON_CATEGORY_LABELS,
  KORBLY_ATLAS_COUNT,
  KORBLY_ATLAS_GRID,
  KORBLY_ICONS,
  LEGACY_ICON_ID_MAP,
  type GeneratedIconEntry,
} from './korblyIcons.generated';

export type IconEntry = GeneratedIconEntry;
export { ICON_CATEGORY_LABELS, KORBLY_ATLAS_COUNT, KORBLY_ATLAS_GRID };
export const ICON_REGISTRY: IconEntry[] = KORBLY_ICONS;

function stripVariationSelector(emoji: string): string {
  return emoji.replace(/\uFE0F/g, '');
}

function fold(text: string): string {
  return text
    .toLowerCase()
    .replace(/ä/g, 'a')
    .replace(/ö/g, 'o')
    .replace(/ü/g, 'u')
    .replace(/ß/g, 'ss')
    .replace(/[-_/]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const PREFERRED_EMOJI_ICONS: Record<string, string> = {
  '🌭': 'kb:wiener',
  '🧀': 'kb:gouda',
  '🍄‍🟫': 'kb:champignon-braun',
  '🥛': 'kb:vollmilch',
  '🍞': 'kb:bauernbrot',
  '🥖': 'kb:baguette',
  '🍅': 'kb:tomate',
  '📦': 'kb:korbly-fallback',
};

const BY_ID = new Map<string, IconEntry>(ICON_REGISTRY.map((e) => [e.id, e]));
const BY_EMOJI = new Map<string, IconEntry>();
for (const [emoji, id] of Object.entries(PREFERRED_EMOJI_ICONS)) {
  const entry = BY_ID.get(id);
  if (entry) BY_EMOJI.set(stripVariationSelector(emoji), entry);
}
for (const entry of ICON_REGISTRY) {
  const key = stripVariationSelector(entry.emoji);
  if (!BY_EMOJI.has(key)) BY_EMOJI.set(key, entry);
}

const SEARCH_INDEX = ICON_REGISTRY.map((e) => ({
  entry: e,
  haystack: fold(`${e.label} ${e.keywords}`),
  labelFold: fold(e.label),
}));

/** Übersetzt sowohl neue `kb:*`-IDs als auch gespeicherte Legacy-IDs (`fe:*`, `ff:*`, `fi:*`). */
export function resolveCanonicalIconId(iconId: string | undefined): string | undefined {
  if (!iconId) return undefined;
  if (BY_ID.has(iconId)) return iconId;
  const migrated = LEGACY_ICON_ID_MAP[iconId];
  return migrated && BY_ID.has(migrated) ? migrated : undefined;
}

export function isIconId(value: string | undefined): boolean {
  if (!value) return false;
  if (/^(kb|fe|ff|fi):/.test(value)) {
    return Boolean(resolveCanonicalIconId(value));
  }
  return false;
}

export function getIconEntry(iconId: string | undefined): IconEntry | undefined {
  const resolved = resolveCanonicalIconId(iconId);
  return resolved ? BY_ID.get(resolved) : undefined;
}

export function getIconEntryForEmoji(emoji: string | undefined): IconEntry | undefined {
  return emoji ? BY_EMOJI.get(stripVariationSelector(emoji)) : undefined;
}

/** CSS-Sprite-Atlas-Stil für gestochen scharfe Offline-Darstellung in Web, Android-APK und Tauri. */
export function getAtlasStyle(
  entry: IconEntry,
  sizePx: number,
): {
  width: number;
  height: number;
  backgroundImage: string;
  backgroundSize: string;
  backgroundPosition: string;
  backgroundRepeat: 'no-repeat';
} {
  const base = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? './';
  const denom = Math.max(1, KORBLY_ATLAS_GRID - 1);
  const posX = (entry.col / denom) * 100;
  const posY = (entry.row / denom) * 100;
  return {
    width: sizePx,
    height: sizePx,
    backgroundImage: `url("${base}icons-db/korbly-atlas-${entry.atlas}.webp")`,
    backgroundSize: `${KORBLY_ATLAS_GRID * 100}% ${KORBLY_ATLAS_GRID * 100}%`,
    backgroundPosition: `${posX}% ${posY}%`,
    backgroundRepeat: 'no-repeat',
  };
}

/**
 * Vollständige Lidl-/Edeka-/Exoten-Zuordnung auf die 400 maßgeschneiderten Korbly-Symbole.
 * Reihenfolge: spezifische Komposita & Varianten immer vor allgemeinen Begriffen!
 */
const SPECIFIC_ICON_ID_RULES: Array<[RegExp, string]> = [
  // === Pilze (niemals roter Fliegenpilz für Speisepilze!) ===
  [/austernpilz/, 'kb:austernpilze'],
  [/krauterseitling|kräuterseitling/, 'kb:kraeuterseitlinge'],
  [/shiitake/, 'kb:shiitake'],
  [/pfifferling/, 'kb:pfifferlinge'],
  [/steinpilz|porcini/, 'kb:steinpilz'],
  [/enoki/, 'kb:enoki'],
  [/truffel|trüffel/, 'kb:trueffel'],
  [/morchel/, 'kb:morchel'],
  [/weisse champignon|weiße champignon|weisser champignon|weißer champignon/, 'kb:champignon-weiss'],
  [/braune champignon|champignon|pilz(?!w|s)/, 'kb:champignon-braun'],

  // === Verarbeitete Produkte & Aufstriche (vor Obst-/Gemüsenamen!) ===
  [/obstsalat|fruit cup/, 'kb:obstsalat'],
  [/apfelringe|apfelchips|trockenapfel/, 'kb:apfelringe'],
  [/apfelsaft|apfelschorle/, 'kb:apfelsaft'],
  [/orangensaft|osaft|o-saft|multivitamin/, 'kb:orangensaft'],
  [/smoothie/, 'kb:smoothie'],
  [/erdbeermarmelade|himbeergelee|himbeermarmelade|kirschmarmelade|johannisbeergelee|preiselbeer.*(gelee|marmelade|konfiture|konfitüre)|fruchtaufstrich|konfiture|konfitüre|marmelade|gelee/, 'kb:erdbeermarmelade'],
  [/aprikosenmarmelade|aprikosenkonfitüre|pfirsichmarmelade|orangenmarmelade|quittengelee|apfelmus|pflaumenmus/, 'kb:aprikosenmus'],
  [/nuss nougat|nutella|schokoaufstrich/, 'kb:nuss-nougat'],
  [/erdnussbutter|erdnussmus|mandelmus|peanut butter/, 'kb:erdnussbutter'],
  [/tahini|sesammus|cashewmus/, 'kb:tahini'],
  [/honig(?!melone|pomelo)/, 'kb:honig'],
  [/ahornsirup|agavendicksaft|zuckerrubensirup|zuckerrübensirup|reissirup/, 'kb:ahornsirup'],
  [/passierte tomaten|passata|tomatensauce|tomatensosse|tomatensoße|bolognese|arrabbiata/, 'kb:passierte-tomaten'],
  [/dosentomaten|gehackte tomaten|geschalte tomaten|geschälte tomaten|stuckige tomaten|stückige tomaten/, 'kb:dosentomaten'],
  [/tomatenmark/, 'kb:tomatenmark'],
  [/pesto rosso|bruschetta/, 'kb:pesto-rosso'],
  [/pesto|basilikumpesto|genovese/, 'kb:pesto-verde'],
  [/ajvar|paprikapaste/, 'kb:ajvar'],
  [/kokosmilch/, 'kb:kokosmilch'],
  [/kokosdrink/, 'kb:kokosdrink'],
  [/kokosraspel|kokosflocken/, 'kb:kerne'],
  [/hafermilch|haferdrink|oat milk/, 'kb:hafermilch'],
  [/mandelmilch|mandeldrink|almond milk/, 'kb:mandelmilch'],
  [/sojamilch|sojadrink|soy milk/, 'kb:sojamilch'],
  [/olivenol|olivenöl/, 'kb:olivenoel'],
  [/sesamol|sesamöl/, 'kb:sesamoel'],
  [/rapsol|rapsöl|sonnenblumenol|sonnenblumenöl|speiseol|speiseöl|bratol|bratöl|leinol|leinöl|kokosol|kokosöl|erdnussol|erdnussöl|kurbiskernol|kürbiskernöl|walnussol|walnussöl/, 'kb:rapsoel'],
  [/balsamico|rotweinessig|aceto/, 'kb:balsamico'],
  [/apfelessig|weissweinessig|weißweinessig|weinessig|krauteressig|kräuteressig|essig(?!gurke|reiniger)/, 'kb:apfelessig'],
  [/sojasauce|sojasosse|sojasoße|soy sauce/, 'kb:sojasauce'],
  [/teriyaki|fischsauce|austernsauce|worcester|maggi/, 'kb:teriyaki'],
  [/sriracha|chilisauce|tabasco|sambal|harissa/, 'kb:sriracha'],
  [/ketchup/, 'kb:ketchup'],
  [/mayonnaise|mayo|remoulade|aioli|salatcreme/, 'kb:mayonnaise'],
  [/senf|dijon/, 'kb:senf'],
  [/bbq|grillsauce|grillsoße|steaksauce|steaksoße/, 'kb:bbq-sauce'],
  [/currypaste|garam masala/, 'kb:currypaste'],
  [/miso/, 'kb:miso'],
  [/wasabi|meerrettich/, 'kb:wasabi'],
  [/nori|algenblatt|wakame/, 'kb:nori'],
  [/krauterbutter|kräuterbutter|knoblauchbutter/, 'kb:kraeuterbutter'],
  [/krauterquark|kräuterquark/, 'kb:kraeuterquark'],
  [/griechischer joghurt|sahnejoghurt/, 'kb:griechischer-joghurt'],
  [/fruchtjoghurt|erdbeerjoghurt|kirschjoghurt|heidelbeerjoghurt/, 'kb:fruchtjoghurt'],
  [/skyr/, 'kb:skyr'],
  [/joghurt|naturjoghurt/, 'kb:naturjoghurt'],
  [/speisequark|magerquark|quark/, 'kb:speisequark'],
  [/sauerrahm|saure sahne|schmand/, 'kb:sauerrahm'],
  [/creme fraiche|crème fraîche|creme legere|crème légère/, 'kb:creme-fraiche'],
  [/kochsahne|kochcreme|hafersahne|sojasahne|cremefine/, 'kb:kochsahne'],
  [/schlagsahne|schlagobers|spruehsahne|sprühsahne|sahne(?!steif)/, 'kb:schlagsahne'],
  [/buttermilch/, 'kb:buttermilch'],
  [/kefir|ayran|trinkjoghurt/, 'kb:kefir'],
  [/kondensmilch|kaffeesahne|dosenmilch/, 'kb:kondensmilch'],
  [/vollmilch|frischmilch|weidemilch|h milch|milch(?!reis|schoko|pulver)/, 'kb:vollmilch'],
  [/milchreis|griessbrei|grießbrei/, 'kb:milchreis'],
  [/tiramisu|mousse au chocolat/, 'kb:tiramisu'],
  [/schokopudding|vanillepudding|pudding(?!pulver)/, 'kb:pudding'],
  [/backkakao|kakaopulver|kakao/, 'kb:backkakao'],
  [/kuverture|kuvertüre|schokodrops|schokoraspel|marzipan|nougat/, 'kb:kuvertuere'],
  [/backpulver|vanillezucker|natron|trockenhefe|sahnesteif|tortenguss|puddingpulver|gelatine|agar/, 'kb:backpulver'],
  [/puderzucker|traubenzucker/, 'kb:puderzucker'],
  [/zucker(?!schote|mais|erbs|melone|ruben)|rohrzucker|gelierzucker|hagelzucker|xylit|erythrit/, 'kb:zucker'],
  [/frischhefe|wurfelhefe|würfelhefe|hefe/, 'kb:frischhefe'],
  [/mehl|speisestarke|speisestärke|maisstarke|maisstärke|kartoffelstarke|kartoffelstärke|paniermehl|semmelbrosel|semmelbrösel|griess|grieß/, 'kb:mehl'],
  [/klarspuler|klarspüler|geschirrspulsalz|geschirrspülsalz|spulmaschinensalz|spülmaschinensalz/, 'kb:klarspueler'],
  [/spulmaschinentab|spülmaschinentab|geschirrspultab|geschirrspültab|\bpods\b/, 'kb:spuelmaschinentabs'],
  [/salz(?!stang|geb|lak)/, 'kb:salz'],
  [/pfeffer|paprikapulver|currypulver|curry(?!paste|wurst)|kurkumapulver|zimt(?!schnecke)|muskat|kreuzkummel|kreuzkümmel|kumin|lorbeer|nelken|kardamom|gemusebruhe|gemüsebrühe|huhnerbruhe|hühnerbrühe|rinderbruhe|rinderbrühe|bruhe|brühe|gewurz(?!gurke)|gewürz(?!gurke)/, 'kb:gewuerz'],

  // === Snacks, Süßes & Backwaren ===
  [/schokocroissant|pain au chocolat|schokobrotchen|schokobrötchen/, 'kb:schokocroissant'],
  [/croissant|hornchen|hörnchen/, 'kb:croissant'],
  [/schokoriegel|snickers|mars|twix|kinderriegel|bueno/, 'kb:schokoriegel'],
  [/schokolade|milka|ritter sport|zartbitter/, 'kb:schokolade'],
  [/musliriegel|müsliriegel|proteinriegel|corny|energieriegel/, 'kb:muesliriegel'],
  [/butterkeks|leibniz|waffel|spekulatius|lebkuchen/, 'kb:butterkekse'],
  [/keks|cookie/, 'kb:kekse'],
  [/tortilla chips|tortillachips|nachos/, 'kb:tortilla-chips'],
  [/kartoffelchips|chips|flips/, 'kb:chips'],
  [/salzstangen|cracker|\btuc\b|reiswaffel|maiswaffel/, 'kb:salzstangen'],
  [/popcorn/, 'kb:popcorn'],
  [/gummibar|gummibär|haribo|fruchtgummi|weingummi/, 'kb:gummibaerchen'],
  [/lakritz/, 'kb:lakritz'],
  [/bonbon|lutscher|kaubonbon|kaugummi/, 'kb:bonbons'],
  [/studentenfutter|nussmix|trail mix/, 'kb:studentenfutter'],
  [/haferflocken|porridge|schmelzflocken/, 'kb:haferflocken'],
  [/musli|müsli|granola/, 'kb:muesli'],
  [/cornflakes|cerealien/, 'kb:cornflakes'],
  [/eis am stiel|stieleis|magnum|wassereis/, 'kb:eis-am-stiel'],
  [/eiscreme|speiseeis|sorbet|eisbecher|\beis\b/, 'kb:eiscreme'],
  [/tiefkuhlpizza|tiefkühlpizza|tk pizza|pizza(?!teig)/, 'kb:tk-pizza'],
  [/pommes|kroketten|wedges|rosti|rösti/, 'kb:pommes'],
  [/tk erbsen|tk gemuse|tk gemüse|tiefkuhlgemuse|tiefkühlgemüse|rahmspinat/, 'kb:tk-erbsen'],
  [/tk beeren|beerenmix|tiefkuhlbeeren|tiefkühlbeeren/, 'kb:tk-beeren'],
  [/fischstabchen|fischstäbchen|schlemmerfilet|backfisch/, 'kb:fischstaebchen'],

  // === Backshop & Teige ===
  [/pizzateig|flammkuchenteig/, 'kb:pizzateig'],
  [/blatterteig|blätterteig|hefeteig|strudelteig/, 'kb:blaetterteig'],
  [/laugenstange|laugenbrotchen|laugenbrötchen/, 'kb:laugenstange'],
  [/laugenbrezel|brezel|breze/, 'kb:laugenbrezel'],
  [/kornerbrotchen|körnerbrötchen|dinkelbrotchen|dinkelbrötchen|mehrkornbrotchen|mehrkornbrötchen|eiweissbrotchen|proteinbrotchen/, 'kb:koernerbroetchen'],
  [/hotdog brotchen|hotdog brötchen|hotdog/, 'kb:hotdog-broetchen'],
  [/burger bun|burgerbrotchen|burgerbrötchen|brioche bun/, 'kb:burger-buns'],
  [/brotchen|brötchen|semmel(?!kn|kl|br)|kaiserbrotchen|kaiserbrötchen/, 'kb:broetchen'],
  [/toastbrot|toast(?!kase|käse)/, 'kb:toastbrot'],
  [/vollkornbrot|kornerbrot|körnerbrot|schwarzbrot|dinkelbrot/, 'kb:vollkornbrot'],
  [/knackebrot|knäckebrot/, 'kb:knaeckebrot'],
  [/zwieback/, 'kb:zwieback'],
  [/fladenbrot|pita/, 'kb:fladenbrot'],
  [/naan/, 'kb:naan'],
  [/wrap|tortilla/, 'kb:wraps'],
  [/ciabatta/, 'kb:ciabatta'],
  [/baguette/, 'kb:baguette'],
  [/bauernbrot|mischbrot|graubrot|sauerteigbrot|brot(?!aufstrich|chen|papier)/, 'kb:bauernbrot'],
  [/donut|doughnut/, 'kb:donut'],
  [/muffin|cupcake/, 'kb:muffin'],
  [/zimtschnecke|franzbrotchen|franzbrötchen/, 'kb:zimtschnecke'],
  [/berliner|krapfen/, 'kb:berliner'],
  [/kuchen(?!rolle)|\btorte\b|torten|kasekuchen|käsekuchen|apfelkuchen/, 'kb:kuchen'],

  // === Exoten & Obst ===
  [/kaktusfeige|prickly pear/, 'kb:kaktusfeige'],
  [/drachenfrucht|pitahaya|pitaya|dragonfruit/, 'kb:drachenfrucht'],
  [/sternfrucht|karambole|carambola|starfruit/, 'kb:sternfrucht'],
  [/guave|guava/, 'kb:guave'],
  [/rambutan/, 'kb:rambutan'],
  [/kumquat/, 'kb:kumquat'],
  [/kochbanane|plantain/, 'kb:kochbanane'],
  [/tamarinde/, 'kb:tamarinde'],
  [/jackfrucht|jackfruit/, 'kb:jackfrucht'],
  [/durian/, 'kb:durian'],
  [/cherimoya|rahmapfel/, 'kb:cherimoya'],
  [/yuzu/, 'kb:yuzu'],
  [/blutorange/, 'kb:blutorange'],
  [/grapefruit|pampelmuse/, 'kb:grapefruit'],
  [/pomelo/, 'kb:pomelo'],
  [/mandarine|clementine|tangerine|satsuma/, 'kb:mandarine'],
  [/orange|apfelsine/, 'kb:orange'],
  [/limette|lime/, 'kb:limette'],
  [/zitrone(?!ngras|nsaure|nsäure)/, 'kb:zitrone'],
  [/gold kiwi|gelbe kiwi|sungold/, 'kb:kiwi-gold'],
  [/kiwi/, 'kb:kiwi-gruen'],
  [/wassermelone/, 'kb:wassermelone'],
  [/honigmelone/, 'kb:honigmelone'],
  [/cantaloupe|galiamelone|netzmelone|zuckermelone|melone/, 'kb:cantaloupe'],
  [/ananas/, 'kb:ananas'],
  [/mango/, 'kb:mango'],
  [/papaya/, 'kb:papaya'],
  [/maracuja|passionsfrucht/, 'kb:maracuja'],
  [/kaki|sharon|persimmon/, 'kb:kaki'],
  [/physalis|kapstachelbeere/, 'kb:physalis'],
  [/litschi|lychee/, 'kb:litschi'],
  [/kokosnuss|kokoswasser/, 'kb:kokosnuss'],
  [/granatapfel/, 'kb:granatapfel'],
  [/feige/, 'kb:feige'],
  [/dattel(?!tomate)/, 'kb:datteln'],
  [/gruner apfel|grüner apfel|granny smith/, 'kb:apfel-gruen'],
  [/apfel|elstar|braeburn|jonagold|gala|pink lady/, 'kb:apfel-rot'],
  [/äpfel/, 'kb:apfel-rot'],
  [/(?<!gluh)birne/, 'kb:birne'],
  [/banane/, 'kb:banane'],
  [/kirsche|sauerkirsche/, 'kb:kirschen'],
  [/erdbeere/, 'kb:erdbeere'],
  [/himbeere/, 'kb:himbeere'],
  [/brombeere/, 'kb:brombeere'],
  [/heidelbeere|blaubeere/, 'kb:heidelbeeren'],
  [/johannisbeere/, 'kb:johannisbeeren'],
  [/stachelbeere/, 'kb:stachelbeeren'],
  [/cranberr|preiselbeere/, 'kb:cranberries'],
  [/holunder/, 'kb:holunderbeeren'],
  [/mirabelle/, 'kb:mirabelle'],
  [/trockenpflaume|backpflaume|dorrpflaume|dörrpflaume|trockenobst/, 'kb:trockenpflaumen'],
  [/pflaume|zwetschge/, 'kb:pflaume'],
  [/pfirsich/, 'kb:pfirsich'],
  [/nektarine/, 'kb:nektarine'],
  [/aprikose|marille/, 'kb:aprikose'],
  [/dunkle trauben|rote trauben|blaue trauben/, 'kb:trauben-dunkel'],
  [/weintraube|traube/, 'kb:trauben-hell'],
  [/rosine|sultanine|korinthe/, 'kb:rosinen'],
  [/rhabarber/, 'kb:rhabarber'],
  [/quitte/, 'kb:quitte'],
  [/avocado(?!dip)/, 'kb:avocado'],

  // === Gemüse, Kohl, Exoten & Kräuter ===
  [/pak choi|pakchoi|bok choy/, 'kb:pak-choi'],
  [/blumenkohl/, 'kb:blumenkohl'],
  [/romanesco/, 'kb:romanesco'],
  [/rosenkohl/, 'kb:rosenkohl'],
  [/rotkohl|blaukraut/, 'kb:rotkohl'],
  [/wirsing/, 'kb:wirsing'],
  [/grunkohl|grünkohl|kale/, 'kb:gruenkohl'],
  [/chinakohl/, 'kb:chinakohl'],
  [/weisskohl|weißkohl|spitzkohl|kohl(?!rabi|e)/, 'kb:weisskohl'],
  [/brokkoli/, 'kb:brokkoli'],
  [/kohlrabi/, 'kb:kohlrabi'],
  [/sauerkraut|kimchi/, 'kb:sauerkraut'],
  [/zucchini|courgette/, 'kb:zucchini'],
  [/aubergine/, 'kb:aubergine'],
  [/butternut/, 'kb:butternut'],
  [/hokkaido|kurbis(?!kern| sonnenblumen)|kürbis(?!kern| sonnenblumen)/, 'kb:hokkaido'],
  [/kirschtomate|cherrytomate|cocktailtomate|minitomate|mini tomate|datteltomate|snacktomate/, 'kb:kirschtomaten'],
  [/tomate/, 'kb:tomate'],
  [/gewurzgurke|gewürzgurke|essiggurke|cornichon/, 'kb:gewuerzgurken'],
  [/gurke|salatgurke|minigurke/, 'kb:gurke'],
  [/gelbe paprika/, 'kb:paprika-gelb'],
  [/grune paprika|grüne paprika|spitzpaprika/, 'kb:paprika-gruen'],
  [/paprika/, 'kb:paprika-rot'],
  [/jalapeno|jalapeño/, 'kb:jalapeno'],
  [/chili|peperoni/, 'kb:chili'],
  [/susskartoffel|süßkartoffel/, 'kb:suesskartoffel'],
  [/kartoffel(?!kl|kn|sch|puffer|salat)|drillinge/, 'kb:kartoffeln'],
  [/karotte|mohre|möhre|mohrrube|mohrrübe/, 'kb:karotte'],
  [/rote zwiebel/, 'kb:rote-zwiebel'],
  [/fruhlingszwiebel|frühlingszwiebel|lauchzwiebel|bundzwiebel/, 'kb:fruehlingszwiebeln'],
  [/schalotte/, 'kb:schalotte'],
  [/zwiebel/, 'kb:zwiebel'],
  [/knoblauch/, 'kb:knoblauch'],
  [/schnittlauch/, 'kb:schnittlauch'],
  [/lauch|porree/, 'kb:lauch'],
  [/staudensellerie|stangensellerie/, 'kb:staudensellerie'],
  [/knollensellerie|sellerieknolle|sellerie/, 'kb:knollensellerie'],
  [/fenchel/, 'kb:fenchel'],
  [/weisser spargel|weißer spargel|stangenspargel/, 'kb:spargel-weiss'],
  [/spargel/, 'kb:spargel-gruen'],
  [/radieschen/, 'kb:radieschen'],
  [/rote bete|rote rube|rote rübe/, 'kb:rote-bete'],
  [/dosenmais|mais.*dose/, 'kb:mais-dose'],
  [/mais(?!kolben)?$/, 'kb:maiskolben'],
  [/maiskolben|zuckermais/, 'kb:maiskolben'],
  [/artischocke/, 'kb:artischocke'],
  [/eisbergsalat|eisberg/, 'kb:eisbergsalat'],
  [/kopfsalat/, 'kb:kopfsalat'],
  [/feldsalat/, 'kb:feldsalat'],
  [/rucola|rauke/, 'kb:rucola'],
  [/babyspinat|blattspinat|spinat/, 'kb:babyspinat'],
  [/chicoree|chicorée|endivie/, 'kb:chicoree'],
  [/radicchio/, 'kb:radicchio'],
  [/romana|salatherz|romersalat|römersalat|herzsalat|salat/, 'kb:romana'],
  [/pastinake|petersilienwurzel/, 'kb:pastinake'],
  [/steckrube|steckrübe|kohlrube|kohlrübe/, 'kb:steckruebe'],
  [/schwarzwurzel|topinambur/, 'kb:schwarzwurzel'],
  [/rettich|daikon/, 'kb:rettich'],
  [/okra/, 'kb:okra'],
  [/maniok|yuca|cassava/, 'kb:maniok'],
  [/chayote/, 'kb:chayote'],
  [/lotuswurzel/, 'kb:lotuswurzel'],
  [/bambussprosse/, 'kb:bambussprossen'],
  [/edamame/, 'kb:edamame'],
  [/sprossen|mungbohnen|sojasprossen|keimlinge/, 'kb:sprossen'],
  [/kresse/, 'kb:kresse'],
  [/zuckerschote|kaiserschote|(?<!kicher)erbse/, 'kb:zuckerschoten'],
  [/grune bohne|grüne bohne|buschbohne|prinzessbohne|stangenbohne/, 'kb:gruene-bohnen'],
  [/zitronengras/, 'kb:zitronengras'],
  [/kurkumawurzel|kurkuma/, 'kb:kurkuma'],
  [/ingwer/, 'kb:ingwer'],
  [/basilikum/, 'kb:basilikum'],
  [/petersilie/, 'kb:petersilie'],
  [/schnittlauch/, 'kb:schnittlauch'],
  [/dill/, 'kb:dill'],
  [/rosmarin/, 'kb:rosmarin'],
  [/thymian|oregano|majoran/, 'kb:thymian'],
  [/minze|pfefferminze/, 'kb:minze'],
  [/koriander/, 'kb:koriander'],
  [/schwarze olive|kalamata/, 'kb:oliven-schwarz'],
  [/olive/, 'kb:oliven-gruen'],
  [/kapern|kaper/, 'kb:kapern'],

  // === Käse, Dips & Veggie ===
  [/kase|käse/, '__check_cheese__'],
  [/gouda|edamer|butterkase|butterkäse|maasdamer|tilsiter|schnittkase|schnittkäse|scheibenkase|scheibenkäse/, 'kb:gouda'],
  [/emmentaler|bergkase|bergkäse/, 'kb:emmentaler'],
  [/cheddar/, 'kb:cheddar'],
  [/parmesan|grana padano|pecorino|hartkase|hartkäse/, 'kb:parmesan'],
  [/burrata/, 'kb:burrata'],
  [/mozzarella/, 'kb:mozzarella'],
  [/feta|hirtenkase|hirtenkäse|schafskase|schafskäse|kasewurfel|käsewürfel/, 'kb:feta'],
  [/halloumi|grillkase|grillkäse/, 'kb:halloumi'],
  [/camembert|brie|weichkase|weichkäse/, 'kb:camembert'],
  [/korniger frischkase|körniger frischkäse|huttenkase|hüttenkäse|cottage cheese/, 'kb:huettenkaese'],
  [/frischkase|frischkäse|philadelphia|brotaufstrich|aufstrich/, 'kb:frischkaese'],
  [/mascarpone/, 'kb:mascarpone'],
  [/ricotta/, 'kb:ricotta'],
  [/ziegenkase|ziegenkäse|ziegenrolle|chevre/, 'kb:ziegenkaese'],
  [/gorgonzola|roquefort|blauschimmel/, 'kb:gorgonzola'],
  [/reibekase|reibekäse|gratinkase|gratinkäse|streukase|streukäse|pizzakase|pizzakäse/, 'kb:reibekaese'],
  [/schmelzkase|schmelzkäse|toastkase|toastkäse|scheibletten/, 'kb:schmelzkaese'],
  [/obazda/, 'kb:obazda'],
  [/hummus|humus/, 'kb:hummus'],
  [/tzatziki|zaziki/, 'kb:tzatziki'],
  [/guacamole|avocadodip/, 'kb:guacamole'],
  [/rauchertofu|räuchertofu|tempeh|seitan/, 'kb:raeuchertofu'],
  [/tofu/, 'kb:tofu'],
  [/veggie|fleischersatz|soja patty/, 'kb:veggie-patty'],
  [/falafel/, 'kb:falafel'],
  [/margarine|streichfett/, 'kb:margarine'],
  [/butter(?!milch|keks|brot|kase|käse)/, 'kb:butter'],
  [/\beier\b|\bei\b|bio eier|freiland/, 'kb:eier'],

  // === Fleisch, Wurst & Fisch ===
  [/hackfleisch|rinderhack|schweinehack|mett|tatar/, 'kb:hackfleisch'],
  [/hahnchenkeule|hähnchenkeule|drumstick|schenkel/, 'kb:haehnchenkeule'],
  [/hahnchenschnitzel|hähnchenschnitzel|putenschnitzel|schnitzel|cordon bleu/, 'kb:schnitzel'],
  [/hahnchen|hähnchen|huhnchen|hühnchen|geflugel|geflügel/, 'kb:haehnchenbrust'],
  [/pute|putenbrust/, 'kb:putenbrust'],
  [/steak|rumpsteak|entrecote|rinderfilet/, 'kb:rindersteak'],
  [/gulasch|braten/, 'kb:gulasch'],
  [/schweinefilet|kotelett|lende/, 'kb:schweinefilet'],
  [/rohschinken|parmaschinken|serrano|schwarzwalder|schwarzwälder|prosciutto/, 'kb:rohschinken'],
  [/kochschinken|schinken/, 'kb:kochschinken'],
  [/salami|cervelat|mettwurst/, 'kb:salami'],
  [/bratwurst|rostbratwurst|grillwurst|nurnberger|nürnberger/, 'kb:bratwurst'],
  [/weisswurst|weißwurst/, 'kb:weisswurst'],
  [/wiener|wurstchen|würstchen|bockwurst|frankfurter/, 'kb:wiener'],
  [/leberwurst|teewurst|streichwurst/, 'kb:leberwurst'],
  [/leberkase|leberkäse|fleischkase|fleischkäse/, 'kb:leberkaese'],
  [/speck|bacon|bauchspeck/, 'kb:speck'],
  [/frikadelle|bulette|fleischpflanzerl|kofte|köfte|hackballchen|hackbällchen/, 'kb:frikadellen'],
  [/raucherlachs|räucherlachs|gravad/, 'kb:raeucherlachs'],
  [/lachs/, 'kb:lachsfilet'],
  [/thunfisch/, 'kb:thunfisch'],
  [/garnele|shrimp|scampi|krabbe/, 'kb:garnelen'],
  [/tintenfisch|calamari|oktopus|krake/, 'kb:tintenfisch'],
  [/muschel|auster|vongole/, 'kb:muscheln'],
  [/fisch|forelle|kabeljau|dorade|seelachs|zander|makrele|sardine|hering|matjes|pangasius/, 'kb:forelle'],

  // === Vorrat, Nudeln, Reis, Weltküche ===
  [/semmelknodel|semmelkloesse|semmelklosse|serviettenknodel|brezenknodel|breznknodel/, 'kb:semmelknoedel'],
  [/kartoffelklosse|kartoffelklose|kartoffelknodel|klosse|klose|kloss|klossteig|knodel/, 'kb:kloesse'],
  [/maultasche/, 'kb:maultaschen'],
  [/schupfnudel/, 'kb:schupfnudeln'],
  [/lasagne/, 'kb:lasagneplatten'],
  [/spaghetti|tagliatelle|linguine/, 'kb:spaghetti'],
  [/penne|fusilli|rigatoni|farfalle|makkaroni|nudel(?!n)|\bpasta\b/, 'kb:penne'],
  [/nudeln/, 'kb:spaghetti'],
  [/tortellini|ravioli|pelmeni/, 'kb:tortellini'],
  [/gnocchi/, 'kb:gnocchi'],
  [/spatzle|spätzle|knopfle|knöpfle/, 'kb:spaetzle'],
  [/sushi/, 'kb:sushi'],
  [/ramen|glasnudel|reisnudel|soba|udon|mie nudel/, 'kb:ramen'],
  [/reis(?!waffel|milch|essig)/, 'kb:reis'],
  [/couscous|polenta|hirse/, 'kb:couscous'],
  [/bulgur|buchweizen|graupen/, 'kb:bulgur'],
  [/quinoa|amaranth/, 'kb:quinoa'],
  [/linse/, 'kb:linsen'],
  [/kichererbse/, 'kb:kichererbsen'],
  [/kidneybohne|schwarze bohne|weisse bohne|weiße bohne/, 'kb:kidneybohnen'],
  [/taco|salsa|tex mex|fajita/, 'kb:taco-shells'],

  // === Nüsse, Kerne & Saaten ===
  [/mandel/, 'kb:mandeln'],
  [/walnuss|walnusse|walnüsse|pekan/, 'kb:walnuesse'],
  [/haselnuss|haselnusse|haselnüsse/, 'kb:haselnuesse'],
  [/cashew|macadamia/, 'kb:cashews'],
  [/pistazie/, 'kb:pistazien'],
  [/erdnuss|erdnusse|erdnüsse/, 'kb:erdnuesse'],
  [/kurbiskern|kürbiskern|sonnenblumenkern|pinienkern|sesam|mohn/, 'kb:kerne'],
  [/chia|leinsamen|flohsamen/, 'kb:chiasamen'],

  // === Getränke ===
  [/mineralwasser|sprudel|wasser(?!melone|eis)/, 'kb:wasser'],
  [/cola|fanta|sprite|limonade|limo|spezi|mezzo/, 'kb:cola'],
  [/eistee|iced tea/, 'kb:eistee'],
  [/energy|red bull/, 'kb:energy-drink'],
  [/kaffeekapsel|kaffeepad|kapsel/, 'kb:kaffeekapseln'],
  [/kaffee|espresso/, 'kb:kaffee'],
  [/matcha|gruner tee|grüner tee|gruntee|grüntee/, 'kb:matcha'],
  [/tee(?!licht|wurst)/, 'kb:tee'],
  [/bier|pils|weizen(?!mehl|brot)|radler/, 'kb:bier'],
  [/rotwein|gluhwein|glühwein/, 'kb:rotwein'],
  [/weisswein|weißwein|rosewein|rosé/, 'kb:weisswein'],
  [/sekt|prosecco|champagner/, 'kb:sekt'],
  [/spirituose|\bgin\b|\brum\b|wodka|whisky|likor|likör|schnaps/, 'kb:spirituose'],
  [/sirup|aperol|grenadine/, 'kb:sirup'],

  // === Drogerie, Pflege & Baby ===
  [/handseife|flussigseife|flüssigseife|seife/, 'kb:handseife'],
  [/duschgel|bodywash/, 'kb:duschgel'],
  [/shampoo|spulung|spülung|haarkur|haarspray|haargel/, 'kb:shampoo'],
  [/zahnpasta|zahncreme|mundspulung|mundspülung/, 'kb:zahnpasta'],
  [/zahnburste|zahnbürste|zahnseide/, 'kb:zahnbuerste'],
  [/deo|deodorant|antitranspirant/, 'kb:deo'],
  [/sonnencreme|sonnenmilch|sonnenschutz/, 'kb:sonnencreme'],
  [/gesichtscreme|bodylotion|handcreme|creme|nivea|lotion/, 'kb:creme'],
  [/rasierer|rasierklinge|rasierschaum/, 'kb:rasierer'],
  [/wattepad|wattestabchen|wattestäbchen|abschmink/, 'kb:wattepads'],
  [/taschentuch|taschentucher|taschentücher|tempo|kosmetiktuch/, 'kb:taschentuecher'],
  [/tampon|binde|slipeinlage|damenhygiene/, 'kb:damenhygiene'],
  [/pflaster|verband|desinfektion/, 'kb:pflaster'],
  [/vitamin|tablette|magnesium|ibuprofen|medizin/, 'kb:vitamine'],
  [/lippenbalsam|labello|lippenpflege/, 'kb:lippenbalsam'],
  [/windel|pampers/, 'kb:windeln'],
  [/feuchttuch|feuchttucher|feuchttücher|babytuch/, 'kb:feuchttuecher'],
  [/babybrei|gläschen|babynahrung/, 'kb:babybrei'],
  [/babymilch|pre milch|milchpulver/, 'kb:babymilch'],
  [/babyflasche|schnuller|fläschchen/, 'kb:babyflasche'],

  // === Haushalt, Reinigung, Tierbedarf & Saison ===
  [/toilettenpapier|klopapier|wc papier/, 'kb:toilettenpapier'],
  [/kuchenrolle|küchenrolle|zewa|haushaltstuch/, 'kb:kuechenrolle'],
  [/spulmaschinentab|spülmaschinentab|geschirrspultab|geschirrspültab|pods/, 'kb:spuelmaschinentabs'],
  [/klarspuler|klarspüler|geschirrspulsalz|geschirrspülsalz|spulmaschinensalz|spülmaschinensalz/, 'kb:klarspueler'],
  [/spulmittel|spülmittel|spuli|spüli/, 'kb:spuelmittel'],
  [/waschmittel|vollwaschmittel|colorwaschmittel|feinwaschmittel|waschpulver/, 'kb:waschmittel'],
  [/weichspuler|weichspüler|hygienespuler|hygienespüler|fleckentferner/, 'kb:weichspueler'],
  [/wc reiniger|wc stein|wc ente|abflussreiniger|entkalker/, 'kb:wc-reiniger'],
  [/allzweckreiniger|glasreiniger|badreiniger|essigreiniger|putzmittel|reiniger|scheuermilch/, 'kb:allzweckreiniger'],
  [/schwamm|putzlappen|mikrofaser|lappen/, 'kb:schwamm'],
  [/mullbeutel|müllbeutel|mullsack|müllsack|mulltute|mülltüte/, 'kb:muellbeutel'],
  [/alufolie|frischhaltefolie/, 'kb:alufolie'],
  [/backpapier|butterbrotpapier/, 'kb:backpapier'],
  [/gefrierbeutel|zipperbeutel|frischhaltebeutel/, 'kb:gefrierbeutel'],
  [/katzenstreu/, 'kb:katzenstreu'],
  [/katzenfutter|katzenleckerli/, 'kb:katzenfutter'],
  [/hundeleckerli|kauknochen|knochen/, 'kb:hundeleckerli'],
  [/hundefutter/, 'kb:hundefutter'],
  [/blumen|pflanze|tulpe|rose/, 'kb:blumen'],
  [/kerze|teelicht/, 'kb:kerze'],
  [/batterie|akku/, 'kb:batterien'],
  [/gluhbirne|glühbirne|led|lampe|leuchtmittel/, 'kb:gluehbirne'],
  [/grillkohle|grillanzunder|grillanzünder|feuerzeug|streichholz/, 'kb:grillkohle'],
  [/geschenk|paket|gutschein/, 'kb:geschenk'],
  [/einkaufskorb/, 'kb:korbly-fallback'],
];

const CHEESE_FALLBACK_RULES: Array<[RegExp, string]> = [
  [/parmesan|grana padano|pecorino|hartkase|hartkäse/, 'kb:parmesan'],
  [/cheddar/, 'kb:cheddar'],
  [/emmentaler|bergkase|bergkäse/, 'kb:emmentaler'],
  [/feta|hirtenkase|hirtenkäse|schafskase|schafskäse|kasewurfel/, 'kb:feta'],
  [/mozzarella/, 'kb:mozzarella'],
  [/burrata/, 'kb:burrata'],
  [/halloumi|grillkase|grillkäse/, 'kb:halloumi'],
  [/camembert|brie|weichkase|weichkäse/, 'kb:camembert'],
  [/korniger frischkase|körniger frischkäse|huttenkase|hüttenkäse|cottage/, 'kb:huettenkaese'],
  [/frischkase|frischkäse/, 'kb:frischkaese'],
  [/ziegenkase|ziegenkäse|chevre/, 'kb:ziegenkaese'],
  [/gorgonzola|blauschimmel|roquefort/, 'kb:gorgonzola'],
  [/reibekase|reibekäse|gratinkase|gratinkäse|streukase|streukäse|pizzakase|pizzakäse/, 'kb:reibekaese'],
  [/schmelzkase|schmelzkäse|toastkase|toastkäse/, 'kb:schmelzkaese'],
  [/leberkase|leberkäse|fleischkase|fleischkäse/, 'kb:leberkaese'],
  [/kasekuchen|käsekuchen/, 'kb:kuchen'],
];

export function matchSpecificIconId(normalizedName: string): string | undefined {
  if (!normalizedName) return undefined;
  if (/fliegenpilz/.test(normalizedName)) return undefined;
  const f = fold(normalizedName);

  // Vorab spezifische Käse-/Kuchen-/Leberkäse-Treffer vor dem allgemeinen Gouda-Fallback
  for (const [pattern, id] of CHEESE_FALLBACK_RULES) {
    if (pattern.test(f) && BY_ID.has(id)) return id;
  }

  for (const [pattern, id] of SPECIFIC_ICON_ID_RULES) {
    if (id === '__check_cheese__') continue;
    if (pattern.test(f) && BY_ID.has(id)) {
      return id;
    }
  }

  if (/kase|käse/.test(f) && BY_ID.has('kb:gouda')) {
    return 'kb:gouda';
  }
  return undefined;
}

/** Deutsche & englische Volltextsuche über alle Korbly-Icons. */
export function searchIcons(query: string, category?: string, limit = 500): IconEntry[] {
  const tokens = fold(query).split(/\s+/).filter(Boolean);
  const pool = SEARCH_INDEX.filter(
    (s) => !category || category === 'all' || s.entry.category === category,
  );
  if (tokens.length === 0) {
    return pool
      .sort((a, b) => a.labelFold.localeCompare(b.labelFold, 'de'))
      .slice(0, limit)
      .map((s) => s.entry);
  }

  return pool
    .map((s) => {
      let score = 0;
      for (const t of tokens) {
        const labelIdx = s.labelFold.indexOf(t);
        const idx = s.haystack.indexOf(t);
        if (idx < 0) return { entry: s.entry, score: -1 };
        if (s.labelFold === t) score += 20;
        else if (labelIdx === 0) score += 10;
        else if (labelIdx > 0) score += 5;
        else if (s.haystack.includes(` ${t}`)) score += 3;
        else score += 1;
      }
      return { entry: s.entry, score };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || a.entry.label.localeCompare(b.entry.label, 'de'))
    .slice(0, limit)
    .map((r) => r.entry);
}
