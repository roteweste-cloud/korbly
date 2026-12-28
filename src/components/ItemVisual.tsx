import {
  getAtlasStyle,
  getIconEntry,
  getIconEntryForEmoji,
  matchSpecificIconId,
  type IconEntry,
} from '../data/iconRegistry';
import { normalizeItemName } from '../data/itemIcons';

/** Rendert ein einzelnes Korbly Soft-3D-Clay-Symbol aus den 4 Offline-WebP-Atlanten. */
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
  // 1. Vom Nutzer explizit gewähltes Symbol (migriert alte fe:/ff:/fi:-IDs automatisch)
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
  const specificId = !customIcon
    ? (matchSpecificIconId(name.toLowerCase().trim()) ?? matchSpecificIconId(normalizeItemName(name)))
    : undefined;
  const effectiveIcon = !customIcon && !iconId && icon === '🍄' && !isFlyAgaric ? '🍄‍🟫' : icon;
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
