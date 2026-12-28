import { describe, expect, it } from 'vitest';
import { getIconEntry, ICON_REGISTRY, searchIcons } from '../data/iconRegistry';
import { resolveItemIcon, resolveItemVisual } from '../data/itemIcons';
import { guessCategoryForItem, PRODUCT_CATALOG } from '../data/productCatalog';

describe('Korbly Soft-3D-Clay Icon-System (400 Symbole)', () => {
  it('findet exakte, Plural- und Komposita-Treffer inkl. Sorten/Füllwörter', () => {
    expect(resolveItemIcon('Äpfel', '🥬')).toBe('🍎');
    expect(resolveItemIcon('Kiwis', '🥬')).toBe('🥝');
    expect(resolveItemIcon('Bio-Äpfel Elstar', '🥬')).toBe('🍎');
    expect(resolveItemIcon('Elstar Äpfel', '🥬')).toBe('🍎');
    expect(resolveItemIcon('Kartoffeln', '🥬')).toBe('🥔');
    expect(resolveItemIcon('Drillinge', '🥬')).toBe('🥔');
    expect(resolveItemIcon('Kirschtomaten', '🥬')).toBe('🍅');
    expect(resolveItemIcon('Apfelsaft', '🥤')).toBe('🧃');
    expect(resolveItemIcon('Süßkartoffeln', '🥬')).toBe('🍠');
    expect(resolveItemIcon('Hafermilch', '🧀')).toBe('🥛');
  });

  it('deckt Lidl- & Edeka-Sortiment inkl. Sahne-Familie, Pudding & Wiener eindeutig ab', () => {
    expect(resolveItemVisual('Sauerrahm', '📦').iconId).toBe('kb:sauerrahm');
    expect(resolveItemVisual('Schlagsahne', '📦').iconId).toBe('kb:schlagsahne');
    expect(resolveItemVisual('Kochsahne', '📦').iconId).toBe('kb:kochsahne');
    expect(resolveItemVisual('Crème fraîche', '📦').iconId).toBe('kb:creme-fraiche');
    expect(resolveItemVisual('Buttermilch', '📦').iconId).toBe('kb:buttermilch');
    expect(resolveItemVisual('Kondensmilch', '📦').iconId).toBe('kb:kondensmilch');
    expect(resolveItemVisual('Schokopudding', '📦').iconId).toBe('kb:pudding');
    expect(resolveItemVisual('Wiener Würstchen', '📦').iconId).toBe('kb:wiener');
    expect(resolveItemVisual('gemahlene Mandeln', '📦').iconId).toBe('kb:mandeln');
    expect(resolveItemVisual('Himbeergelee', '📦').iconId).toBe('kb:erdbeermarmelade');
    expect(resolveItemVisual('Backpulver', '📦').iconId).toBe('kb:backpulver');
    expect(resolveItemVisual('Spülmaschinensalz', '📦').iconId).toBe('kb:klarspueler');
    expect(resolveItemVisual('Spülmaschinentabs', '📦').iconId).toBe('kb:spuelmaschinentabs');
    expect(resolveItemVisual('Waschmittel', '📦').iconId).toBe('kb:waschmittel');

    expect(resolveItemVisual('Klöße', '📦').iconId).toBe('kb:kloesse');
    expect(resolveItemVisual('Kartoffelklöße', '📦').iconId).toBe('kb:kloesse');
    expect(resolveItemVisual('Semmelknödel', '📦').iconId).toBe('kb:semmelknoedel');
    expect(resolveItemVisual('Maultaschen', '📦').iconId).toBe('kb:maultaschen');
    expect(resolveItemVisual('Schupfnudeln', '📦').iconId).toBe('kb:schupfnudeln');
    expect(resolveItemVisual('Gelbe Paprika', '📦').iconId).toBe('kb:paprika-gelb');
    expect(resolveItemVisual('Grüne Paprika', '📦').iconId).toBe('kb:paprika-gruen');
    expect(resolveItemVisual('Rote Zwiebel', '📦').iconId).toBe('kb:rote-zwiebel');
    expect(resolveItemVisual('Weißer Spargel', '📦').iconId).toBe('kb:spargel-weiss');
    expect(resolveItemVisual('Grüner Apfel', '📦').iconId).toBe('kb:apfel-gruen');
    expect(guessCategoryForItem('Sauerrahm')).toBe('dairy');
    expect(guessCategoryForItem('Himbeergelee')).toBe('pantry');
    expect(guessCategoryForItem('gemahlene Mandeln')).toBe('baking');
  });

  it('deckt Exoten, Pilz-Vielfalt & Weltküche mit eigenen Symbolen ab', () => {
    expect(resolveItemVisual('Drachenfrucht', '📦').iconId).toBe('kb:drachenfrucht');
    expect(resolveItemVisual('Pak Choi', '📦').iconId).toBe('kb:pak-choi');
    expect(resolveItemVisual('Kochbanane', '📦').iconId).toBe('kb:kochbanane');
    expect(resolveItemVisual('Sternfrucht', '📦').iconId).toBe('kb:sternfrucht');
    expect(resolveItemVisual('Kaktusfeige', '📦').iconId).toBe('kb:kaktusfeige');
    expect(resolveItemVisual('Guave', '📦').iconId).toBe('kb:guave');
    expect(resolveItemVisual('Rambutan', '📦').iconId).toBe('kb:rambutan');
    expect(resolveItemVisual('Kumquat', '📦').iconId).toBe('kb:kumquat');
    expect(resolveItemVisual('Yuzu', '📦').iconId).toBe('kb:yuzu');
    expect(resolveItemVisual('Durian', '📦').iconId).toBe('kb:durian');
    expect(resolveItemVisual('Okra', '📦').iconId).toBe('kb:okra');
    expect(resolveItemVisual('Maniok', '📦').iconId).toBe('kb:maniok');
    expect(resolveItemVisual('Lotuswurzel', '📦').iconId).toBe('kb:lotuswurzel');
    expect(resolveItemVisual('Edamame', '📦').iconId).toBe('kb:edamame');
    expect(resolveItemVisual('Kurkumawurzel', '📦').iconId).toBe('kb:kurkuma');
    expect(resolveItemVisual('Zitronengras', '📦').iconId).toBe('kb:zitronengras');
    expect(resolveItemVisual('Shiitake', '📦').iconId).toBe('kb:shiitake');
    expect(resolveItemVisual('Austernpilze', '📦').iconId).toBe('kb:austernpilze');
    expect(resolveItemVisual('Enoki-Pilze', '📦').iconId).toBe('kb:enoki');
    expect(resolveItemVisual('Ramen', '📦').iconId).toBe('kb:ramen');
    expect(resolveItemVisual('Nori', '📦').iconId).toBe('kb:nori');
    expect(resolveItemVisual('Miso-Paste', '📦').iconId).toBe('kb:miso');
    expect(resolveItemVisual('Wasabi', '📦').iconId).toBe('kb:wasabi');
    expect(resolveItemVisual('Taco-Shells', '📦').iconId).toBe('kb:taco-shells');
    expect(resolveItemVisual('Naan-Brot', '📦').iconId).toBe('kb:naan');
    expect(resolveItemVisual('Falafel', '📦').iconId).toBe('kb:falafel');
    expect(resolveItemVisual('Obazda', '📦').iconId).toBe('kb:obazda');
    expect(guessCategoryForItem('Drachenfrucht')).toBe('produce');
    expect(guessCategoryForItem('Pak Choi')).toBe('produce');
  });

  it('migriert alte fe:/ff:/fi:-IDs nahtlos auf die neuen kb:-Korbly-Icons', () => {
    expect(getIconEntry('fi:cauliflower')?.id).toBe('kb:blumenkohl');
    expect(getIconEntry('fe:brown-mushroom')?.id).toBe('kb:champignon-braun');
    expect(getIconEntry('ff:zucchini')?.id).toBe('kb:zucchini');
    expect(getIconEntry('fi:bev-oat-milk')?.id).toBe('kb:hafermilch');
    expect(getIconEntry('fi:feta')?.id).toBe('kb:feta');

    expect(resolveItemIcon('Spezialprodukt', '📦', { spezialprodukt: '⭐' })).toBe('⭐');
    expect(resolveItemVisual('Spezialprodukt', '📦', { spezialprodukt: 'fi:cauliflower' })).toEqual({
      icon: '🥦',
      iconId: 'kb:blumenkohl',
    });
  });

  it('nutzt niemals den roten Fliegenpilz für Champignons/Speisepilze und enthält exakt 404 gültige Atlas-Icons', () => {
    for (const name of ['Champignon', 'Champignons', 'Braune Champignons', 'Pilz', 'Pilze']) {
      const res = resolveItemVisual(name, '📦');
      expect(res.icon).not.toBe('🍄');
      expect(res.iconId).toBe('kb:champignon-braun');
    }
    expect(resolveItemVisual('Weiße Champignons', '📦').iconId).toBe('kb:champignon-weiss');
    expect(resolveItemVisual('Pfifferlinge', '📦').iconId).toBe('kb:pfifferlinge');
    expect(resolveItemVisual('Steinpilz', '📦').iconId).toBe('kb:steinpilz');
    expect(resolveItemVisual('Fliegenpilz', '📦').icon).toBe('🍄');

    expect(ICON_REGISTRY.length).toBe(404);
    for (const entry of ICON_REGISTRY) {
      expect(entry.id.startsWith('kb:')).toBe(true);
      expect(entry.atlas).toBeGreaterThanOrEqual(0);
      expect(entry.atlas).toBeLessThanOrEqual(4);
      expect(entry.col).toBeGreaterThanOrEqual(0);
      expect(entry.col).toBeLessThanOrEqual(9);
      expect(entry.row).toBeGreaterThanOrEqual(0);
      expect(entry.row).toBeLessThanOrEqual(9);
      expect(entry.label.length).toBeGreaterThan(0);
    }

    const mushroomResults = searchIcons('pilz');
    expect(mushroomResults.length).toBeGreaterThanOrEqual(5);
    expect(mushroomResults.map((r) => r.id)).toContain('kb:champignon-braun');
    expect(mushroomResults.map((r) => r.id)).toContain('kb:pfifferlinge');
    expect(searchIcons('drachenfrucht').map((r) => r.id)).toContain('kb:drachenfrucht');
  });

  it('404-Symbol-Selbsttest: jedes Korbly-Icon-Label löst exakt auf sich selbst auf', () => {
    const mismatches: string[] = [];
    for (const entry of ICON_REGISTRY) {
      // Split composite labels like "Lauch / Porree" and test primary label
      const primary = entry.label.split(' / ')[0].trim();
      const res = resolveItemVisual(primary, '📦');
      if (res.iconId !== entry.id) {
        mismatches.push(`${primary} -> got ${res.iconId ?? 'undefined'}, expected ${entry.id}`);
      }
    }
    expect(mismatches).toEqual([]);
  });

  it('Sonderfälle & Komposita aus realen Einkaufslisten (Gewürzgurken, Mini-Tomaten, Brotaufstrich, Käsewürfel, Eiweißbrötchen)', () => {
    expect(resolveItemVisual('Gewürzgurken', '📦').iconId).toBe('kb:gewuerzgurken');
    expect(resolveItemVisual('Essiggurken', '📦').iconId).toBe('kb:gewuerzgurken');
    expect(resolveItemVisual('Essigreiniger', '📦').iconId).toBe('kb:allzweckreiniger');
    expect(resolveItemVisual('Cornichons', '📦').iconId).toBe('kb:gewuerzgurken');
    expect(resolveItemVisual('Mini-Tomaten', '📦').iconId).toBe('kb:kirschtomaten');
    expect(resolveItemVisual('Minitomaten', '📦').iconId).toBe('kb:kirschtomaten');
    expect(resolveItemVisual('Datteltomaten', '📦').iconId).toBe('kb:kirschtomaten');
    expect(resolveItemVisual('Snacktomaten', '📦').iconId).toBe('kb:kirschtomaten');
    expect(resolveItemVisual('Brotaufstrich', '📦').iconId).toBe('kb:frischkaese');
    expect(resolveItemVisual('Käsewürfel', '📦').iconId).toBe('kb:feta');
    expect(resolveItemVisual('Eiweißbrötchen', '📦').iconId).toBe('kb:koernerbroetchen');
    expect(resolveItemVisual('Sahnejoghurt', '📦').iconId).toBe('kb:griechischer-joghurt');
    expect(resolveItemVisual('Sahnesteif', '📦').iconId).toBe('kb:backpulver');
    expect(resolveItemVisual('Rote Linsen', '📦').iconId).toBe('kb:linsen');
    expect(resolveItemVisual('Tomatenmark', '📦').iconId).toBe('kb:tomatenmark');
    expect(resolveItemVisual('Passierte Tomaten', '📦').iconId).toBe('kb:passierte-tomaten');
  });

  it('Vollständiger Produktkatalog-Audit: jeder Artikel im Lidl/Edeka-Katalog erhält ein gültiges kb:-Symbol', () => {
    const missing: string[] = [];
    for (const item of PRODUCT_CATALOG) {
      const res = resolveItemVisual(item.name, '📦');
      if (!res.iconId || !res.iconId.startsWith('kb:')) {
        missing.push(`${item.name} -> ${res.iconId ?? 'undefined'}`);
      }
    }
    expect(missing).toEqual([]);
  });
});
