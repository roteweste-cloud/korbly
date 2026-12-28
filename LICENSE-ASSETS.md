# Grafik-Assets & Lizenzen (Icons)

Korbly verwendet **404 eigens gestaltete Soft-3D-Clay-Produktsymbole**, die 100 % lokal und offline als kompakte WebP-Sprite-Atlanten gebündelt sind:

- `public/icons-db/korbly-atlas-0.webp` (100 Symbole)
- `public/icons-db/korbly-atlas-1.webp` (100 Symbole)
- `public/icons-db/korbly-atlas-2.webp` (100 Symbole)
- `public/icons-db/korbly-atlas-3.webp` (100 Symbole)
- `public/icons-db/korbly-atlas-4.webp` (4 Symbole: Klöße, Semmelknödel, Maultaschen, Schupfnudeln)

Stilreferenz: `assets/icon-master.png`  
Manifest & Build-Pipeline: `scripts/korbly-icon-manifest.json`, `scripts/build-icon-manifest.py`, `scripts/slice-korbly-icons.py`  
Neuaufbau: `npm run icons:build`

Die früheren Drittanbieter-SVG-Packs (Fluent Emoji Flat, Iconito Free Food, Food Icon Pack) wurden vollständig abgelöst; bestehende gespeicherte `fe:*`-, `ff:*`- und `fi:*`-Symbol-IDs werden über `LEGACY_ICON_ID_MAP` in `src/data/korblyIcons.generated.ts` automatisch auf die passenden neuen Korbly-Symbole migriert.
