import {
  getFoodBadgeColors,
  getIconEntry,
  getIconEntryForEmoji,
  getIconViewBox,
  getSpriteHref,
  matchSpecificIconId,
  type IconEntry,
} from '../data/iconRegistry';
import { normalizeItemName } from '../data/itemIcons';

type VisualKind =
  | { type: 'dairy-cup'; accent: string; lid: string; label?: string }
  | { type: 'jam-jar'; fill: string; lid: string }
  | { type: 'nut-pouch'; accent: string }
  | { type: 'flour-bag'; accent: string }
  | { type: 'sugar-pack'; accent: string }
  | { type: 'baking-sachet'; accent: string }
  | { type: 'oil-bottle'; liquid: string }
  | { type: 'vinegar-bottle'; liquid: string }
  | { type: 'mustard-tube'; body: string; cap: string }
  | { type: 'ketchup-bottle'; body: string }
  | { type: 'tomato-pack'; body: string }
  | { type: 'pesto-jar'; fill: string }
  | { type: 'spice-jar'; fill: string; cap: string }
  | { type: 'cereal-box'; accent: string }
  | { type: 'spread-tub'; accent: string }
  | { type: 'cream-carton'; accent: string }
  | { type: 'cleaner-bottle'; body: string; cap: string }
  | { type: 'tabs-pod' }
  | { type: 'foil-roll'; accent: string }
  | { type: 'cocoa-pack' };

const VISUAL_RULES: Array<{ test: RegExp; visual: VisualKind }> = [
  // Gelee, Marmelade, Konfitüre, Apfelmus
  {
    test: /(himbeer|erdbeer|kirsch|johannisbeer|preiselbeer|hagebutten).*(gelee|marmelade|konfitüre|konfiture|aufstrich)/,
    visual: { type: 'jam-jar', fill: '#e11d48', lid: '#be123c' },
  },
  {
    test: /(pflaumen|zwetschgen|brombeer|heidelbeer|blaubeer|holunder).*(gelee|marmelade|konfitüre|konfiture|mus)/,
    visual: { type: 'jam-jar', fill: '#7e22ce', lid: '#6b21a8' },
  },
  {
    test: /(aprikosen|pfirsich|orangen|quitten|mango|apfel).*(gelee|marmelade|konfitüre|konfiture|mus)/,
    visual: { type: 'jam-jar', fill: '#f59e0b', lid: '#d97706' },
  },
  {
    test: /\b(gelee|marmelade|konfitüre|konfiture|fruchtaufstrich|apfelmus|pflaumenmus)\b|gelee$|marmelade$|konfitüre$/,
    visual: { type: 'jam-jar', fill: '#e11d48', lid: '#fb7185' },
  },

  // Sauerrahm, Schmand, Crème fraîche, Quark, Joghurt, Skyr, Tzatziki, Hummus
  {
    test: /\b(kräuterquark|krauterquark|tzatziki|zaziki|guacamole)\b/,
    visual: { type: 'dairy-cup', accent: '#16a34a', lid: '#22c55e' },
  },
  {
    test: /\b(hummus|humus)\b/,
    visual: { type: 'dairy-cup', accent: '#d97706', lid: '#f59e0b' },
  },
  {
    test: /\b(sauerrahm|saure sahne|schmand|crème fraîche|creme fraiche|creme legere|crème légère|rahm)\b/,
    visual: { type: 'dairy-cup', accent: '#0284c7', lid: '#38bdf8' },
  },
  {
    test: /\b(quark|speisequark|magerquark|skyr|joghurt|naturjoghurt|griechischer joghurt|fruchtjoghurt|kefir)\b/,
    visual: { type: 'dairy-cup', accent: '#2563eb', lid: '#60a5fa' },
  },

  // Frischkäse, Mascarpone, Ricotta, Kräuterbutter, Margarine
  {
    test: /\b(frischkäse|frischkase|körniger frischkäse|mascarpone|ricotta|schmelzkäse|obazda)\b/,
    visual: { type: 'spread-tub', accent: '#0284c7' },
  },
  {
    test: /\b(margarine|streichfett|kräuterbutter|krauterbutter|knoblauchbutter)\b/,
    visual: { type: 'spread-tub', accent: '#eab308' },
  },

  // Sahne, Kochsahne, Kondensmilch, Buttermilch
  {
    test: /\b(schlagsahne|kochsahne|sahne|hafersahne|sojasahne|kochcreme|kondensmilch|kaffeesahne|buttermilch|ayran)\b/,
    visual: { type: 'cream-carton', accent: '#0284c7' },
  },

  // Mandeln, Nüsse, Kerne, Saaten, Kokosraspel
  {
    test: /\b(mandel|mandeln|mandelstifte|mandelblättchen|mandelmehl|haselnuss|haselnüsse|haselnusse|walnuss|walnüsse|walnusse|pinienkerne|kürbiskerne|sonnenblumenkerne|kokosraspel|kokosflocken|sesam|leinsamen|chiasamen|mohn|pekannuss|macadamia|paranuss)\b/,
    visual: { type: 'nut-pouch', accent: '#b45309' },
  },

  // Mehl, Stärke, Grieß, Paniermehl
  {
    test: /\b(mehl|weizenmehl|dinkelmehl|roggenmehl|vollkornmehl|pizzamehl|speisestärke|maisstärke|kartoffelstärke|grieß|griess|weichweizengrieß|hartweizengrieß|paniermehl|semmelbrösel|backmischung)\b|mehl$/,
    visual: { type: 'flour-bag', accent: '#d97706' },
  },

  // Zucker, Puderzucker, Gelierzucker
  {
    test: /\b(zucker|puderzucker|gelierzucker|rohrzucker|brauner zucker|hagelzucker|kandis|traubenzucker|xylit|erythrit|süßstoff)\b|zucker$/,
    visual: { type: 'sugar-pack', accent: '#0284c7' },
  },

  // Backpulver, Vanillezucker, Natron, Sahnesteif, Tortenguss, Trockenhefe
  {
    test: /\b(backpulver|vanillezucker|bourbon vanille|natron|trockenhefe|sahnesteif|tortenguss|puddingpulver|gelatine|agar|zitronensäure|hirschhornsalz|pottasche)\b/,
    visual: { type: 'baking-sachet', accent: '#db2777' },
  },

  // Kakao, Kuvertüre, Schokodrops, Marzipan
  {
    test: /\b(backkakao|kakaopulver|kakao|kuvertüre|kuverture|schokodrops|schokoraspel|marzipan|marzipanrohmasse|nougat)\b/,
    visual: { type: 'cocoa-pack' },
  },

  // Öle
  {
    test: /\b(olivenöl|olivenol|rapsöl|rapsol|sonnenblumenöl|sonnenblumenol|sesamöl|leinöl|kokosöl|bratöl|speiseöl|walnussöl|kürbiskernöl|öl)\b|öl$/,
    visual: { type: 'oil-bottle', liquid: '#eab308' },
  },

  // Essig, Balsamico, Sojasauce
  {
    test: /\b(essig|balsamico|apfelessig|weinessig|weißweinessig|rotweinessig|kräuteressig|sojasauce|sojasoße|teriyaki|worcestersauce|maggi)\b|essig$/,
    visual: { type: 'vinegar-bottle', liquid: '#581c87' },
  },

  // Senf, Mayo, Remoulade
  {
    test: /\b(senf|dijonsenf|süßer senf|mittelscharfer senf)\b|senf$/,
    visual: { type: 'mustard-tube', body: '#facc15', cap: '#dc2626' },
  },
  {
    test: /\b(mayonnaise|mayo|remoulade|aioli|salatcreme)\b/,
    visual: { type: 'mustard-tube', body: '#fef3c7', cap: '#0284c7' },
  },

  // Ketchup, BBQ, Grillsauce
  {
    test: /\b(ketchup|tomatenketchup|bbq|grillsauce|grillsoße|chilisauce|sriracha|currysauce|knoblauchsauce|cocktailsauce)\b/,
    visual: { type: 'ketchup-bottle', body: '#dc2626' },
  },

  // Passierte Tomaten, Tomatenmark, Dosentomaten
  {
    test: /\b(tomatenmark|passierte tomaten|gehackte tomaten|geschälte tomaten|dosentomaten|stückige tomaten|tomatensauce|tomatensoße|arrabbiata|bolognese)\b/,
    visual: { type: 'tomato-pack', body: '#ef4444' },
  },

  // Pesto, Ajvar
  {
    test: /\b(pesto rosso|ajvar|bruschetta)\b/,
    visual: { type: 'pesto-jar', fill: '#dc2626' },
  },
  {
    test: /\b(pesto|pesto verde|pesto genovese|basilikumpesto)\b/,
    visual: { type: 'pesto-jar', fill: '#16a34a' },
  },

  // Gewürze & Brühe
  {
    test: /\b(pfeffer|paprikapulver|edelsüß|rosenscharf|curry|currypulver|zimt|kurkuma|kreuzkümmel|kumin|muskat|muskatnuss|oregano|majoran|lorbeer|nelken|kardamom|knoblauchpulver|zwiebelpulver|chilipulver|chiliflocken|cayenne|kräuter der provence|gewürz|gewürzmischung|gemüsebrühe|hühnerbrühe|rinderbrühe|brühe)\b|gewürz$|pulver$/,
    visual: { type: 'spice-jar', fill: '#ea580c', cap: '#78350f' },
  },

  // Haferflocken, Müsli, Cornflakes, Couscous, Bulgur, Quinoa
  {
    test: /\b(haferflocken|müsli|musli|granola|cornflakes|porridge|couscous|bulgur|quinoa|hirse|polenta|amaranth|buchweizen)\b/,
    visual: { type: 'cereal-box', accent: '#d97706' },
  },

  // Spülmittel, Waschmittel, Reiniger
  {
    test: /\b(spülmittel|spulmittel|spüli|spuli|klarspüler)\b/,
    visual: { type: 'cleaner-bottle', body: '#10b981', cap: '#047857' },
  },
  {
    test: /\b(waschmittel|vollwaschmittel|colorwaschmittel|feinwaschmittel|weichspüler|fleckentferner|hygienespüler)\b/,
    visual: { type: 'cleaner-bottle', body: '#3b82f6', cap: '#1d4ed8' },
  },
  {
    test: /\b(putzmittel|allzweckreiniger|badreiniger|glasreiniger|wc-reiniger|wc reiniger|essigreiniger|scheuermilch|entkalker|abflussreiniger|ofenreiniger)\b|reiniger$/,
    visual: { type: 'cleaner-bottle', body: '#06b6d4', cap: '#0e7490' },
  },

  // Spülmaschinentabs, Spülmaschinensalz
  {
    test: /\b(spülmaschinentab|spülmaschinentabs|geschirrspültab|geschirrspültabs|spülmaschinensalz|waschkapseln|pods)\b/,
    visual: { type: 'tabs-pod' },
  },

  // Alufolie, Frischhaltefolie, Backpapier, Müllbeutel, Gefrierbeutel
  {
    test: /\b(alufolie|frischhaltefolie|backpapier|butterbrotpapier|müllbeutel|mullbeutel|mülltüte|mulltute|gefrierbeutel|zipperbeutel)\b/,
    visual: { type: 'foil-roll', accent: '#64748b' },
  },
];

export function matchCustomVisual(itemName: string): VisualKind | null {
  const norm = normalizeItemName(itemName);
  if (!norm) return null;
  for (const rule of VISUAL_RULES) {
    if (rule.test.test(norm)) {
      return rule.visual;
    }
  }
  return null;
}

function renderSvg(visual: VisualKind, sizePx: number) {
  const common = {
    width: sizePx,
    height: sizePx,
    viewBox: '0 0 48 48',
    fill: 'none',
    'aria-hidden': true as const,
    className: 'inline-block shrink-0 align-middle',
  };

  switch (visual.type) {
    case 'dairy-cup':
      return (
        <svg {...common}>
          {/* Becher-Körper */}
          <path
            d="M11 16H37L34 40C33.8 41.7 32.4 43 30.7 43H17.3C15.6 43 14.2 41.7 14 40L11 16Z"
            fill="#f8fafc"
            stroke="#cbd5e1"
            strokeWidth="2"
          />
          {/* Farbiges Etiketten-Band */}
          <path d="M12.4 24H35.6L34.4 34H13.6L12.4 24Z" fill={visual.accent} opacity="0.9" />
          {/* Sahne-/Quark-Klecks auf Etikett */}
          <circle cx="24" cy="29" r="3.4" fill="#ffffff" opacity="0.95" />
          {/* Deckel */}
          <rect x="8.5" y="11" width="31" height="5.5" rx="2.5" fill={visual.lid} />
          <path d="M12 11C13 7.8 18 6 24 6C30 6 35 7.8 36 11" fill="#e0f2fe" />
        </svg>
      );

    case 'jam-jar':
      return (
        <svg {...common}>
          {/* Glas-Körper */}
          <rect
            x="11"
            y="14"
            width="26"
            height="28"
            rx="6"
            fill={visual.fill}
            stroke="#9f1239"
            strokeOpacity="0.25"
            strokeWidth="1.5"
          />
          {/* Glanzlicht */}
          <rect x="14.5" y="18" width="3.5" height="18" rx="1.75" fill="#ffffff" opacity="0.32" />
          {/* Etikett */}
          <rect x="15" y="23" width="18" height="11" rx="2.5" fill="#fffbeb" />
          <circle cx="24" cy="28.5" r="3.2" fill={visual.fill} />
          {/* Deckel */}
          <rect x="13" y="8" width="22" height="6.5" rx="2.5" fill={visual.lid} />
          <path d="M17 8V14.5M24 8V14.5M31 8V14.5" stroke="#ffffff" strokeOpacity="0.35" strokeWidth="1.5" />
        </svg>
      );

    case 'nut-pouch':
      return (
        <svg {...common}>
          {/* Beutel */}
          <path
            d="M12 10H36L38 39C38 41.2 36.2 43 34 43H14C11.8 43 10 41.2 10 39L12 10Z"
            fill="#fef3c7"
            stroke="#d97706"
            strokeWidth="1.8"
          />
          <path d="M11.5 14H36.5" stroke="#d97706" strokeWidth="1.8" strokeDasharray="3 2" />
          {/* Mandeln / Nüsse im Sichtfenster */}
          <ellipse cx="20" cy="29" rx="4.2" ry="6.2" transform="rotate(-22 20 29)" fill={visual.accent} />
          <ellipse cx="28.5" cy="30" rx="4.2" ry="6.2" transform="rotate(18 28.5 30)" fill="#92400e" />
          <ellipse cx="24" cy="24.5" rx="3.4" ry="5" fill="#d97706" />
          <path d="M23.5 22V27" stroke="#fef3c7" strokeWidth="1" strokeLinecap="round" opacity="0.6" />
        </svg>
      );

    case 'flour-bag':
      return (
        <svg {...common}>
          <path
            d="M13 12L15 7H33L35 12L37 39C37 41.2 35.2 43 33 43H15C12.8 43 11 41.2 11 39L13 12Z"
            fill="#fffbeb"
            stroke="#cbd5e1"
            strokeWidth="1.8"
          />
          <rect x="13" y="11" width="22" height="3.5" rx="1.5" fill={visual.accent} />
          {/* Ähre */}
          <path d="M24 35V20" stroke={visual.accent} strokeWidth="2" strokeLinecap="round" />
          <ellipse cx="21" cy="23" rx="2.5" ry="1.4" transform="rotate(-35 21 23)" fill={visual.accent} />
          <ellipse cx="27" cy="23" rx="2.5" ry="1.4" transform="rotate(35 27 23)" fill={visual.accent} />
          <ellipse cx="21" cy="27.5" rx="2.5" ry="1.4" transform="rotate(-35 21 27.5)" fill={visual.accent} />
          <ellipse cx="27" cy="27.5" rx="2.5" ry="1.4" transform="rotate(35 27 27.5)" fill={visual.accent} />
        </svg>
      );

    case 'sugar-pack':
      return (
        <svg {...common}>
          <rect x="11" y="9" width="26" height="34" rx="4" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.8" />
          <rect x="11" y="9" width="26" height="10" rx="4" fill={visual.accent} />
          {/* Zuckerwürfel-Symbol */}
          <rect x="18" y="25" width="8" height="8" rx="1.5" fill="#e0f2fe" stroke={visual.accent} strokeWidth="1.6" />
          <rect x="23" y="29" width="8" height="8" rx="1.5" fill="#ffffff" stroke={visual.accent} strokeWidth="1.6" />
        </svg>
      );

    case 'baking-sachet':
      return (
        <svg {...common}>
          <rect x="10" y="8" width="28" height="33" rx="3" fill="#fdf2f8" stroke={visual.accent} strokeWidth="1.8" />
          <path d="M10 14H38" stroke={visual.accent} strokeWidth="1.5" strokeDasharray="3 2" />
          {/* Muffin/Stern-Symbol */}
          <path d="M18 30H30L28.5 36H19.5L18 30Z" fill="#f59e0b" />
          <path d="M17 30C17 25.5 20 22.5 24 22.5C28 22.5 31 25.5 31 30H17Z" fill={visual.accent} />
          <circle cx="24" cy="21" r="2" fill="#f43f5e" />
        </svg>
      );

    case 'oil-bottle':
      return (
        <svg {...common}>
          <rect x="20" y="6" width="8" height="5" rx="1.5" fill="#78350f" />
          <path
            d="M20.5 11H27.5V16L33 22V39C33 41.2 31.2 43 29 43H19C16.8 43 15 41.2 15 39V22L20.5 16V11Z"
            fill={visual.liquid}
            stroke="#a16207"
            strokeWidth="1.6"
          />
          <rect x="17.5" y="26" width="13" height="10" rx="2" fill="#fef9c3" />
          <circle cx="24" cy="31" r="3" fill="#65a30d" />
        </svg>
      );

    case 'vinegar-bottle':
      return (
        <svg {...common}>
          <rect x="20" y="6" width="8" height="5" rx="1.5" fill="#1e293b" />
          <path
            d="M20.5 11H27.5V16.5L32.5 22V39C32.5 41.2 30.7 43 28.5 43H19.5C17.3 43 15.5 41.2 15.5 39V22L20.5 16.5V11Z"
            fill={visual.liquid}
            stroke="#3b0764"
            strokeWidth="1.5"
          />
          <rect x="17.5" y="25" width="13" height="10" rx="2" fill="#fef3c7" />
          <path d="M20 30H28" stroke="#7c2d12" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );

    case 'mustard-tube':
      return (
        <svg {...common}>
          <path d="M16 10H32L29.5 35H18.5L16 10Z" fill={visual.body} stroke="#ca8a04" strokeWidth="1.6" />
          <rect x="15" y="8" width="18" height="3.5" rx="1.5" fill={visual.cap} />
          <rect x="20" y="35" width="8" height="6" rx="1.5" fill={visual.cap} />
          <rect x="19" y="18" width="10" height="8" rx="2" fill="#ffffff" opacity="0.85" />
        </svg>
      );

    case 'ketchup-bottle':
      return (
        <svg {...common}>
          <path d="M21 6H27L28 13H20L21 6Z" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.4" />
          <rect x="15" y="13" width="18" height="29" rx="6" fill={visual.body} />
          <rect x="18" y="21" width="12" height="12" rx="2.5" fill="#fffbeb" />
          <circle cx="24" cy="27" r="3.5" fill="#ef4444" />
          <path d="M24 23.5L25.5 22" stroke="#16a34a" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );

    case 'tomato-pack':
      return (
        <svg {...common}>
          <rect x="12" y="10" width="24" height="32" rx="4" fill={visual.body} stroke="#b91c1c" strokeWidth="1.6" />
          <rect x="15" y="17" width="18" height="18" rx="3" fill="#fff1f2" />
          <circle cx="24" cy="26.5" r="5.5" fill="#dc2626" />
          <path d="M24 21L26 19M24 21L22 19" stroke="#16a34a" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );

    case 'pesto-jar':
      return (
        <svg {...common}>
          <rect x="12" y="14" width="24" height="27" rx="5.5" fill={visual.fill} />
          <rect x="14" y="8.5" width="20" height="6" rx="2" fill="#f59e0b" />
          <rect x="15" y="22" width="18" height="11" rx="2.5" fill="#fefce8" />
          <ellipse cx="24" cy="27.5" rx="4.5" ry="2.5" fill={visual.fill} />
        </svg>
      );

    case 'spice-jar':
      return (
        <svg {...common}>
          <rect x="15" y="14" width="18" height="27" rx="4.5" fill={visual.fill} />
          <rect x="16" y="8" width="16" height="6.5" rx="2" fill={visual.cap} />
          <rect x="17.5" y="22" width="13" height="10" rx="2" fill="#fffbeb" />
          <circle cx="21" cy="27" r="1.4" fill={visual.cap} />
          <circle cx="24" cy="27" r="1.4" fill={visual.cap} />
          <circle cx="27" cy="27" r="1.4" fill={visual.cap} />
        </svg>
      );

    case 'cereal-box':
      return (
        <svg {...common}>
          <rect x="11" y="7" width="26" height="35" rx="3.5" fill="#fef3c7" stroke={visual.accent} strokeWidth="1.8" />
          <rect x="11" y="7" width="26" height="9" rx="3.5" fill={visual.accent} />
          <path d="M16 28C16 33 20 36 24 36C28 36 32 33 32 28H16Z" fill="#0284c7" />
          <circle cx="20" cy="25.5" r="2" fill="#d97706" />
          <circle cx="24" cy="24.5" r="2" fill="#f59e0b" />
          <circle cx="28" cy="25.5" r="2" fill="#d97706" />
        </svg>
      );

    case 'spread-tub':
      return (
        <svg {...common}>
          <path d="M8 21H40L37 38C36.7 39.8 35.1 41 33.3 41H14.7C12.9 41 11.3 39.8 11 38L8 21Z" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.8" />
          <rect x="6.5" y="15.5" width="35" height="6" rx="3" fill={visual.accent} />
          <rect x="14" y="26" width="20" height="8" rx="2.5" fill={visual.accent} opacity="0.2" />
          <circle cx="24" cy="30" r="2.8" fill={visual.accent} />
        </svg>
      );

    case 'cream-carton':
      return (
        <svg {...common}>
          <path d="M14 14L24 7L34 14V41H14V14Z" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.8" />
          <path d="M14 14L24 7L34 14H14Z" fill={visual.accent} />
          <rect x="14" y="23" width="20" height="10" fill={visual.accent} opacity="0.88" />
          <circle cx="24" cy="28" r="3" fill="#ffffff" />
        </svg>
      );

    case 'cleaner-bottle':
      return (
        <svg {...common}>
          <rect x="19" y="6" width="10" height="5.5" rx="2" fill={visual.cap} />
          <path
            d="M19 11.5H29L34 20V38C34 40.8 31.8 43 29 43H19C16.2 43 14 40.8 14 38V20L19 11.5Z"
            fill={visual.body}
          />
          <rect x="17.5" y="23" width="13" height="11" rx="2.5" fill="#ffffff" opacity="0.9" />
          <circle cx="22.5" cy="28.5" r="2.2" fill={visual.body} opacity="0.65" />
          <circle cx="26.5" cy="27" r="1.4" fill={visual.body} opacity="0.45" />
        </svg>
      );

    case 'tabs-pod':
      return (
        <svg {...common}>
          <rect x="8" y="13" width="32" height="22" rx="6" fill="#f8fafc" stroke="#0284c7" strokeWidth="2" />
          <rect x="11" y="16" width="12" height="16" rx="3" fill="#38bdf8" />
          <rect x="25" y="16" width="12" height="16" rx="3" fill="#10b981" />
          <circle cx="24" cy="24" r="4.5" fill="#ef4444" stroke="#ffffff" strokeWidth="1.8" />
        </svg>
      );

    case 'foil-roll':
      return (
        <svg {...common}>
          <rect x="8" y="16" width="32" height="16" rx="5" fill="#e2e8f0" stroke={visual.accent} strokeWidth="1.8" />
          <ellipse cx="12" cy="24" rx="3.5" ry="7.5" fill="#cbd5e1" stroke={visual.accent} strokeWidth="1.6" />
          <ellipse cx="12" cy="24" rx="1.4" ry="3.2" fill="#475569" />
          <path d="M18 32L36 39H20L15 32" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.4" />
        </svg>
      );

    case 'cocoa-pack':
      return (
        <svg {...common}>
          <rect x="11" y="8" width="26" height="34" rx="4" fill="#78350f" />
          <rect x="14" y="15" width="20" height="14" rx="2.5" fill="#fef3c7" />
          <rect x="18" y="18" width="12" height="8" rx="1.5" fill="#451a03" />
          <path d="M22 18V26M26 18V26M18 22H30" stroke="#78350f" strokeWidth="1" />
        </svg>
      );
  }
}

/** Rendert ein einzelnes Datenbank-SVG (farbig direkt oder `fi:*` mit harmonischer Pastell-Badge). */
export function IconGlyph({
  entry,
  sizePx = 28,
  className = '',
}: {
  entry: IconEntry;
  sizePx?: number;
  className?: string;
}) {
  const badge = getFoodBadgeColors(entry);
  if (badge) {
    const inner = Math.max(12, Math.round(sizePx * 0.72));
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center rounded-xl leading-none select-none ${className}`}
        style={{ width: sizePx, height: sizePx, backgroundColor: badge.bg, color: badge.fg }}
        data-icon-id={entry.id}
        aria-hidden="true"
      >
        <svg width={inner} height={inner} viewBox={getIconViewBox(entry)} fill="currentColor">
          <use href={getSpriteHref(entry)} />
        </svg>
      </span>
    );
  }

  return (
    <svg
      width={sizePx}
      height={sizePx}
      viewBox={getIconViewBox(entry)}
      className={`inline-block shrink-0 align-middle ${className}`}
      data-icon-id={entry.id}
      aria-hidden="true"
    >
      <use href={getSpriteHref(entry)} />
    </svg>
  );
}

interface ItemVisualProps {
  icon: string;
  iconId?: string;
  name: string;
  customIcon?: boolean;
  sizePx?: number;
  className?: string;
}

export function ItemVisual({
  icon,
  iconId,
  name,
  customIcon = false,
  sizePx = 28,
  className = '',
}: ItemVisualProps) {
  // 1. Vom Nutzer explizit gewähltes Datenbank-Icon
  const customEntry = customIcon && iconId ? getIconEntry(iconId) : undefined;
  if (customEntry) {
    return (
      <span
        className={`inline-flex items-center justify-center leading-none select-none ${className}`}
        aria-hidden="true"
      >
        <IconGlyph entry={customEntry} sizePx={sizePx} />
      </span>
    );
  }

  // 2. Korbly-Verpackungs-SVGs (Sauerrahm, Marmelade, Mehl, Zucker, Öl, Tabs, etc.)
  const matched = !customIcon ? matchCustomVisual(name) : null;
  if (matched) {
    return (
      <span
        className={`inline-flex items-center justify-center leading-none select-none ${className}`}
        aria-hidden="true"
      >
        {renderSvg(matched, sizePx)}
      </span>
    );
  }

  // 3. Altdaten-Schutz: Speisepilze wurden früher mit dem roten Fliegenpilz gespeichert
  const effectiveIcon =
    !customIcon && !iconId && icon === '🍄' && !/fliegenpilz/i.test(name) ? '🍄‍🟫' : icon;

  // 4. Explizite iconId -> spezifische Lidl/Edeka-Regel -> Emoji-zu-Fluent-Mapping
  const specificId = !customIcon ? matchSpecificIconId(normalizeItemName(name)) : undefined;
  const entry =
    getIconEntry(iconId) ??
    getIconEntry(specificId) ??
    getIconEntryForEmoji(effectiveIcon);
  if (entry) {
    return (
      <span
        className={`inline-flex items-center justify-center leading-none select-none ${className}`}
        aria-hidden="true"
      >
        <IconGlyph entry={entry} sizePx={sizePx} />
      </span>
    );
  }

  return (
    <span className={`leading-none select-none ${className}`} aria-hidden="true">
      {effectiveIcon}
    </span>
  );
}
