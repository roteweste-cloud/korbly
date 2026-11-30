# Korbly — Moderne Einkaufsliste (PWA)

Eine schnelle, aufgeräumte und vollständig selbst anpassbare Alternative zu *Einkaufsliste Pro* — optimiert für maximale Übersicht auf dem Smartphone.

## Highlights
- **Zwei klare Modi:**
  - **✏️ Eintragen:** Schnelle Eingabe mit deutschem Autocomplete (~400 Produkte), funktionierender **Spracheingabe** (inkl. Mengen- & Einheiten-Parser), **✨ Gemini-Assistent** und Touch-Drag-and-Drop.
  - **🛒 Einkaufen:** Maximale Bildschirmfläche für Artikel! 3-Spalten-Kacheln (umschaltbar auf 2-Spalten & Kompakt-Liste) mit **350+ artikelspezifischen Symbolen** (🍎, 🥔, 🧀, 🥛 …), fetten Mengen-Badges und **1-Tap-Abhaken** inkl. Rückgängig.
- **Gespeicherter Laufweg:** Sowohl ganze **Kategorien** (z. B. *Obst & Gemüse*, *Wurst & Fleisch*) als auch einzelne **Artikel** (innerhalb und zwischen Kategorien) lassen sich verschieben und werden dauerhaft pro Liste in IndexedDB gespeichert.
- **Mehrere Listen:** Getrennte Listen (z. B. Supermarkt, Drogerie, Baumarkt) mit optionaler Übernahme deines Laufwegs.
- **Gemini-Anbindung (3-stufig):** In-App AI-Studio-Parser, Android Share Target / 1-Klick-Custom-Gem-Import & echter Remote-MCP-Endpunkt (`/mcp`) im optionalen Cloudflare-Worker-Backend.
- **Offline-First PWA + Display-Wachhalter (Wake Lock) + Dark Mode.**

## Lokal entwickeln & testen
```bash
npm install
npm run dev
npm test -- --run
npm run build
```

Weitere Anleitungen:
- [GitHub Pages & Cloudflare Sync einrichten](./docs/SETUP_GITHUB_CLOUDFLARE.md)
- [Gemini-Plugin / Custom Gem einrichten](./docs/GEMINI_GEM_ANLEITUNG.md)
