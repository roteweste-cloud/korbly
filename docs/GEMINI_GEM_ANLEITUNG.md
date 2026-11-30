# Gemini-Integration für Korbly (funktioniert sofort in Deutschland)

Korbly unterstützt **drei Wege**, wie Gemini dir automatisch Zutaten auf deine Einkaufsliste setzt:

---

## 1. Direkt in Korbly (✨ Gemini-Button & 🎙️ Mikrofon)

1. Hole dir kostenlos einen API-Key bei **Google AI Studio** (`aistudio.google.com` → *Get API key*, keine Kreditkarte nötig).
2. Öffne in Korbly **Einstellungen → Gemini** und füge deinen Key ein (bleibt lokal im Browser).
3. Tippe im Modus **Eintragen** auf **✨ Gemini** und schreibe oder diktiere z. B.:
   - *„Zutaten für Thai-Curry mit Hähnchen für 4 Personen“*
   - *„Ich brauche 2 Kilo Kartoffeln, sechs Äpfel, Hafermilch und Körnigen Frischkäse“*

---

## 2. Aus der normalen Google Gemini-App heraus

### Option A: Persönliches „Custom Gem“ mit 1-Klick-Import
1. Öffne **gemini.google.com** → *Gems erkunden* → *Neues Gem erstellen*.
2. Nenne es z. B. **„Mein Einkaufszettel“**.
3. Öffne in Korbly **Einstellungen → Gemini** und klicke auf **„Gem-Anweisung kopieren“** (deine exakte App-URL ist darin bereits eingesetzt!).
4. Füge die Anweisung ins Gem ein und speichere.
5. Ab jetzt sagst du deinem Gem z. B. *„Pack Zutaten für Lasagne auf meine Liste“* → Gemini antwortet mit einem direkten **„Zutaten in Korbly öffnen“**-Link. Ein Tipp öffnet Korbly mit allen erkannten Artikeln und Symbolen!

### Option B: Android „Teilen → Korbly“ (Web Share Target)
Wenn du Korbly auf Android als App installiert hast (*Chrome-Menü → App installieren*), erscheint **Korbly** direkt im Android-Teilen-Menü. Du kannst jede Zutatenliste aus Gemini markieren → *Teilen → Korbly*.

---

## 3. Echter Remote-MCP-Server (`/mcp`) für Entwickler & Zukunft

Sobald du das kostenlose Cloudflare-Worker-Backend eingerichtet hast (`worker/`), steht unter `https://<dein-worker>.workers.dev/mcp` ein standardkonformer **StreamableHTTP MCP-Server** bereit (Tools: `get_lists`, `get_items`, `add_items`, `check_items`).

- **Authentifizierung:** Header `Authorization: Bearer <RAUMCODE>.<SECRET>` (das ist genau dein Sync-Token aus den Korbly-Einstellungen).
- **Heute nutzbar mit:** Antigravity, Gemini CLI (`settings.json`), `gemini.google.com/devmode`, n8n oder Kurzbefehlen.
- **Zukunftssicher:** Sobald Google *Connected Apps → Add a custom app* auch in Deutschland für Consumer-Konten freischaltet, fügst du dort einfach diese `/mcp`-URL ein.
