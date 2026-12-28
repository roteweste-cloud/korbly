import { DEFAULT_CATEGORY_TEMPLATES } from './defaultCategories';
import { normalizeItemName, resolveItemVisual } from './itemIcons';
import type { RecentItem } from '../types/shopping';

export interface CatalogEntry {
  name: string;
  categoryId: string;
  defaultUnit: string;
  aliases?: string[];
}

export const PRODUCT_CATALOG: CatalogEntry[] = [
  // Obst & Gemüse (produce)
  { name: 'Äpfel', categoryId: 'produce', defaultUnit: '×', aliases: ['apfel', 'elstar', 'braeburn'] },
  { name: 'Bananen', categoryId: 'produce', defaultUnit: '×', aliases: ['banane'] },
  { name: 'Birnen', categoryId: 'produce', defaultUnit: '×', aliases: ['birne'] },
  { name: 'Orangen', categoryId: 'produce', defaultUnit: '×', aliases: ['apfelsinen'] },
  { name: 'Mandarinen', categoryId: 'produce', defaultUnit: 'Netz', aliases: ['clementinen'] },
  { name: 'Zitronen', categoryId: 'produce', defaultUnit: '×', aliases: ['zitrone'] },
  { name: 'Limetten', categoryId: 'produce', defaultUnit: '×' },
  { name: 'Weintrauben', categoryId: 'produce', defaultUnit: 'g', aliases: ['trauben'] },
  { name: 'Erdbeeren', categoryId: 'produce', defaultUnit: 'g' },
  { name: 'Heidelbeeren', categoryId: 'produce', defaultUnit: 'g', aliases: ['blaubeeren'] },
  { name: 'Himbeeren', categoryId: 'produce', defaultUnit: 'g' },
  { name: 'Kiwi', categoryId: 'produce', defaultUnit: '×' },
  { name: 'Mango', categoryId: 'produce', defaultUnit: '×' },
  { name: 'Ananas', categoryId: 'produce', defaultUnit: '×' },
  { name: 'Wassermelone', categoryId: 'produce', defaultUnit: '×' },
  { name: 'Avocado', categoryId: 'produce', defaultUnit: '×' },
  { name: 'Kartoffeln', categoryId: 'produce', defaultUnit: 'kg', aliases: ['drillinge', 'speisekartoffeln'] },
  { name: 'Süßkartoffeln', categoryId: 'produce', defaultUnit: 'g' },
  { name: 'Tomaten', categoryId: 'produce', defaultUnit: 'g', aliases: ['rispentomaten'] },
  { name: 'Kirschtomaten', categoryId: 'produce', defaultUnit: 'g', aliases: ['cherrytomaten'] },
  { name: 'Gurke', categoryId: 'produce', defaultUnit: '×', aliases: ['salatgurke'] },
  { name: 'Paprika', categoryId: 'produce', defaultUnit: '×' },
  { name: 'Karotten', categoryId: 'produce', defaultUnit: 'kg', aliases: ['möhren', 'mohrrüben'] },
  { name: 'Zwiebeln', categoryId: 'produce', defaultUnit: 'kg', aliases: ['zwiebel'] },
  { name: 'Rote Zwiebeln', categoryId: 'produce', defaultUnit: '×' },
  { name: 'Frühlingszwiebeln', categoryId: 'produce', defaultUnit: 'Bund', aliases: ['lauchzwiebeln'] },
  { name: 'Knoblauch', categoryId: 'produce', defaultUnit: '×' },
  { name: 'Brokkoli', categoryId: 'produce', defaultUnit: '×' },
  { name: 'Blumenkohl', categoryId: 'produce', defaultUnit: '×' },
  { name: 'Zucchini', categoryId: 'produce', defaultUnit: '×' },
  { name: 'Aubergine', categoryId: 'produce', defaultUnit: '×' },
  { name: 'Champignons', categoryId: 'produce', defaultUnit: 'g', aliases: ['pilze'] },
  { name: 'Eisbergsalat', categoryId: 'produce', defaultUnit: '×', aliases: ['salat'] },
  { name: 'Feldsalat', categoryId: 'produce', defaultUnit: 'g' },
  { name: 'Rucola', categoryId: 'produce', defaultUnit: 'g' },
  { name: 'Babyspinat', categoryId: 'produce', defaultUnit: 'g', aliases: ['spinat'] },
  { name: 'Lauch', categoryId: 'produce', defaultUnit: '×', aliases: ['porree'] },
  { name: 'Kohlrabi', categoryId: 'produce', defaultUnit: '×' },
  { name: 'Radieschen', categoryId: 'produce', defaultUnit: 'Bund' },
  { name: 'Rote Bete', categoryId: 'produce', defaultUnit: 'g' },
  { name: 'Hokkaido-Kürbis', categoryId: 'produce', defaultUnit: '×', aliases: ['kürbis'] },
  { name: 'Ingwer', categoryId: 'produce', defaultUnit: 'g' },
  { name: 'Basilikum', categoryId: 'produce', defaultUnit: '×' },
  { name: 'Petersilie', categoryId: 'produce', defaultUnit: 'Bund' },
  { name: 'Schnittlauch', categoryId: 'produce', defaultUnit: 'Bund' },
  { name: 'Dill', categoryId: 'produce', defaultUnit: 'Bund' },
  { name: 'Rosmarin', categoryId: 'produce', defaultUnit: 'Bund' },
  { name: 'Thymian', categoryId: 'produce', defaultUnit: 'Bund' },
  { name: 'Oregano', categoryId: 'produce', defaultUnit: 'Bund' },
  { name: 'Minze', categoryId: 'produce', defaultUnit: 'Bund' },
  { name: 'Koriander', categoryId: 'produce', defaultUnit: 'Bund' },
  { name: 'Spargel', categoryId: 'produce', defaultUnit: 'Bund' },
  { name: 'Fenchel', categoryId: 'produce', defaultUnit: '×' },
  { name: 'Rosenkohl', categoryId: 'produce', defaultUnit: 'g' },
  { name: 'Rotkohl', categoryId: 'produce', defaultUnit: '×', aliases: ['blaukraut'] },
  { name: 'Weißkohl', categoryId: 'produce', defaultUnit: '×' },
  { name: 'Chinakohl', categoryId: 'produce', defaultUnit: '×' },
  { name: 'Sellerie', categoryId: 'produce', defaultUnit: '×', aliases: ['staudensellerie'] },
  { name: 'Schalotten', categoryId: 'produce', defaultUnit: 'Netz' },
  { name: 'Brombeeren', categoryId: 'produce', defaultUnit: 'g' },
  { name: 'Pflaumen', categoryId: 'produce', defaultUnit: 'g', aliases: ['zwetschgen'] },
  { name: 'Nektarinen', categoryId: 'produce', defaultUnit: 'g' },
  { name: 'Aprikosen', categoryId: 'produce', defaultUnit: 'g' },
  { name: 'Granatapfel', categoryId: 'produce', defaultUnit: '×' },
  { name: 'Feigen', categoryId: 'produce', defaultUnit: '×' },
  { name: 'Datteln', categoryId: 'produce', defaultUnit: 'Pkg' },
  { name: 'Rhabarber', categoryId: 'produce', defaultUnit: 'Bund' },
  { name: 'Grapefruit', categoryId: 'produce', defaultUnit: '×' },
  { name: 'Braune Champignons', categoryId: 'produce', defaultUnit: 'g', aliases: ['pilze'] },
  { name: 'Pfifferlinge', categoryId: 'produce', defaultUnit: 'g' },
  { name: 'Kräuterseitlinge', categoryId: 'produce', defaultUnit: 'g' },
  { name: 'Austernpilze', categoryId: 'produce', defaultUnit: 'g' },
  { name: 'Shiitake', categoryId: 'produce', defaultUnit: 'g' },
  { name: 'Steinpilze', categoryId: 'produce', defaultUnit: 'g' },
  { name: 'Enoki-Pilze', categoryId: 'produce', defaultUnit: 'Pkg' },
  { name: 'Drachenfrucht', categoryId: 'produce', defaultUnit: '×', aliases: ['pitahaya', 'pitaya'] },
  { name: 'Pak Choi', categoryId: 'produce', defaultUnit: '×', aliases: ['bok choy'] },
  { name: 'Kochbanane', categoryId: 'produce', defaultUnit: '×', aliases: ['plantain'] },
  { name: 'Sternfrucht', categoryId: 'produce', defaultUnit: '×', aliases: ['karambole'] },
  { name: 'Kaktusfeige', categoryId: 'produce', defaultUnit: '×' },
  { name: 'Guave', categoryId: 'produce', defaultUnit: '×' },
  { name: 'Rambutan', categoryId: 'produce', defaultUnit: 'g' },
  { name: 'Kumquat', categoryId: 'produce', defaultUnit: 'g' },
  { name: 'Papaya', categoryId: 'produce', defaultUnit: '×' },
  { name: 'Maracuja', categoryId: 'produce', defaultUnit: '×', aliases: ['passionsfrucht'] },
  { name: 'Kaki', categoryId: 'produce', defaultUnit: '×', aliases: ['sharon'] },
  { name: 'Physalis', categoryId: 'produce', defaultUnit: 'Pkg' },
  { name: 'Litschi', categoryId: 'produce', defaultUnit: 'g' },
  { name: 'Pomelo', categoryId: 'produce', defaultUnit: '×' },
  { name: 'Blutorange', categoryId: 'produce', defaultUnit: '×' },
  { name: 'Gold-Kiwi', categoryId: 'produce', defaultUnit: '×' },
  { name: 'Yuzu', categoryId: 'produce', defaultUnit: '×' },
  { name: 'Durian', categoryId: 'produce', defaultUnit: '×' },
  { name: 'Jackfrucht', categoryId: 'produce', defaultUnit: 'Pkg' },
  { name: 'Okra', categoryId: 'produce', defaultUnit: 'g' },
  { name: 'Maniok', categoryId: 'produce', defaultUnit: '×', aliases: ['yuca'] },
  { name: 'Chayote', categoryId: 'produce', defaultUnit: '×' },
  { name: 'Lotuswurzel', categoryId: 'produce', defaultUnit: '×' },
  { name: 'Edamame', categoryId: 'produce', defaultUnit: 'Pkg' },
  { name: 'Mungbohnensprossen', categoryId: 'produce', defaultUnit: 'Pkg', aliases: ['sprossen', 'sojasprossen'] },
  { name: 'Kurkumawurzel', categoryId: 'produce', defaultUnit: 'g' },
  { name: 'Zitronengras', categoryId: 'produce', defaultUnit: 'Bund' },
  { name: 'Chicorée', categoryId: 'produce', defaultUnit: '×' },
  { name: 'Radicchio', categoryId: 'produce', defaultUnit: '×' },
  { name: 'Artischocke', categoryId: 'produce', defaultUnit: '×' },
  { name: 'Pastinake', categoryId: 'produce', defaultUnit: 'g' },

  // Backwaren (bakery)
  { name: 'Vollkornbrot', categoryId: 'bakery', defaultUnit: '×', aliases: ['brot'] },
  { name: 'Mischbrot', categoryId: 'bakery', defaultUnit: '×' },
  { name: 'Toastbrot', categoryId: 'bakery', defaultUnit: 'Pkg', aliases: ['toast'] },
  { name: 'Baguette', categoryId: 'bakery', defaultUnit: '×' },
  { name: 'Ciabatta', categoryId: 'bakery', defaultUnit: '×' },
  { name: 'Brötchen', categoryId: 'bakery', defaultUnit: '×', aliases: ['semmeln'] },
  { name: 'Croissants', categoryId: 'bakery', defaultUnit: '×' },
  { name: 'Laugenbrezeln', categoryId: 'bakery', defaultUnit: '×', aliases: ['brezel'] },
  { name: 'Wraps', categoryId: 'bakery', defaultUnit: 'Pkg', aliases: ['tortilla'] },
  { name: 'Knäckebrot', categoryId: 'bakery', defaultUnit: 'Pkg' },
  { name: 'Fladenbrot', categoryId: 'bakery', defaultUnit: '×', aliases: ['pita'] },
  { name: 'Naan-Brot', categoryId: 'bakery', defaultUnit: 'Pkg', aliases: ['naan'] },
  { name: 'Burger-Buns', categoryId: 'bakery', defaultUnit: 'Pkg' },
  { name: 'Laugenstange', categoryId: 'bakery', defaultUnit: '×' },
  { name: 'Schokocroissant', categoryId: 'bakery', defaultUnit: '×' },
  { name: 'Zimtschnecke', categoryId: 'bakery', defaultUnit: '×' },
  { name: 'Donut', categoryId: 'bakery', defaultUnit: '×' },
  { name: 'Muffin', categoryId: 'bakery', defaultUnit: '×' },
  { name: 'Berliner', categoryId: 'bakery', defaultUnit: '×', aliases: ['krapfen'] },

  // Milch & Kühlregal (dairy)
  { name: 'Vollmilch', categoryId: 'dairy', defaultUnit: 'L', aliases: ['milch'] },
  { name: 'Hafermilch', categoryId: 'dairy', defaultUnit: 'L', aliases: ['haferdrink'] },
  { name: 'Sojamilch', categoryId: 'dairy', defaultUnit: 'L', aliases: ['sojadrink'] },
  { name: 'Mandelmilch', categoryId: 'dairy', defaultUnit: 'L' },
  { name: 'Butter', categoryId: 'dairy', defaultUnit: 'Pkg' },
  { name: 'Margarine', categoryId: 'dairy', defaultUnit: 'Becher' },
  { name: 'Eier', categoryId: 'dairy', defaultUnit: '×', aliases: ['ei'] },
  { name: 'Gouda', categoryId: 'dairy', defaultUnit: 'g', aliases: ['käse'] },
  { name: 'Emmentaler', categoryId: 'dairy', defaultUnit: 'g' },
  { name: 'Mozzarella', categoryId: 'dairy', defaultUnit: 'Pkg' },
  { name: 'Feta', categoryId: 'dairy', defaultUnit: 'Pkg', aliases: ['hirtenkäse', 'schafskäse'] },
  { name: 'Parmesan', categoryId: 'dairy', defaultUnit: 'g' },
  { name: 'Frischkäse', categoryId: 'dairy', defaultUnit: 'Becher' },
  { name: 'Körniger Frischkäse', categoryId: 'dairy', defaultUnit: 'Becher' },
  { name: 'Camembert', categoryId: 'dairy', defaultUnit: 'Pkg' },
  { name: 'Naturjoghurt', categoryId: 'dairy', defaultUnit: 'Becher', aliases: ['joghurt'] },
  { name: 'Skyr', categoryId: 'dairy', defaultUnit: 'Becher' },
  { name: 'Speisequark', categoryId: 'dairy', defaultUnit: 'Becher', aliases: ['quark'] },
  { name: 'Schlagsahne', categoryId: 'dairy', defaultUnit: 'Becher', aliases: ['sahne'] },
  { name: 'Kochsahne', categoryId: 'dairy', defaultUnit: 'Becher' },
  { name: 'Sauerrahm', categoryId: 'dairy', defaultUnit: 'Becher', aliases: ['saure sahne'] },
  { name: 'Schmand', categoryId: 'dairy', defaultUnit: 'Becher' },
  { name: 'Crème fraîche', categoryId: 'dairy', defaultUnit: 'Becher', aliases: ['creme fraiche', 'creme legere'] },
  { name: 'Kräuterquark', categoryId: 'dairy', defaultUnit: 'Becher' },
  { name: 'Tzatziki', categoryId: 'dairy', defaultUnit: 'Becher' },
  { name: 'Mascarpone', categoryId: 'dairy', defaultUnit: 'Becher' },
  { name: 'Ricotta', categoryId: 'dairy', defaultUnit: 'Becher' },
  { name: 'Halloumi', categoryId: 'dairy', defaultUnit: 'Pkg', aliases: ['grillkäse'] },
  { name: 'Burrata', categoryId: 'dairy', defaultUnit: 'Pkg' },
  { name: 'Reibekäse', categoryId: 'dairy', defaultUnit: 'Pkg', aliases: ['gratinkäse', 'streukäse'] },
  { name: 'Kräuterbutter', categoryId: 'dairy', defaultUnit: 'Pkg' },
  { name: 'Buttermilch', categoryId: 'dairy', defaultUnit: 'Becher' },
  { name: 'Kefir', categoryId: 'dairy', defaultUnit: 'Becher' },
  { name: 'Tofu', categoryId: 'dairy', defaultUnit: 'Pkg' },
  { name: 'Hummus', categoryId: 'dairy', defaultUnit: 'Becher' },
  { name: 'Pizzateig', categoryId: 'dairy', defaultUnit: 'Pkg' },
  { name: 'Blätterteig', categoryId: 'dairy', defaultUnit: 'Pkg' },
  { name: 'Frischhefe', categoryId: 'dairy', defaultUnit: '×', aliases: ['hefe'] },
  { name: 'Kokosdrink', categoryId: 'dairy', defaultUnit: 'L' },
  { name: 'Kondensmilch', categoryId: 'dairy', defaultUnit: 'Dose', aliases: ['kaffeesahne'] },
  { name: 'Fruchtjoghurt', categoryId: 'dairy', defaultUnit: 'Becher' },
  { name: 'Griechischer Joghurt', categoryId: 'dairy', defaultUnit: 'Becher' },
  { name: 'Schokopudding', categoryId: 'dairy', defaultUnit: 'Becher', aliases: ['pudding'] },
  { name: 'Milchreis', categoryId: 'dairy', defaultUnit: 'Becher' },
  { name: 'Tiramisu', categoryId: 'dairy', defaultUnit: 'Pkg' },
  { name: 'Gorgonzola', categoryId: 'dairy', defaultUnit: 'g' },
  { name: 'Ziegenkäse', categoryId: 'dairy', defaultUnit: 'Pkg' },
  { name: 'Obazda', categoryId: 'dairy', defaultUnit: 'Becher' },
  { name: 'Guacamole', categoryId: 'dairy', defaultUnit: 'Becher' },
  { name: 'Räuchertofu', categoryId: 'dairy', defaultUnit: 'Pkg', aliases: ['tempeh'] },
  { name: 'Falafel', categoryId: 'dairy', defaultUnit: 'Pkg' },

  // Wurst & Fleisch (meat)
  { name: 'Hackfleisch gemischt', categoryId: 'meat', defaultUnit: 'g', aliases: ['hackfleisch'] },
  { name: 'Rinderhackfleisch', categoryId: 'meat', defaultUnit: 'g', aliases: ['rinderhack'] },
  { name: 'Hähnchenbrust', categoryId: 'meat', defaultUnit: 'g', aliases: ['hähnchen'] },
  { name: 'Putenbrust', categoryId: 'meat', defaultUnit: 'g', aliases: ['pute'] },
  { name: 'Schnitzel', categoryId: 'meat', defaultUnit: 'g' },
  { name: 'Rindersteak', categoryId: 'meat', defaultUnit: '×', aliases: ['steak'] },
  { name: 'Kochschinken', categoryId: 'meat', defaultUnit: 'Pkg', aliases: ['schinken'] },
  { name: 'Salami', categoryId: 'meat', defaultUnit: 'Pkg' },
  { name: 'Bratwurst', categoryId: 'meat', defaultUnit: 'Pkg' },
  { name: 'Wiener Würstchen', categoryId: 'meat', defaultUnit: 'Pkg', aliases: ['wiener'] },
  { name: 'Speckwürfel', categoryId: 'meat', defaultUnit: 'Pkg', aliases: ['bacon', 'speck'] },
  { name: 'Leberwurst', categoryId: 'meat', defaultUnit: 'Pkg' },

  // Fisch & Meer (fish)
  { name: 'Lachsfilet', categoryId: 'fish', defaultUnit: 'g', aliases: ['lachs'] },
  { name: 'Räucherlachs', categoryId: 'fish', defaultUnit: 'Pkg' },
  { name: 'Thunfisch', categoryId: 'fish', defaultUnit: 'Dose' },
  { name: 'Garnelen', categoryId: 'fish', defaultUnit: 'g', aliases: ['shrimps'] },

  // Vorrat & Nudeln (pantry)
  { name: 'Spaghetti', categoryId: 'pantry', defaultUnit: 'Pkg', aliases: ['nudeln', 'pasta'] },
  { name: 'Penne', categoryId: 'pantry', defaultUnit: 'Pkg' },
  { name: 'Fusilli', categoryId: 'pantry', defaultUnit: 'Pkg' },
  { name: 'Basmatireis', categoryId: 'pantry', defaultUnit: 'Pkg', aliases: ['reis'] },
  { name: 'Gnocchi', categoryId: 'pantry', defaultUnit: 'Pkg' },
  { name: 'Couscous', categoryId: 'pantry', defaultUnit: 'Pkg' },
  { name: 'Quinoa', categoryId: 'pantry', defaultUnit: 'Pkg' },
  { name: 'Sauerkraut', categoryId: 'pantry', defaultUnit: 'Dose' },
  { name: 'Tahini', categoryId: 'pantry', defaultUnit: 'Glas' },
  { name: 'Kapern', categoryId: 'pantry', defaultUnit: 'Glas' },
  { name: 'Haferflocken', categoryId: 'pantry', defaultUnit: 'Pkg' },
  { name: 'Müsli', categoryId: 'pantry', defaultUnit: 'Pkg' },
  { name: 'Passierte Tomaten', categoryId: 'pantry', defaultUnit: 'Pkg' },
  { name: 'Dosentomaten', categoryId: 'pantry', defaultUnit: 'Dose' },
  { name: 'Tomatenmark', categoryId: 'pantry', defaultUnit: '×' },
  { name: 'Pesto Verde', categoryId: 'pantry', defaultUnit: 'Glas', aliases: ['pesto'] },
  { name: 'Olivenöl', categoryId: 'pantry', defaultUnit: 'Fl' },
  { name: 'Rapsöl', categoryId: 'pantry', defaultUnit: 'Fl' },
  { name: 'Balsamico-Essig', categoryId: 'pantry', defaultUnit: 'Fl', aliases: ['essig'] },
  { name: 'Kokosmilch', categoryId: 'pantry', defaultUnit: 'Dose' },
  { name: 'Kichererbsen', categoryId: 'pantry', defaultUnit: 'Dose' },
  { name: 'Kidneybohnen', categoryId: 'pantry', defaultUnit: 'Dose' },
  { name: 'Linsen', categoryId: 'pantry', defaultUnit: 'Pkg' },
  { name: 'Honig', categoryId: 'pantry', defaultUnit: 'Glas' },
  { name: 'Erdbeermarmelade', categoryId: 'pantry', defaultUnit: 'Glas', aliases: ['marmelade', 'konfitüre'] },
  { name: 'Himbeergelee', categoryId: 'pantry', defaultUnit: 'Glas', aliases: ['gelee', 'johannisbeergelee'] },
  { name: 'Apfelmus', categoryId: 'pantry', defaultUnit: 'Glas' },
  { name: 'Nuss-Nougat-Creme', categoryId: 'pantry', defaultUnit: 'Glas', aliases: ['nutella'] },
  { name: 'Erdnussbutter', categoryId: 'pantry', defaultUnit: 'Glas' },
  { name: 'Ketchup', categoryId: 'pantry', defaultUnit: 'Fl' },
  { name: 'Mayonnaise', categoryId: 'pantry', defaultUnit: 'Glas', aliases: ['mayo'] },
  { name: 'Senf', categoryId: 'pantry', defaultUnit: 'Glas' },
  { name: 'Sojasauce', categoryId: 'pantry', defaultUnit: 'Fl' },
  { name: 'Ramen', categoryId: 'pantry', defaultUnit: 'Pkg', aliases: ['glasnudeln', 'reisnudeln'] },
  { name: 'Taco-Shells', categoryId: 'pantry', defaultUnit: 'Pkg', aliases: ['tacos', 'salsa'] },
  { name: 'Thai-Currypaste', categoryId: 'pantry', defaultUnit: 'Glas', aliases: ['currypaste'] },
  { name: 'Miso-Paste', categoryId: 'pantry', defaultUnit: 'Pkg', aliases: ['miso'] },
  { name: 'Nori-Blätter', categoryId: 'pantry', defaultUnit: 'Pkg', aliases: ['nori'] },
  { name: 'Wasabi', categoryId: 'pantry', defaultUnit: '×' },
  { name: 'Sriracha', categoryId: 'pantry', defaultUnit: 'Fl', aliases: ['chilisauce'] },
  { name: 'Ajvar', categoryId: 'pantry', defaultUnit: 'Glas' },
  { name: 'Pesto Rosso', categoryId: 'pantry', defaultUnit: 'Glas' },
  { name: 'Tortellini', categoryId: 'pantry', defaultUnit: 'Pkg', aliases: ['ravioli'] },
  { name: 'Spätzle', categoryId: 'pantry', defaultUnit: 'Pkg' },
  { name: 'Klöße', categoryId: 'pantry', defaultUnit: 'Pkg', aliases: ['kartoffelklöße', 'klöse', 'kloßteig', 'knödel'] },
  { name: 'Semmelknödel', categoryId: 'pantry', defaultUnit: 'Pkg', aliases: ['serviettenknödel', 'brezenknödel'] },
  { name: 'Maultaschen', categoryId: 'dairy', defaultUnit: 'Pkg' },
  { name: 'Schupfnudeln', categoryId: 'dairy', defaultUnit: 'Pkg' },
  { name: 'Bulgur', categoryId: 'pantry', defaultUnit: 'Pkg' },
  { name: 'Ahornsirup', categoryId: 'pantry', defaultUnit: 'Fl' },
  { name: 'Sesamöl', categoryId: 'pantry', defaultUnit: 'Fl' },

  // Backen & Gewürze (baking)
  { name: 'Weizenmehl', categoryId: 'baking', defaultUnit: 'kg', aliases: ['mehl'] },
  { name: 'Dinkelmehl', categoryId: 'baking', defaultUnit: 'kg' },
  { name: 'Speisestärke', categoryId: 'baking', defaultUnit: 'Pkg' },
  { name: 'Paniermehl', categoryId: 'baking', defaultUnit: 'Pkg', aliases: ['semmelbrösel'] },
  { name: 'Zucker', categoryId: 'baking', defaultUnit: 'kg' },
  { name: 'Puderzucker', categoryId: 'baking', defaultUnit: 'Pkg' },
  { name: 'Gelierzucker', categoryId: 'baking', defaultUnit: 'Pkg' },
  { name: 'Brauner Zucker', categoryId: 'baking', defaultUnit: 'Pkg', aliases: ['rohrzucker'] },
  { name: 'Salz', categoryId: 'baking', defaultUnit: 'Pkg' },
  { name: 'Pfeffer', categoryId: 'baking', defaultUnit: '×' },
  { name: 'Gemüsebrühe', categoryId: 'baking', defaultUnit: 'Glas', aliases: ['brühe'] },
  { name: 'Backpulver', categoryId: 'baking', defaultUnit: 'Pkg' },
  { name: 'Vanillezucker', categoryId: 'baking', defaultUnit: 'Pkg' },
  { name: 'Trockenhefe', categoryId: 'baking', defaultUnit: 'Pkg' },
  { name: 'Sahnesteif', categoryId: 'baking', defaultUnit: 'Pkg' },
  { name: 'Tortenguss', categoryId: 'baking', defaultUnit: 'Pkg' },
  { name: 'Backkakao', categoryId: 'baking', defaultUnit: 'Pkg', aliases: ['kakaopulver'] },
  { name: 'Kuvertüre', categoryId: 'baking', defaultUnit: 'Pkg' },
  { name: 'Schokodrops', categoryId: 'baking', defaultUnit: 'Pkg' },
  { name: 'Gemahlene Mandeln', categoryId: 'baking', defaultUnit: 'Pkg', aliases: ['mandelstifte', 'gehobelte mandeln', 'mandelblättchen'] },
  { name: 'Gemahlene Haselnüsse', categoryId: 'baking', defaultUnit: 'Pkg' },
  { name: 'Kokosraspel', categoryId: 'baking', defaultUnit: 'Pkg' },
  { name: 'Pinienkerne', categoryId: 'baking', defaultUnit: 'Pkg' },
  { name: 'Kürbiskerne', categoryId: 'baking', defaultUnit: 'Pkg' },
  { name: 'Sonnenblumenkerne', categoryId: 'baking', defaultUnit: 'Pkg' },
  { name: 'Zimt', categoryId: 'baking', defaultUnit: '×' },
  { name: 'Paprikapulver', categoryId: 'baking', defaultUnit: '×' },
  { name: 'Currypulver', categoryId: 'baking', defaultUnit: '×' },

  // Tiefkühl (frozen)
  { name: 'Tiefkühlpizza', categoryId: 'frozen', defaultUnit: '×', aliases: ['pizza'] },
  { name: 'Pommes frites', categoryId: 'frozen', defaultUnit: 'Pkg', aliases: ['pommes'] },
  { name: 'TK-Erbsen', categoryId: 'frozen', defaultUnit: 'Pkg' },
  { name: 'TK-Beeren', categoryId: 'frozen', defaultUnit: 'Pkg' },
  { name: 'Fischstäbchen', categoryId: 'frozen', defaultUnit: 'Pkg' },
  { name: 'Eiscreme', categoryId: 'frozen', defaultUnit: 'Pkg', aliases: ['eis'] },

  // Snacks & Süßes (snacks)
  { name: 'Schokolade', categoryId: 'snacks', defaultUnit: '×' },
  { name: 'Kekse', categoryId: 'snacks', defaultUnit: 'Pkg', aliases: ['cookies'] },
  { name: 'Kartoffelchips', categoryId: 'snacks', defaultUnit: 'Btl', aliases: ['chips'] },
  { name: 'Gummibärchen', categoryId: 'snacks', defaultUnit: 'Btl' },
  { name: 'Walnüsse', categoryId: 'snacks', defaultUnit: 'Pkg' },
  { name: 'Mandeln', categoryId: 'snacks', defaultUnit: 'Pkg' },
  { name: 'Cashewkerne', categoryId: 'snacks', defaultUnit: 'Pkg', aliases: ['cashews'] },
  { name: 'Studentenfutter', categoryId: 'snacks', defaultUnit: 'Pkg' },
  { name: 'Popcorn', categoryId: 'snacks', defaultUnit: 'Pkg' },

  // Getränke (drinks)
  { name: 'Mineralwasser', categoryId: 'drinks', defaultUnit: 'Fl', aliases: ['wasser', 'sprudel'] },
  { name: 'Apfelsaft', categoryId: 'drinks', defaultUnit: 'L', aliases: ['saft'] },
  { name: 'Orangensaft', categoryId: 'drinks', defaultUnit: 'L' },
  { name: 'Apfelschorle', categoryId: 'drinks', defaultUnit: 'Fl' },
  { name: 'Cola', categoryId: 'drinks', defaultUnit: 'Fl' },
  { name: 'Kaffeebohnen', categoryId: 'drinks', defaultUnit: 'Pkg', aliases: ['kaffee'] },
  { name: 'Grüner Tee', categoryId: 'drinks', defaultUnit: 'Pkg', aliases: ['tee'] },
  { name: 'Kräutertee', categoryId: 'drinks', defaultUnit: 'Pkg' },
  { name: 'Bier', categoryId: 'drinks', defaultUnit: 'Fl' },
  { name: 'Rotwein', categoryId: 'drinks', defaultUnit: 'Fl', aliases: ['wein'] },

  // Haushalt & Drogerie (household)
  { name: 'Toilettenpapier', categoryId: 'household', defaultUnit: 'Pkg', aliases: ['klopapier'] },
  { name: 'Küchenrolle', categoryId: 'household', defaultUnit: 'Pkg', aliases: ['zewa'] },
  { name: 'Taschentücher', categoryId: 'household', defaultUnit: 'Pkg' },
  { name: 'Spülmittel', categoryId: 'household', defaultUnit: 'Fl', aliases: ['spüli'] },
  { name: 'Spülmaschinentabs', categoryId: 'household', defaultUnit: 'Pkg' },
  { name: 'Geschirrspülsalz', categoryId: 'household', defaultUnit: 'Pkg' },
  { name: 'Klarspüler', categoryId: 'household', defaultUnit: 'Fl' },
  { name: 'Waschmittel', categoryId: 'household', defaultUnit: 'Pkg' },
  { name: 'Weichspüler', categoryId: 'household', defaultUnit: 'Fl' },
  { name: 'Alufolie', categoryId: 'household', defaultUnit: 'Rolle' },
  { name: 'Frischhaltefolie', categoryId: 'household', defaultUnit: 'Rolle' },
  { name: 'Gefrierbeutel', categoryId: 'household', defaultUnit: 'Pkg' },
  { name: 'Müllbeutel', categoryId: 'household', defaultUnit: 'Rolle' },
  { name: 'Backpapier', categoryId: 'household', defaultUnit: 'Rolle' },
  { name: 'Handseife', categoryId: 'household', defaultUnit: 'Fl', aliases: ['seife'] },
  { name: 'Duschgel', categoryId: 'household', defaultUnit: 'Fl' },
  { name: 'Shampoo', categoryId: 'household', defaultUnit: 'Fl' },
  { name: 'Zahnpasta', categoryId: 'household', defaultUnit: '×' },
  { name: 'Zahnbürste', categoryId: 'household', defaultUnit: '×' },
  { name: 'Deo', categoryId: 'household', defaultUnit: '×' },
  { name: 'Katzenstreu', categoryId: 'household', defaultUnit: 'Pkg' },
  { name: 'Katzenfutter', categoryId: 'household', defaultUnit: 'Dose' },
  { name: 'Hundefutter', categoryId: 'household', defaultUnit: 'Dose' },
  { name: 'Windeln', categoryId: 'household', defaultUnit: 'Pkg' },
  { name: 'Feuchttücher', categoryId: 'household', defaultUnit: 'Pkg' },
  { name: 'Babybrei', categoryId: 'household', defaultUnit: 'Glas' },
  { name: 'Sonnencreme', categoryId: 'household', defaultUnit: 'Fl' },
  { name: 'Blumenstrauß', categoryId: 'household', defaultUnit: 'Bund', aliases: ['blumen'] },
  { name: 'Kerzen', categoryId: 'household', defaultUnit: 'Pkg', aliases: ['teelichter'] },
  { name: 'Batterien', categoryId: 'household', defaultUnit: 'Pkg' },
  { name: 'Glühbirne', categoryId: 'household', defaultUnit: '×', aliases: ['led'] },
  { name: 'Grillkohle', categoryId: 'household', defaultUnit: 'Pkg' },
];

const CATEGORY_FALLBACK_ICON = new Map<string, string>(
  DEFAULT_CATEGORY_TEMPLATES.map((c) => [c.id, c.icon]),
);

const KEYWORD_CATEGORY_RULES: Array<{ categoryId: string; keywords: string[] }> = [
  {
    categoryId: 'produce',
    keywords: [
      'apfel', 'äpfel', 'birne', 'banane', 'kochbanane', 'orange', 'blutorange', 'mandarine', 'zitrone', 'limette', 'traube',
      'beere', 'kirsche', 'pfirsich', 'pflaume', 'mango', 'ananas', 'kiwi', 'melone', 'avocado', 'drachenfrucht', 'pitahaya',
      'sternfrucht', 'kaktusfeige', 'guave', 'rambutan', 'kumquat', 'papaya', 'maracuja', 'kaki', 'physalis', 'litschi',
      'yuzu', 'durian', 'jackfrucht', 'cherimoya', 'pomelo', 'pak choi', 'okra', 'maniok', 'chayote', 'lotuswurzel',
      'edamame', 'sprossen', 'kurkumawurzel', 'zitronengras', 'artischocke', 'chicorée', 'radicchio', 'pastinake',
      'kartoffel', 'tomate', 'gurke', 'paprika', 'zwiebel', 'knoblauch', 'karotte', 'möhre',
      'brokkoli', 'blumenkohl', 'salat', 'spinat', 'rucola', 'kohl', 'zucchini', 'aubergine',
      'kürbis', 'pilz', 'champignon', 'shiitake', 'austernpilz', 'enoki', 'steinpilz', 'pfifferling', 'spargel', 'lauch', 'porree', 'ingwer', 'basilikum',
      'petersilie', 'schnittlauch', 'koriander', 'kräuter', 'radieschen', 'fenchel', 'sellerie',
    ],
  },
  {
    categoryId: 'bakery',
    keywords: ['brot', 'brötchen', 'semmel', 'toast', 'baguette', 'ciabatta', 'croissant', 'brezel', 'wrap', 'tortilla', 'kuchen', 'muffin'],
  },
  {
    categoryId: 'dairy',
    keywords: [
      'milch', 'butter', 'margarine', 'käse', 'gouda', 'mozzarella', 'burrata', 'halloumi',
      'feta', 'parmesan', 'frischkäse', 'camembert', 'brie', 'emmentaler', 'cheddar',
      'mascarpone', 'ricotta', 'joghurt', 'skyr', 'quark', 'sahne', 'schmand', 'sauerrahm',
      'rahm', 'crème', 'creme fraiche', 'creme legere', 'buttermilch', 'kefir', 'ayran',
      'tzatziki', 'pudding', 'eier', 'ei', 'tofu', 'hummus', 'hefe', 'teig',
    ],
  },
  {
    categoryId: 'meat',
    keywords: ['fleisch', 'hack', 'hähnchen', 'hühnchen', 'pute', 'steak', 'schnitzel', 'wurst', 'würstchen', 'salami', 'schinken', 'speck', 'bacon', 'braten', 'gulasch', 'leberkäse', 'frikadelle', 'gyros'],
  },
  {
    categoryId: 'fish',
    keywords: ['fisch', 'lachs', 'thunfisch', 'forelle', 'garnele', 'shrimp', 'matjes', 'hering', 'kabeljau'],
  },
  {
    categoryId: 'frozen',
    keywords: ['tiefkühl', 'tk-', 'tk ', 'pizza', 'pommes', 'eiscreme', 'stieleis', 'fischstäbchen', 'kroketten'],
  },
  {
    categoryId: 'drinks',
    keywords: ['wasser', 'sprudel', 'saft', 'schorle', 'limo', 'cola', 'fanta', 'sprite', 'eistee', 'kaffee', 'espresso', 'tee', 'bier', 'wein', 'sekt', 'prosecco'],
  },
  {
    categoryId: 'baking',
    keywords: [
      'mehl', 'stärke', 'grieß', 'paniermehl', 'semmelbrösel', 'zucker', 'salz', 'pfeffer',
      'zimt', 'curry', 'kurkuma', 'muskat', 'backpulver', 'natron', 'sahnesteif', 'tortenguss',
      'kuvertüre', 'backkakao', 'kakaopulver', 'kokosraspel', 'marzipan', 'mandelstifte',
      'mandelblättchen', 'pinienkerne', 'vanille', 'brühe', 'gewürz', 'oregano', 'paprikapulver',
    ],
  },
  {
    categoryId: 'snacks',
    keywords: ['schokolade', 'schoko', 'keks', 'cookie', 'chips', 'flips', 'gummibär', 'bonbon', 'popcorn', 'nuss', 'nüsse', 'mandel', 'cashew', 'walnuss', 'studentenfutter', 'riegel', 'spekulatius', 'lebkuchen'],
  },
  {
    categoryId: 'pantry',
    keywords: [
      'nudel', 'spaghetti', 'penne', 'fusilli', 'pasta', 'reis', 'couscous', 'bulgur', 'quinoa',
      'kloß', 'klöße', 'klöse', 'knödel', 'semmelknödel', 'kartoffelklöße', 'spätzle', 'maultaschen', 'schupfnudeln',
      'haferflocken', 'müsli', 'granola', 'cornflakes', 'öl', 'essig', 'pesto', 'ajvar',
      'tomatenmark', 'passierte', 'ketchup', 'senf', 'mayo', 'remoulade', 'honig', 'marmelade',
      'konfitüre', 'gelee', 'fruchtaufstrich', 'apfelmus', 'pflaumenmus', 'nutella', 'bohne',
      'linse', 'kichererbse', 'kokosmilch', 'olive', 'kapern', 'sauerkraut',
    ],
  },
  {
    categoryId: 'household',
    keywords: [
      'klopapier', 'toilettenpapier', 'küchenrolle', 'zewa', 'taschentuch', 'seife', 'duschgel',
      'shampoo', 'zahnpasta', 'zahnbürste', 'deo', 'spülmittel', 'spülmaschinen', 'klarspüler',
      'waschmittel', 'weichspüler', 'fleckentferner', 'reiniger', 'müllbeutel', 'gefrierbeutel',
      'backpapier', 'alufolie', 'frischhaltefolie', 'windel', 'katzen', 'hunde', 'batterie', 'kerze',
    ],
  },
];

export function guessCategoryForItem(
  itemName: string,
  customCategories?: Record<string, string>,
): string {
  const norm = normalizeItemName(itemName);
  if (!norm) return 'other';

  const directLower = itemName.trim().toLowerCase();
  if (customCategories) {
    if (customCategories[directLower]) return customCategories[directLower];
    if (customCategories[norm]) return customCategories[norm];
  }

  for (const entry of PRODUCT_CATALOG) {
    if (entry.name.toLowerCase() === norm || entry.aliases?.some((a) => a === norm)) {
      return entry.categoryId;
    }
  }

  for (const rule of KEYWORD_CATEGORY_RULES) {
    if (rule.keywords.some((kw) => norm.includes(kw))) {
      return rule.categoryId;
    }
  }

  return 'other';
}

export function guessDefaultUnitForItem(itemName: string): string {
  const norm = normalizeItemName(itemName);
  const found = PRODUCT_CATALOG.find(
    (e) => e.name.toLowerCase() === norm || e.aliases?.some((a) => a === norm),
  );
  return found?.defaultUnit ?? '×';
}

export interface CatalogSuggestion {
  name: string;
  categoryId: string;
  defaultUnit: string;
  icon: string;
  iconId?: string;
  isRecent: boolean;
}

export function searchCatalog(
  query: string,
  recentItems: RecentItem[] = [],
  customOverrides?: Record<string, string>,
  limit = 7,
  customCategories?: Record<string, string>,
): CatalogSuggestion[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const seen = new Set<string>();
  const results: Array<CatalogSuggestion & { score: number }> = [];

  for (const r of recentItems) {
    const key = r.name.toLowerCase();
    if (key.includes(q)) {
      seen.add(key);
      const learnedCat =
        customCategories?.[key] ?? customCategories?.[normalizeItemName(r.name)] ?? r.categoryId;
      const visual = resolveItemVisual(r.name, CATEGORY_FALLBACK_ICON.get(learnedCat) ?? '📦', customOverrides);
      results.push({
        name: r.name,
        categoryId: learnedCat,
        defaultUnit: r.defaultUnit,
        icon: visual.icon,
        iconId: visual.iconId,
        isRecent: true,
        score: (key.startsWith(q) ? 100 : 50) + Math.min(r.useCount, 20),
      });
    }
  }

  for (const entry of PRODUCT_CATALOG) {
    const key = entry.name.toLowerCase();
    if (seen.has(key)) continue;
    const matchesName = key.includes(q);
    const matchesAlias = entry.aliases?.some((a) => a.includes(q)) ?? false;
    if (matchesName || matchesAlias) {
      seen.add(key);
      const learnedCat =
        customCategories?.[key] ??
        customCategories?.[normalizeItemName(entry.name)] ??
        entry.categoryId;
      const fallback = CATEGORY_FALLBACK_ICON.get(learnedCat) ?? '📦';
      const visual = resolveItemVisual(entry.name, fallback, customOverrides);
      results.push({
        name: entry.name,
        categoryId: learnedCat,
        defaultUnit: entry.defaultUnit,
        icon: visual.icon,
        iconId: visual.iconId,
        isRecent: false,
        score: key.startsWith(q) ? 80 : matchesName ? 40 : 30,
      });
    }
  }

  return results
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, 'de'))
    .slice(0, limit)
    .map(({ score: _score, ...item }) => item);
}
