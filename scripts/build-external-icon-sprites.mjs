// Erzeugt Offline-SVG-Sprites + Registry-Einträge aus:
// - iconi-to/free-food (MIT, 120 farbige Food-SVGs)
// - michaelbollin/food-icons (CC BY 4.0, 743 Zutaten/Getränke/Gerichte/Utensilien)
// Quelle muss lokal entpackt unter $env:TEMP/korbly-icons liegen (oder per Argument übergeben).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srcRoot = process.argv[2] || path.join(process.env.TEMP || process.env.TMP || '/tmp', 'korbly-icons');

const ICONITO_DE = {
  almond: ['Mandel', 'obst', '🌰', 'mandeln nuss nüsse'],
  apple: ['Apfel', 'obst', '🍎', 'äpfel elstar braeburn'],
  bacon: ['Speck', 'fleisch', '🥓', 'bacon frühstücksspeck'],
  baguette: ['Baguette', 'backwaren', '🥖', 'ciabatta stangenbrot'],
  banana: ['Banane', 'obst', '🍌', 'bananen'],
  banana_bread: ['Bananenbrot', 'backwaren', '🍞', 'kuchen brot'],
  basil: ['Basilikum', 'gemuese', '🌿', 'kräuter pesto'],
  bean: ['Bohne', 'gemuese', '🫘', 'bohnen kidneybohnen'],
  beef: ['Rindfleisch', 'fleisch', '🥩', 'steak rind hackfleisch'],
  beer: ['Bier', 'getraenke', '🍺', 'pils weizen radler'],
  bell_pepper: ['Paprika', 'gemuese', '🫑', 'spitzpaprika'],
  blueberry: ['Heidelbeere', 'obst', '🫐', 'blaubeere blaubeeren heidelbeeren beeren'],
  bread: ['Brot', 'backwaren', '🍞', 'vollkornbrot mischbrot graubrot'],
  broccoli: ['Brokkoli', 'gemuese', '🥦', 'gemüse'],
  brownie: ['Brownie', 'backwaren', '🍫', 'schokokuchen'],
  burger: ['Burger', 'fleisch', '🍔', 'frikadelle patty'],
  burrito: ['Burrito', 'vorrat', '🌯', 'wrap tortilla'],
  butter: ['Butter', 'kuehlregal', '🧈', 'margarine streichfett'],
  cake: ['Kuchen', 'backwaren', '🍰', 'torte'],
  candy: ['Bonbon', 'snacks', '🍬', 'süßigkeiten gummibärchen'],
  carrot: ['Karotte', 'gemuese', '🥕', 'möhre mohrrübe karotten möhren'],
  cheese: ['Käse', 'kuehlregal', '🧀', 'gouda emmentaler bergkäse'],
  cheesecake: ['Käsekuchen', 'backwaren', '🍰', 'kuchen'],
  chicken: ['Hähnchen', 'fleisch', '🍗', 'hühnchen geflügel hähnchenbrust'],
  chicken_wing: ['Hähnchenflügel', 'fleisch', '🍗', 'wings geflügel'],
  chickpea: ['Kichererbse', 'gemuese', '🫘', 'kichererbsen hummus'],
  chocolate: ['Schokolade', 'snacks', '🍫', 'schoko kakao'],
  chocolate_cake: ['Schokokuchen', 'backwaren', '🍰', 'torte'],
  cilantro: ['Koriander', 'gemuese', '🌿', 'kräuter'],
  cocktail: ['Cocktail', 'getraenke', '🍸', 'drink'],
  coffee: ['Kaffee', 'getraenke', '☕', 'espresso bohnen'],
  coleslaw: ['Krautsalat', 'gemuese', '🥗', 'salat kohl'],
  cookie: ['Keks', 'snacks', '🍪', 'kekse cookie plätzchen'],
  corn: ['Mais', 'gemuese', '🌽', 'maiskolben zuckermais'],
  cream: ['Sahne', 'kuehlregal', '🥛', 'schlagsahne kochsahne'],
  croissant: ['Croissant', 'backwaren', '🥐', 'brötchen'],
  croissant_sweet: ['Schokocroissant', 'backwaren', '🥐', 'gebäck'],
  cucumber: ['Gurke', 'gemuese', '🥒', 'salatgurke essiggurke'],
  cupcake: ['Muffin', 'backwaren', '🧁', 'cupcake'],
  curry: ['Curry', 'vorrat', '🍛', 'currygericht'],
  donut: ['Donut', 'backwaren', '🍩', 'berliner krapfen'],
  dumpling: ['Teigtasche', 'vorrat', '🥟', 'maultaschen ravioli tortellini gnocchi'],
  egg: ['Ei', 'kuehlregal', '🥚', 'eier'],
  enchilada: ['Enchilada', 'vorrat', '🌯', 'tex-mex'],
  fish: ['Fisch', 'fleisch', '🐟', 'fischfilet'],
  flour: ['Mehl', 'vorrat', '🌾', 'weizenmehl dinkelmehl roggenmehl'],
  french_toast: ['Armer Ritter', 'backwaren', '🍞', 'toast'],
  fried_egg_dish: ['Spiegelei', 'kuehlregal', '🍳', 'ei'],
  fries: ['Pommes', 'vorrat', '🍟', 'pommes frites'],
  garlic: ['Knoblauch', 'gemuese', '🧄', 'zehe'],
  grape: ['Weintraube', 'obst', '🍇', 'trauben traube'],
  ham: ['Schinken', 'fleisch', '🥓', 'kochschinken rohschinken'],
  honey: ['Honig', 'vorrat', '🍯', 'bienenhonig'],
  ice_cream: ['Eis', 'kuehlregal', '🍨', 'eiscreme'],
  juice: ['Saft', 'getraenke', '🧃', 'apfelsaft orangensaft'],
  kale: ['Grünkohl', 'gemuese', '🥬', 'kohl'],
  lamb: ['Lamm', 'fleisch', '🥩', 'lammfleisch'],
  lasagna: ['Lasagne', 'vorrat', '🍝', 'pasta auflauf'],
  lemon: ['Zitrone', 'obst', '🍋', 'zitronen'],
  lentil: ['Linse', 'gemuese', '🫘', 'linsen'],
  lettuce: ['Salat', 'gemuese', '🥬', 'kopfsalat eisbergsalat'],
  lime: ['Limette', 'obst', '🍋‍🟩', 'limetten'],
  maple_syrup: ['Ahornsirup', 'vorrat', '🍁', 'sirup'],
  mayonnaise: ['Mayonnaise', 'vorrat', '🫙', 'mayo remoulade'],
  meatball: ['Frikadelle', 'fleisch', '🥩', 'hackbällchen bulette'],
  milk: ['Milch', 'kuehlregal', '🥛', 'vollmilch hafermilch'],
  mint: ['Minze', 'gemuese', '🌿', 'pfefferminze kräuter'],
  mushroom: ['Champignon', 'gemuese', '🍄‍🟫', 'champignons pilz pilze brauner pilz speisepilz'],
  noodles: ['Nudeln', 'vorrat', '🍜', 'ramen asianudeln'],
  oats: ['Haferflocken', 'vorrat', '🥣', 'hafer müsli porridge'],
  olive: ['Olive', 'gemuese', '🫒', 'oliven'],
  olive_oil: ['Olivenöl', 'vorrat', '🫒', 'öl speiseöl'],
  onion: ['Zwiebel', 'gemuese', '🧅', 'zwiebeln schalotte'],
  orange: ['Orange', 'obst', '🍊', 'apfelsine mandarine'],
  oregano: ['Oregano', 'gemuese', '🌿', 'kräuter gewürz'],
  pad_thai: ['Pad Thai', 'vorrat', '🍜', 'nudeln'],
  pancake: ['Pfannkuchen', 'backwaren', '🥞', 'pancake'],
  parsley: ['Petersilie', 'gemuese', '🌿', 'kräuter'],
  pasta: ['Pasta', 'vorrat', '🍝', 'spaghetti penne fusilli nudeln'],
  pasta_dish: ['Pastagericht', 'vorrat', '🍝', 'spaghetti'],
  peanut: ['Erdnuss', 'snacks', '🥜', 'erdnüsse erdnussbutter'],
  pie: ['Kuchenstück', 'backwaren', '🥧', 'pie apfelkuchen'],
  pizza: ['Pizza', 'vorrat', '🍕', 'tiefkühlpizza'],
  pork: ['Schweinefleisch', 'fleisch', '🥩', 'schwein schnitzel'],
  potato: ['Kartoffel', 'gemuese', '🥔', 'kartoffeln drillinge'],
  quinoa: ['Quinoa', 'vorrat', '🌾', 'getreide bulgur couscous'],
  ramen: ['Ramen', 'vorrat', '🍜', 'suppe nudeln'],
  rice: ['Reis', 'vorrat', '🍚', 'basmatireis jasminreis'],
  rice_bowl: ['Reisschale', 'vorrat', '🍚', 'reis'],
  rosemary: ['Rosmarin', 'gemuese', '🌿', 'kräuter'],
  salad: ['Salatschüssel', 'gemuese', '🥗', 'salat'],
  salmon: ['Lachs', 'fleisch', '🐟', 'räucherlachs lachsfilet'],
  sandwich: ['Sandwich', 'backwaren', '🥪', 'stulle toast'],
  sausage: ['Wurst', 'fleisch', '🌭', 'bratwurst wiener bockwurst'],
  shrimp: ['Garnele', 'fleisch', '🦐', 'garnelen shrimps scampi'],
  smoothie: ['Smoothie', 'getraenke', '🧃', 'fruchtsmoothie'],
  soda: ['Limonade', 'getraenke', '🥤', 'cola fanta sprite limo'],
  soup: ['Suppe', 'vorrat', '🍲', 'eintopf brühe'],
  spinach: ['Spinat', 'gemuese', '🥬', 'babyspinat'],
  squid: ['Tintenfisch', 'fleisch', '🦑', 'calamari'],
  stew: ['Eintopf', 'vorrat', '🍲', 'suppe gulasch'],
  strawberry: ['Erdbeere', 'obst', '🍓', 'erdbeeren'],
  sugar: ['Zucker', 'vorrat', '🧂', 'puderzucker gelierzucker'],
  sushi: ['Sushi', 'fleisch', '🍣', 'maki'],
  taco: ['Taco', 'vorrat', '🌮', 'nachos'],
  tea: ['Tee', 'getraenke', '🫖', 'kräutertee früchtetee'],
  thyme: ['Thymian', 'gemuese', '🌿', 'kräuter'],
  tofu: ['Tofu', 'kuehlregal', '🧈', 'räuchertofu tempeh'],
  tomato: ['Tomate', 'gemuese', '🍅', 'tomaten kirschtomaten'],
  tortilla: ['Tortilla', 'backwaren', '🫓', 'wrap fladenbrot'],
  tuna: ['Thunfisch', 'fleisch', '🐟', 'thunfischdose'],
  turkey: ['Pute', 'fleisch', '🍗', 'putenbrust geflügel'],
  vinegar: ['Essig', 'vorrat', '🍾', 'balsamico apfelessig'],
  waffle: ['Waffel', 'backwaren', '🧇', 'waffeln'],
  walnut: ['Walnuss', 'snacks', '🌰', 'walnüsse nuss nüsse'],
  water: ['Wasser', 'getraenke', '💧', 'mineralwasser sprudel'],
  watermelon: ['Wassermelone', 'obst', '🍉', 'melone'],
  wine: ['Wein', 'getraenke', '🍷', 'rotwein weißwein rosé'],
  yogurt: ['Joghurt', 'kuehlregal', '🥣', 'naturjoghurt skyr quark'],
  zucchini: ['Zucchini', 'gemuese', '🥒', 'zucchinis courgette'],
};

const FOOD_DE = {
  almond_milk: ['Mandelmilch', 'getraenke', '🥛', 'mandeldrink pflanzenmilch'],
  apple_juice: ['Apfelsaft', 'getraenke', '🧃', 'saft apfelschorle'],
  apple_cider_vinegar: ['Apfelessig', 'vorrat', '🍾', 'essig'],
  asparagus: ['Spargel', 'gemuese', '🥬', 'weißer spargel grüner spargel'],
  avocado: ['Avocado', 'obst', '🥑', 'avocados'],
  balsamic_vinegar: ['Balsamico', 'vorrat', '🍾', 'essig balsamico-essig'],
  beet: ['Rote Bete', 'gemuese', '🫜', 'rote rübe'],
  blackberry: ['Brombeere', 'obst', '🫐', 'brombeeren beeren'],
  brussels_sprouts: ['Rosenkohl', 'gemuese', '🥬', 'kohl'],
  buttermilk: ['Buttermilch', 'kuehlregal', '🥛', 'kefir'],
  cabbage: ['Weißkohl', 'gemuese', '🥬', 'spitzkohl kohl'],
  capers: ['Kapern', 'vorrat', '🫒', 'glas'],
  cashew: ['Cashew', 'snacks', '🥜', 'cashews cashewkerne'],
  cauliflower: ['Blumenkohl', 'gemuese', '🥦', 'romanesco'],
  celery: ['Sellerie', 'gemuese', '🥬', 'staudensellerie knollensellerie'],
  champagne: ['Sekt', 'getraenke', '🍾', 'champagner prosecco'],
  cheddar: ['Cheddar', 'kuehlregal', '🧀', 'käse'],
  cherry: ['Kirsche', 'obst', '🍒', 'kirschen'],
  chia_seeds: ['Chiasamen', 'vorrat', '🌾', 'samen saaten'],
  chives: ['Schnittlauch', 'gemuese', '🌿', 'kräuter'],
  cinnamon: ['Zimt', 'vorrat', '🧂', 'gewürz'],
  cocoa_powder: ['Kakaopulver', 'vorrat', '🍫', 'backkakao kakao'],
  coconut_milk: ['Kokosmilch', 'vorrat', '🥥', 'kokos dose'],
  coffee_beans: ['Kaffeebohnen', 'getraenke', '☕', 'kaffee espresso'],
  cornstarch: ['Speisestärke', 'vorrat', '🌾', 'stärke'],
  cottage_cheese: ['Körniger Frischkäse', 'kuehlregal', '🧀', 'hüttenkäse frischkäse'],
  couscous: ['Couscous', 'vorrat', '🌾', 'getreide'],
  cranberry: ['Cranberry', 'obst', '🍒', 'preiselbeere cranberries'],
  cream_cheese: ['Frischkäse', 'kuehlregal', '🧀', 'streichkäse'],
  creme_fraiche: ['Crème fraîche', 'kuehlregal', '🥣', 'schmand sauerrahm'],
  date: ['Dattel', 'obst', '🌴', 'datteln'],
  dijon_mustard: ['Dijonsenf', 'vorrat', '🫙', 'senf'],
  dill: ['Dill', 'gemuese', '🌿', 'kräuter'],
  espresso: ['Espresso', 'getraenke', '☕', 'kaffee'],
  fennel: ['Fenchel', 'gemuese', '🥬', 'gemüse'],
  feta: ['Feta', 'kuehlregal', '🧀', 'schafskäse hirtenkäse'],
  fig: ['Feige', 'obst', '🫐', 'feigen'],
  flaxseed: ['Leinsamen', 'vorrat', '🌾', 'samen'],
  gnocchi: ['Gnocchi', 'vorrat', '🥟', 'pasta'],
  goat_cheese: ['Ziegenkäse', 'kuehlregal', '🧀', 'käse'],
  gouda: ['Gouda', 'kuehlregal', '🧀', 'käse'],
  grapefruit: ['Grapefruit', 'obst', '🍊', 'pampelmuse'],
  greek_yogurt: ['Griechischer Joghurt', 'kuehlregal', '🥣', 'joghurt skyr'],
  green_bean: ['Grüne Bohne', 'gemuese', '🫛', 'buschbohnen bohnen'],
  green_onion: ['Frühlingszwiebel', 'gemuese', '🧅', 'lauchzwiebel'],
  green_tea: ['Grüner Tee', 'getraenke', '🍵', 'tee'],
  hazelnut: ['Haselnuss', 'snacks', '🌰', 'haselnüsse'],
  herbes_de_provence: ['Kräuter der Provence', 'vorrat', '🌿', 'kräuter gewürz'],
  horseradish: ['Meerrettich', 'vorrat', '🫜', 'wasabi'],
  hummus: ['Hummus', 'kuehlregal', '🥣', 'kichererbsen dip'],
  iced_tea: ['Eistee', 'getraenke', '🧋', 'tee'],
  jalapeno: ['Jalapeño', 'gemuese', '🌶️', 'chili peperoni'],
  jam: ['Marmelade', 'vorrat', '🫙', 'konfitüre gelee aufstrich'],
  kefir: ['Kefir', 'kuehlregal', '🥛', 'milch'],
  ketchup: ['Ketchup', 'vorrat', '🍅', 'tomatenketchup'],
  kiwi: ['Kiwi', 'obst', '🥝', 'kiwis'],
  leek: ['Lauch', 'gemuese', '🥬', 'porree'],
  macadamia: ['Macadamia', 'snacks', '🌰', 'nuss nüsse'],
  mango: ['Mango', 'obst', '🥭', 'mangos'],
  mascarpone: ['Mascarpone', 'kuehlregal', '🧀', 'frischkäse'],
  matcha: ['Matcha', 'getraenke', '🍵', 'tee'],
  mineral_water: ['Mineralwasser', 'getraenke', '💧', 'sprudel wasser'],
  mozzarella: ['Mozzarella', 'kuehlregal', '🧀', 'käse burrata'],
  mushroom: ['Pilz', 'gemuese', '🍄‍🟫', 'champignon champignons speisepilz'],
  mustard: ['Senf', 'vorrat', '🫙', 'mittelscharfer senf'],
  napa_cabbage: ['Chinakohl', 'gemuese', '🥬', 'kohl'],
  nectarine: ['Nektarine', 'obst', '🍑', 'pfirsich'],
  nutmeg: ['Muskat', 'vorrat', '🧂', 'muskatnuss gewürz'],
  oat_milk: ['Hafermilch', 'getraenke', '🥛', 'haferdrink pflanzenmilch'],
  orange_juice: ['Orangensaft', 'getraenke', '🧃', 'o-saft saft'],
  oyster_mushroom: ['Austernpilz', 'gemuese', '🍄‍🟫', 'kräuterseitling pilz'],
  paprika: ['Paprikapulver', 'vorrat', '🌶️', 'gewürz paprika'],
  parmesan: ['Parmesan', 'kuehlregal', '🧀', 'grana padano pecorino'],
  passion_fruit: ['Maracuja', 'obst', '🥭', 'passionsfrucht'],
  pea: ['Erbse', 'gemuese', '🫛', 'erbsen zuckerschote'],
  peach: ['Pfirsich', 'obst', '🍑', 'pfirsiche'],
  pear: ['Birne', 'obst', '🍐', 'birnen'],
  pecan: ['Pekannuss', 'snacks', '🌰', 'nuss'],
  pesto: ['Pesto', 'vorrat', '🫙', 'pesto verde rosso'],
  pine_nut: ['Pinienkerne', 'vorrat', '🌰', 'kerne'],
  pineapple: ['Ananas', 'obst', '🍍', 'frucht'],
  pistachio: ['Pistazie', 'snacks', '🥜', 'pistazien'],
  plum: ['Pflaume', 'obst', '🫐', 'zwetschge pflaumen'],
  pomegranate: ['Granatapfel', 'obst', '🍎', 'frucht'],
  popcorn: ['Popcorn', 'snacks', '🍿', 'snack'],
  powdered_sugar: ['Puderzucker', 'vorrat', '🧂', 'zucker'],
  pretzel: ['Brezel', 'backwaren', '🥨', 'laugenbrezel'],
  prosecco: ['Prosecco', 'getraenke', '🍾', 'sekt'],
  pumpkin: ['Kürbis', 'gemuese', '🎃', 'hokkaido butternut'],
  pumpkin_seed: ['Kürbiskerne', 'vorrat', '🌰', 'kerne'],
  radish: ['Radieschen', 'gemuese', '🫜', 'rettich'],
  raisin: ['Rosine', 'obst', '🍇', 'rosinen sultaninen'],
  raspberry: ['Himbeere', 'obst', '🍓', 'himbeeren beeren'],
  red_cabbage: ['Rotkohl', 'gemuese', '🥬', 'blaukraut kohl'],
  red_onion: ['Rote Zwiebel', 'gemuese', '🧅', 'zwiebel'],
  red_wine: ['Rotwein', 'getraenke', '🍷', 'wein'],
  rhubarb: ['Rhabarber', 'obst', '🌿', 'gemüse'],
  ricotta: ['Ricotta', 'kuehlregal', '🧀', 'käse'],
  salami: ['Salami', 'fleisch', '🥓', 'wurst'],
  salt: ['Salz', 'vorrat', '🧂', 'meersalz'],
  sauerkraut: ['Sauerkraut', 'vorrat', '🥬', 'kohl'],
  sesame_oil: ['Sesamöl', 'vorrat', '🫒', 'öl'],
  shallot: ['Schalotte', 'gemuese', '🧅', 'zwiebel'],
  shiitake_mushroom: ['Shiitake', 'gemuese', '🍄‍🟫', 'pilz'],
  sour_cream: ['Sauerrahm', 'kuehlregal', '🥣', 'saure sahne schmand'],
  soy_milk: ['Sojamilch', 'getraenke', '🥛', 'sojadrink pflanzenmilch'],
  soy_sauce: ['Sojasauce', 'vorrat', '🥢', 'sojasoße'],
  spaghetti: ['Spaghetti', 'vorrat', '🍝', 'nudeln pasta'],
  sunflower_oil: ['Sonnenblumenöl', 'vorrat', '🌻', 'öl bratöl'],
  sunflower_seed: ['Sonnenblumenkerne', 'vorrat', '🌻', 'kerne'],
  sweet_potato: ['Süßkartoffel', 'gemuese', '🍠', 'süßkartoffeln'],
  tahini: ['Tahini', 'vorrat', '🫙', 'sesammus'],
  tangerine: ['Mandarine', 'obst', '🍊', 'clementine'],
  turmeric: ['Kurkuma', 'vorrat', '🧂', 'gewürz'],
  vanilla: ['Vanille', 'vorrat', '🍦', 'vanillezucker'],
  white_wine: ['Weißwein', 'getraenke', '🥂', 'wein'],
  whole_wheat_flour: ['Vollkornmehl', 'vorrat', '🌾', 'mehl'],
};

function sanitizeSvgToSymbol(raw, id) {
  const viewBoxMatch = raw.match(/viewBox="([^"]+)"/i);
  const viewBox = viewBoxMatch ? viewBoxMatch[1] : '0 0 48 48';
  let inner = raw
    .replace(/<\?xml[^>]*\?>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<svg[^>]*>/i, '')
    .replace(/<\/svg>\s*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  // IDs eindeutig machen
  inner = inner
    .replace(/\bid="([^"]+)"/g, `id="${id}-$1"`)
    .replace(/url\(#([^)]+)\)/g, `url(#${id}-$1)`)
    .replace(/(xlink:)?href="#([^"]+)"/g, (_m, x, ref) => `${x ?? ''}href="#${id}-${ref}"`);
  return `<symbol id="${id}" viewBox="${viewBox}">${inner}</symbol>`;
}

function titleFromSlug(slug) {
  return slug
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function mapFoodCategory(dir, slug) {
  if (dir === 'beverages') return ['getraenke', '🥤'];
  if (dir === 'utensils') return ['haushalt', '🍴'];
  if (dir === 'dishes') return ['vorrat', '🍽️'];
  // ingredients heuristic
  if (/milk|cream|yogurt|cheese|butter|feta|mozzarella|ricotta|mascarpone|kefir|ghee|whey|egg/.test(slug)) {
    return ['kuehlregal', '🧀'];
  }
  if (/beef|pork|chicken|turkey|duck|lamb|bacon|ham|sausage|salami|prosciutto|fish|salmon|tuna|shrimp|prawn|crab|lobster|cod|trout|clam|mussel|oyster|squid|octopus|anchovy|meat|veal/.test(slug)) {
    return ['fleisch', '🥩'];
  }
  if (/apple|banana|berry|cherry|grape|lemon|lime|orange|peach|pear|plum|mango|melon|kiwi|fig|date|apricot|nectarine|pineapple|coconut|avocado|pomegranate|grapefruit|guava|papaya|passion|lychee|kumquat|persimmon|tangerine|clementine|mandarin|quince|raisin|cranberry/.test(slug)) {
    return ['obst', '🍎'];
  }
  if (/bread|bagel|baguette|bun|roll|croissant|biscuit|flour|yeast|dough|pastry|tortilla|pita|naan|cracker/.test(slug)) {
    return ['backwaren', '🍞'];
  }
  if (/nut|almond|walnut|cashew|pistachio|pecan|hazelnut|macadamia|peanut|chocolate|cocoa|candy|chip|popcorn|pretzel/.test(slug)) {
    return ['snacks', '🥜'];
  }
  if (/mushroom|shiitake|porcini|chanterelle|truffle|morel/.test(slug)) {
    return ['gemuese', '🍄‍🟫'];
  }
  if (/pepper|tomato|potato|onion|garlic|carrot|cabbage|lettuce|spinach|kale|broccoli|cauliflower|zucchini|eggplant|cucumber|beet|radish|turnip|parsnip|leek|fennel|celery|asparagus|corn|pea|bean|lentil|herb|basil|dill|parsley|thyme|rosemary|sage|oregano|mint|cilantro|chive|ginger|artichoke|okra|squash|pumpkin|shallot|scallion|rhubarb|olive/.test(slug)) {
    return ['gemuese', '🥬'];
  }
  return ['vorrat', '🫙'];
}

// 1. Iconito (MIT, 120 color SVGs)
const iconitoDir = path.join(srcRoot, 'free-food-main');
const iconitoSymbols = [];
const extraEntries = [];

for (const file of fs.readdirSync(iconitoDir).filter((f) => f.endsWith('.svg')).sort()) {
  const slug = path.basename(file, '.svg');
  const id = `ff-${slug.replace(/_/g, '-')}`;
  const raw = fs.readFileSync(path.join(iconitoDir, file), 'utf8');
  iconitoSymbols.push(sanitizeSvgToSymbol(raw, id));
  const meta = ICONITO_DE[slug];
  const label = meta ? meta[0] : titleFromSlug(slug);
  const category = meta ? meta[1] : 'vorrat';
  const emoji = meta ? meta[2] : '🍽️';
  const keywords = `${meta ? meta[3] : ''} ${slug.replace(/_/g, ' ')} ${label}`.toLowerCase().trim();
  extraEntries.push({ id: `ff:${slug.replace(/_/g, '-')}`, label, category, emoji, keywords });
}

fs.mkdirSync(path.join(root, 'public/icons-db'), { recursive: true });
fs.writeFileSync(
  path.join(root, 'public/icons-db/sprite-iconito.svg'),
  `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" style="display:none">${iconitoSymbols.join('')}</svg>`,
);

// 2. Food Icon Pack (CC BY 4.0, 743 SVGs)
const foodRoot = path.join(srcRoot, 'food-icons-main/icons');
const foodSymbols = [];
const foodDirs = ['ingredients', 'beverages', 'dishes', 'utensils'];
for (const dir of foodDirs) {
  const svgDir = path.join(foodRoot, dir, 'svg');
  for (const file of fs.readdirSync(svgDir).filter((f) => f.endsWith('.svg')).sort()) {
    const slug = path.basename(file, '.svg');
    const normSlug = slug.replace(/_/g, '-');
    const id = `fi-${dir === 'ingredients' ? '' : dir.slice(0, 3) + '-'}${normSlug}`;
    const raw = fs.readFileSync(path.join(svgDir, file), 'utf8');
    foodSymbols.push(sanitizeSvgToSymbol(raw, id));
    const de = FOOD_DE[slug];
    const [autoCat, autoEmoji] = mapFoodCategory(dir, slug);
    const label = de ? de[0] : titleFromSlug(slug);
    const category = de ? de[1] : autoCat;
    const emoji = de ? de[2] : autoEmoji;
    const keywords = `${de ? de[3] : ''} ${slug.replace(/_/g, ' ')} ${label}`.toLowerCase().trim();
    extraEntries.push({ id: `fi:${id.slice(3)}`, label, category, emoji, keywords });
  }
}

fs.writeFileSync(
  path.join(root, 'public/icons-db/sprite-food.svg'),
  `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" style="display:none">${foodSymbols.join('')}</svg>`,
);

const tsOut = `// AUTOMATISCH ERZEUGT von scripts/build-external-icon-sprites.mjs — nicht von Hand ändern.
// Quellen:
// - Iconito Free Food (MIT): https://github.com/iconi-to/free-food
// - Food Icon Pack (CC BY 4.0): https://foodiconpack.com (https://github.com/michaelbollin/food-icons)
import type { GeneratedIconEntry } from './iconRegistry.generated';

export const EXTRA_GENERATED_ICONS: GeneratedIconEntry[] = ${JSON.stringify(extraEntries, null, 2)};
`;
fs.writeFileSync(path.join(root, 'src/data/iconRegistryExtra.generated.ts'), tsOut);

const sIconito = fs.statSync(path.join(root, 'public/icons-db/sprite-iconito.svg')).size;
const sFood = fs.statSync(path.join(root, 'public/icons-db/sprite-food.svg')).size;
console.log(`Iconito: ${iconitoSymbols.length} SVGs (${(sIconito / 1024).toFixed(0)} KiB)`);
console.log(`Food Icon Pack: ${foodSymbols.length} SVGs (${(sFood / 1024).toFixed(0)} KiB)`);
