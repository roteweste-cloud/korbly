import {
  getAtlasStyle,
  getIconEntry,
  getIconEntryForEmoji,
  matchSpecificIconId,
  type IconEntry,
} from '../data/iconRegistry';
import { normalizeItemName, resolveItemIcon } from '../data/itemIcons';

/** Rendert ein einzelnes Korbly Soft-3D-Clay-Symbol aus den Offline-WebP-Atlanten. */
export function IconGlyph({
  entry,
  sizePx = 28,
  className = '',
}: {
  entry: IconEntry;
  sizePx?: number;
  className?: string;
}) {
  return (
    <span
      className={`inline-block shrink-0 align-middle select-none ${className}`}
      style={getAtlasStyle(entry, sizePx)}
      data-icon-id={entry.id}
      aria-hidden="true"
    />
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
  // Altdaten-Fix: Frühere Versionen setzten bei Autocomplete/Import fälschlich customIcon=true
  // mit einem Standard-Emoji (ohne iconId), z. B. Sahnesteif='🧁', Wiener='🌭', Passierte Tomaten='🍅'.
  // Nur wenn das Emoji vom Standard abweicht oder eine explizite iconId gesetzt ist, zählt es als manuelle Wahl.
  const isLegacyAutoEmoji =
    customIcon &&
    !iconId &&
    Boolean(name.trim()) &&
    resolveItemIcon(name, '') === icon;
  const treatAsCustom = customIcon && !isLegacyAutoEmoji;

  // 1. Vom Nutzer explizit gewähltes Symbol (migriert alte fe:/ff:/fi:-IDs automatisch)
  const customEntry = treatAsCustom && iconId ? getIconEntry(iconId) : undefined;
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

  // 1b. Vom Nutzer manuell eingegebenes freies Emoji (z. B. ⭐) respektieren
  if (treatAsCustom && !iconId) {
    return (
      <span className={`leading-none select-none ${className}`} aria-hidden="true">
        {icon}
      </span>
    );
  }

  // 2. Altdaten-Schutz: Fliegenpilz nur bei echtem „Fliegenpilz“, niemals bei Speisepilzen
  const isFlyAgaric = /fliegenpilz/i.test(name);
  if (isFlyAgaric && (icon === '🍄' || iconId === 'fe:mushroom')) {
    return (
      <span className={`leading-none select-none ${className}`} aria-hidden="true">
        🍄
      </span>
    );
  }

  // 3. Direkte Lidl-/Edeka-/Exoten-Zuordnung (prüft erst Rohname für Farbvarianten wie „Weiße Champignons“ / „Gelbe Paprika“)
  const specificId =
    matchSpecificIconId(name.toLowerCase().trim()) ?? matchSpecificIconId(normalizeItemName(name));
  const effectiveIcon = !iconId && icon === '🍄' && !isFlyAgaric ? '🍄‍🟫' : icon;
  const entry =
    getIconEntry(specificId) ??
    getIconEntry(iconId) ??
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
