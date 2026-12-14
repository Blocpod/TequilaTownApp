/**
 * The Mercado bottle shop: the Proximo portfolio, imported from the supplier feed by
 * scripts/import-bottles.mjs into bottles.generated.ts. This module adds the vocabulary
 * (brands, categories, filters) and turns records into reservable shop products.
 */
import { bottlePrices } from './bottle-prices';
import { bottleRecords } from './bottles.generated';

export type BottleBrandId = 'reserva' | 'dobel' | '1800' | 'centenario' | 'cuervo';
export type BottleCategory = 'blanco' | 'reposado' | 'anejo' | 'extra-anejo' | 'cristalino' | 'gold' | 'flavored' | 'cocktails' | 'mixers';

export type BottleRecord = {
  id: string;
  name: string;
  brand: BottleBrandId;
  category: BottleCategory;
  /** Shelf label: "Reposado", "Cristalino Extra Añejo", "Ready to drink" ... */
  type: string;
  abv: number | null;
  proof: number | null;
  origin: string | null;
  gift?: boolean;
  limited?: boolean;
  /** Front-of-bottle cut-out on a transparent background. */
  image: string;
  /** Size options; an image only where that size looks different from the main one. */
  sizes: { label: string; image?: string }[];
  tagline: string;
  story?: string;
  tasting?: (readonly [string, string])[];
  highlights?: string[];
  about?: string;
  legal?: string;
  keywords?: string;
};

export const bottleBrands: Record<BottleBrandId, { name: string; full: string; since: string }> = {
  reserva: { name: 'Reserva de la Familia', full: 'Reserva de la Familia by Jose Cuervo', since: 'The family reserve' },
  dobel: { name: 'Maestro Dobel', full: 'Maestro Dobel', since: 'Creators of cristalino' },
  '1800': { name: '1800', full: '1800 Tequila', since: 'Since the year 1800' },
  centenario: { name: 'Gran Centenario', full: 'Gran Centenario', since: 'Est. 1857' },
  cuervo: { name: 'Jose Cuervo', full: 'Jose Cuervo', since: 'Since 1795' },
};
export const bottleBrandOrder: BottleBrandId[] = ['cuervo', '1800', 'dobel', 'centenario', 'reserva'];

export type BottleFilter = 'all' | BottleCategory | 'gifts' | 'limited';
export const bottleFilters: { id: BottleFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'blanco', label: 'Blanco' },
  { id: 'reposado', label: 'Reposado' },
  { id: 'anejo', label: 'Añejo' },
  { id: 'extra-anejo', label: 'Extra Añejo' },
  { id: 'cristalino', label: 'Cristalino' },
  { id: 'gold', label: 'Gold' },
  { id: 'flavored', label: 'Flavored' },
  { id: 'cocktails', label: 'Cocktails' },
  { id: 'mixers', label: 'Mixers' },
  { id: 'gifts', label: 'Gift sets' },
  { id: 'limited', label: 'Limited' },
];

/** Top-shelf pours for the collector's shelf: extra añejos, cristalino extra añejos, private casks. */
export const isCollectorBottle = (b: BottleRecord) => b.category === 'extra-anejo' || /extra añejo/i.test(b.type) || /private cask/i.test(b.name);

/** The size a product page opens on: the 750 ml if there is one, else the first single bottle. */
export const defaultBottleSize = (b: BottleRecord) => (b.sizes.find((s) => s.label === '750 ml') ?? b.sizes.find((s) => !s.label.includes('×')) ?? b.sizes[0]).label;

export const bottleImageFor = (b: BottleRecord, size?: string) => b.sizes.find((s) => s.label === size)?.image ?? b.image;

const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

const haystacks = new Map<string, string>();
const haystack = (b: BottleRecord) => {
  let h = haystacks.get(b.id);
  if (!h) {
    const brand = bottleBrands[b.brand];
    h = fold([b.name, brand.full, b.type, b.category.replace('-', ' '), b.gift ? 'gift set' : '', b.limited ? 'limited edition' : '', b.keywords ?? '', b.sizes.map((s) => s.label).join(' ')].join(' '));
    haystacks.set(b.id, h);
  }
  return h;
};

/** Filter + search (every word must match; accents optional, so "anejo" finds "Añejo"). */
export function matchBottles<T extends { bottle?: BottleRecord }>(items: T[], opts: { query?: string; brand?: BottleBrandId | null; filter?: BottleFilter }): T[] {
  const words = fold(opts.query ?? '')
    .split(/[^a-z0-9%.]+/)
    .filter(Boolean);
  return items.filter(({ bottle: b }) => {
    if (!b) return false;
    if (opts.brand && b.brand !== opts.brand) return false;
    const f = opts.filter ?? 'all';
    if (f === 'gifts' ? !b.gift : f === 'limited' ? !b.limited : f !== 'all' && b.category !== f) return false;
    if (!words.length) return true;
    const h = haystack(b);
    return words.every((w) => h.includes(w));
  });
}

export { bottlePrices, bottleRecords };
