# Korbly — Moderne Einkaufsliste (PWA)

Eine schnelle, aufgeräumte und vollständig selbst anpassbare Alternative zu *Einkaufsliste Pro* — optimiert für maximale Übersicht auf dem Smartphone.

## Highlights
- **Zwei klare Modi:**
  - **✏️ Eintragen:** Schnelle Eingabe mit deutschem Autocomplete (~400 Produkte), funktionierender **Spracheingabe** (inkl. Mengen- & Einheiten-Parser), **✨ Gemini-Assistent** und Touch-Drag-and-Drop.
  - **🛒 Einkaufen:** Maximale Bildschirmfläche für Artikel! 3-Spalten-Kacheln (umschaltbar auf 2-Spalten & Kompakt-Liste) mit **1.000+ artikelspezifischen Offline-SVG-Symbolen** (Fluent Emoji Flat, Iconito Free Food & Food Icon Pack — inkl. echtem braunem Champignon statt Fliegenpilz), fetten Mengen-Badges, durchsuchbarem Symbol-Picker und **1-Tap-Abhaken** inkl. Rückgängig.
- **Gespeicherter & optionaler Laufweg:** Sowohl ganze **Kategorien** als auch einzelne **Artikel** lassen sich verschieben. Beim Einkaufen merkt sich Korbly deine Reihenfolge still im Hintergrund (ohne nerviges Pop-up); unter *Einstellungen → Laufweg* kannst du die optimale Route optional prüfen und übernehmen.
- **Intelligentes Zusammenfassen:** Doppelte Artikel werden über Singular/Plural, Füllwörter (`mehrere Paprikas`, `1 Champignon` + `2 Champignons` = `3× Champignons`), Farbvarianten (`Paprika` + `rote Paprikas`) und den Multi-User-Sync hinweg automatisch zusammengefasst.
- **Mehrere Listen:** Getrennte Listen (z. B. Supermarkt, Drogerie, Baumarkt) mit optionaler Übernahme deines Laufwegs.
- **Gemini-Anbindung (3-stufig):** In-App AI-Studio-Parser, Android Share Target / 1-Klick-Custom-Gem-Import & echter Remote-MCP-Endpunkt (`/mcp`) im optionalen Cloudflare-Worker-Backend.
- **Offline-First PWA + Android APK + Windows x64/amd64 Desktop-App (Tauri v2):**
  - **Windows-App:** Erhältlich als **NSIS-Installer** (`*-x64-setup.exe`, ohne Admin-Rechte, inkl. `korbly://`-Deep-Links) und als **echte Portable-Version** (`*-x64-portable.exe`, speichert Daten in `Korbly-Data\` neben der `.exe`).
  - **Smartphone ↔ Desktop Sync:** Nutzt 1:1 den bestehenden Cloudflare-Sync-Raum (QR-Code, QR-Screenshot-Upload, `korbly://`-Link oder Zwischenablage).
  - **Desktop-Komfort:** Dauerhafte Listen-Seitenleiste ab 1024 px, breitere Kachel-Spalten, gemerkte Fenstergröße/-position und Tastenkürzel (`Strg+K` Eingabe, `Strg+1/2` Modus, `Strg+Z` Rückgängig, `Strg+R` Sync, `Strg+,` Einstellungen).

## Lokal entwickeln & testen
```bash
npm install
npm run dev
npm test -- --run
npm run build
npm run build:desktop
```

Weitere Anleitungen:
- [GitHub Pages & Cloudflare Sync einrichten](./docs/SETUP_GITHUB_CLOUDFLARE.md)
- [Gemini-Plugin / Custom Gem einrichten](./docs/GEMINI_GEM_ANLEITUNG.md)
- [Icon-Lizenzen & Quellen (Fluent Emoji Flat, Iconito Free Food, Food Icon Pack)](./LICENSE-ASSETS.md)
