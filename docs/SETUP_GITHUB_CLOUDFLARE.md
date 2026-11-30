# Anleitung: GitHub Pages & Cloudflare Sync (0 €)

## Teil 1: Korbly kostenlos auf GitHub Pages veröffentlichen

1. Lege auf [github.com/new](https://github.com/new) ein neues (öffentliches) Repository an, z. B. `korbly`.
2. Verbinde dein lokales Projekt und pushe den Code:
   ```bash
   git remote add origin https://github.com/<DEIN-USER>/<DEIN-REPO>.git
   git push -u origin main
   ```
3. Öffne auf GitHub **Settings → Pages → Build and deployment → Source** und wähle **GitHub Actions**.
4. Nach ca. 30–60 Sekunden ist deine App live unter:
   `https://<DEIN-USER>.github.io/<DEIN-REPO>/`
5. Auf dem Smartphone öffnen → **„Zum Startbildschirm hinzufügen“ / „App installieren“** → fertig!

---

## Teil 2: Kostenlose Synchronisation & Remote-MCP (Cloudflare Workers + D1)

Für Geräte-Synchronisation ohne Registrierung und den eigenen `/mcp`-Endpunkt:

1. Kostenlosen Account bei [dash.cloudflare.com](https://dash.cloudflare.com) anlegen (keine Kreditkarte nötig).
2. Im Ordner `worker/` ausführen:
   ```bash
   cd worker
   npm install
   npx wrangler login
   npx wrangler d1 create korbly-db
   ```
3. Die ausgegebene `database_id` in `worker/wrangler.toml` eintragen.
4. Tabelle anlegen und Worker deployen:
   ```bash
   npx wrangler d1 execute korbly-db --remote --file=./schema.sql
   npx wrangler deploy
   ```
5. Die ausgegebene Worker-URL (`https://korbly-sync.<name>.workers.dev`) in Korbly unter **Einstellungen → Sync & MCP** eintragen → **„Neuen Sync-Raum starten“** → QR-Code mit Zweitgerät scannen!
