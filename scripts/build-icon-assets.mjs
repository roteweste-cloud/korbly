// Erzeugt aus @iconify-json/fluent-emoji-flat (MIT) ein Offline-SVG-Sprite und die Symbol-Registry.
// Aufruf: npm run icons:build
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ICON_CATEGORY_LABELS, ICON_CURATION } from './icon-curation.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pack = JSON.parse(
  fs.readFileSync(path.join(root, 'node_modules/@iconify-json/fluent-emoji-flat/icons.json'), 'utf8'),
);
const defW = pack.width ?? 32;
const defH = pack.height ?? 32;

const symbols = [];
const registry = [];
const missing = [];
const seen = new Set();

for (const line of ICON_CURATION) {
  const [name, emoji, category, keywords] = line.split('|');
  if (seen.has(name)) continue;
  seen.add(name);
  const icon = pack.icons[name] ?? (pack.aliases?.[name] ? pack.icons[pack.aliases[name].parent] : null);
  if (!icon) {
    missing.push(name);
    continue;
  }
  const id = `fe-${name}`;
  let body = icon.body;
  // ids/Referenzen eindeutig machen (Gradients, ClipPaths)
  body = body
    .replace(/\bid="([^"]+)"/g, `id="${id}-$1"`)
    .replace(/url\(#([^)]+)\)/g, `url(#${id}-$1)`)
    .replace(/(xlink:)?href="#([^"]+)"/g, (_m, x, ref) => `${x ?? ''}href="#${id}-${ref}"`);
  symbols.push(
    `<symbol id="${id}" viewBox="0 0 ${icon.width ?? defW} ${icon.height ?? defH}">${body}</symbol>`,
  );
  const words = keywords.split(' ');
  registry.push({
    id: `fe:${name}`,
    label: words[0],
    category,
    emoji,
    keywords: keywords.toLowerCase(),
  });
}

fs.mkdirSync(path.join(root, 'public/icons-db'), { recursive: true });
fs.writeFileSync(
  path.join(root, 'public/icons-db/sprite-fluent.svg'),
  `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" style="display:none">${symbols.join('')}</svg>`,
);

const out = `// AUTOMATISCH ERZEUGT von scripts/build-icon-assets.mjs — nicht von Hand ändern.
// Quelle: Microsoft Fluent Emoji (Flat), MIT-Lizenz, via @iconify-json/fluent-emoji-flat.
export interface GeneratedIconEntry {
  id: string;
  label: string;
  category: string;
  emoji: string;
  keywords: string;
}

export const ICON_CATEGORY_LABELS: Record<string, string> = ${JSON.stringify(ICON_CATEGORY_LABELS, null, 2)};

export const GENERATED_ICONS: GeneratedIconEntry[] = ${JSON.stringify(registry, null, 2)};
`;
fs.writeFileSync(path.join(root, 'src/data/iconRegistry.generated.ts'), out);

const size = fs.statSync(path.join(root, 'public/icons-db/sprite-fluent.svg')).size;
console.log(`Icons: ${registry.length}, Sprite: ${(size / 1024).toFixed(0)} KiB`);
if (missing.length) console.warn('Fehlende Icons (ignoriert):', missing.join(', '));
