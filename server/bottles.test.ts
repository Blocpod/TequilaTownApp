import { describe, expect, it } from 'vitest';
import { bottleBrands, bottleFilters, bottleRecords, defaultBottleSize, isCollectorBottle, matchBottles } from '../shared/content/bottles';
import { bottleProducts, fromPrice, priceFor, productById, shopProducts, type ShopProduct } from '../shared/content/shop';

describe('bottle catalog', () => {
  it('imports the whole Proximo portfolio with unique ids and sizes', () => {
    expect(bottleRecords.length).toBe(153);
    expect(new Set(shopProducts.map((p) => p.id)).size).toBe(shopProducts.length);
    for (const b of bottleRecords) {
      expect(b.sizes.length, b.id).toBeGreaterThan(0);
      expect(new Set(b.sizes.map((s) => s.label)).size, b.id).toBe(b.sizes.length);
      expect(bottleBrands[b.brand], b.id).toBeDefined();
      expect(bottleFilters.some((f) => f.id === b.category), b.id).toBe(true);
      for (const url of [b.image, ...b.sizes.map((s) => s.image).filter(Boolean)]) expect(url, b.id).toMatch(/^https:\/\/images\.salsify\.com\/image\/upload\/[\w\-/]+\.(png|jpg)$/);
    }
  });

  it('keeps feed artifacts and dashes out of the copy', () => {
    for (const b of bottleRecords) {
      const copy = [b.name, b.type, b.tagline, b.story, b.about, b.legal, ...(b.highlights ?? []), ...(b.tasting ?? []).flat()].filter(Boolean).join('\n');
      expect(copy, b.id).not.toMatch(/[—–]|--|\?|[®™]|�|¤/);
    }
    expect(productById('1800-tequila-anejo')?.name).toBe('Tequila Añejo');
  });

  it('turns every record into a reservable product with its sizes', () => {
    const p = productById('cuervo-especial-gold')!;
    expect(p.section).toBe('bottles');
    expect(p.action).toBe('reserve');
    expect(p.sizes).toContain('750 ml');
    expect(p.sizes).toContain('10 × 50 ml');
    expect(defaultBottleSize(p.bottle!)).toBe('750 ml');
    expect(bottleProducts.every((b) => b.limit >= 1 && b.price === null)).toBe(true);
    const collector = productById('dobel-50-extra-anejo-1968')!;
    expect(isCollectorBottle(collector.bottle!)).toBe(true);
    expect(collector.limit).toBe(2);
  });

  it('searches accent-insensitively and filters by brand and shelf', () => {
    const anejo = matchBottles(bottleProducts, { query: 'anejo' });
    expect(anejo.length).toBeGreaterThan(20);
    expect(anejo.every((p) => /añejo/i.test(`${p.name} ${p.bottle!.type} ${p.bottle!.keywords} ${p.bottle!.tagline}`) || /anejo/.test(p.bottle!.category))).toBe(true);
    expect(matchBottles(bottleProducts, { query: 'paloma cans' }).map((p) => p.id)).toContain('cuervo-sparkling-paloma');
    expect(matchBottles(bottleProducts, { brand: 'dobel' }).every((p) => p.bottle!.brand === 'dobel')).toBe(true);
    const gifts = matchBottles(bottleProducts, { filter: 'gifts' });
    expect(gifts.length).toBeGreaterThan(10);
    expect(gifts.every((p) => p.bottle!.gift)).toBe(true);
    expect(matchBottles(bottleProducts, { filter: 'reposado', brand: '1800' }).every((p) => p.bottle!.category === 'reposado' && p.bottle!.brand === '1800')).toBe(true);
    expect(matchBottles(bottleProducts, { query: 'zzzz' })).toEqual([]);
  });

  it('prices by size, falling back to the base price', () => {
    const p: ShopProduct = { ...productById('1800-tequila-blanco')!, sizePrices: { '750 ml': 34, '1.75 L': 58 } };
    expect(priceFor(p, '750 ml')).toBe(34);
    expect(priceFor(p, '1 L')).toBeNull();
    expect(fromPrice(p)).toBe(34);
    expect(fromPrice(productById('1800-tequila-blanco')!)).toBeNull();
    expect(priceFor(productById('merch-tee')!, 'M')).toBe(35);
  });
});
