/**
 * The Mercado shop. Purchases are reserve-and-pay-at-pickup (no in-app payment):
 *  - `reserve`  → added to the bag, reserved for pickup at the Mercado with a pickup code
 *  - `request`  → one-of-one pieces: a consultation request the artisans follow up on
 *  - `waitlist` → releases that aren't out yet: notify-me list
 *
 * Bottles come from the Proximo portfolio feed (see bottles.ts); merch, goods and bespoke
 * pieces are listed here by hand.
 */
import { bottleBrands, bottlePrices, bottleRecords, isCollectorBottle, type BottleRecord } from './bottles';

export type ShopSection = 'bottles' | 'merch' | 'goods' | 'bespoke';
export type ShopAction = 'reserve' | 'request' | 'waitlist';

export const shopSections: { id: ShopSection; name: string; description: string }[] = [
  { id: 'bottles', name: 'Bottles', description: 'The Proximo portfolio, reserved for pickup' },
  { id: 'merch', name: 'Merch', description: 'Branded apparel & identity' },
  { id: 'goods', name: 'Goods', description: 'Lifestyle & barware' },
  { id: 'bespoke', name: 'Bespoke', description: 'One-of-one & limited editions' },
];

export type ShopProduct = {
  id: string;
  name: string;
  /** Base price in USD; null means it is priced at the Mercado counter. */
  price: number | null;
  /** Per-size prices that override `price` (bottles: 750 ml vs 1.75 L). */
  sizePrices?: Record<string, number>;
  section: ShopSection;
  action: ShopAction;
  /** Art key (theme/images). Bottles use their own cut-out photography instead. */
  image: string;
  description: string;
  story?: string;
  limit: number;
  sizes?: string[];
  badge?: 'Limited' | 'One of one' | 'Coming soon' | 'Gift set';
  bottle?: BottleRecord;
};

const handmade: ShopProduct[] = [
  { id: 'merch-tee', name: 'Tequila Town Tee', price: 35, section: 'merch', action: 'reserve', image: 'expAgaveReflection', description: 'Heavyweight festival tee with the stencil wordmark.', limit: 4, sizes: ['S', 'M', 'L', 'XL'] },
  { id: 'merch-hoodie', name: 'Festival Hoodie', price: 65, section: 'merch', action: 'reserve', image: 'expLaCava', description: 'Brushed-fleece hoodie with an embroidered logo.', limit: 2, sizes: ['S', 'M', 'L', 'XL'] },
  { id: 'merch-cap', name: 'Agave Cap', price: 30, section: 'merch', action: 'reserve', image: 'expEspirituTrain', description: 'Adjustable snapback with a woven patch.', limit: 3 },
  { id: 'merch-tank', name: 'Festival Tank', price: 28, section: 'merch', action: 'reserve', image: 'expLaRojena', description: 'Lightweight tank for long days in the sun.', limit: 3, sizes: ['S', 'M', 'L', 'XL'] },
  { id: 'goods-caballitos', name: 'Caballito Set', price: 45, section: 'goods', action: 'reserve', image: 'expCristalinoCantina', description: 'Four traditional caballito glasses.', limit: 2 },
  { id: 'goods-tote', name: 'Agave Tote', price: 25, section: 'goods', action: 'reserve', image: 'expMercado', description: 'Heavy canvas tote with an agave print.', limit: 3 },
  { id: 'goods-poster', name: 'Festival Poster', price: 20, section: 'goods', action: 'reserve', image: 'posterFestival', description: 'Limited-edition 18 by 24 inch art print.', limit: 2, badge: 'Limited' },
  { id: 'goods-jigger', name: 'Copper Jigger', price: 38, section: 'goods', action: 'reserve', image: 'expBotanas', description: 'Dual-sided jigger in a copper finish.', limit: 2 },
  { id: 'goods-salt', name: 'Salt Shot Glasses', price: 32, section: 'goods', action: 'reserve', image: 'expPaletteDecoder', description: 'Set of four pink Himalayan salt shooters.', limit: 2 },
  {
    id: 'bespoke-jacket',
    name: 'Hand-Painted Agave Jacket',
    price: 450,
    section: 'bespoke',
    action: 'request',
    image: 'expBarrelGallery',
    description: 'One-of-a-kind denim jacket with hand-painted agave art.',
    story: 'Each jacket is painted by Jalisco artists over 40+ hours. No two pieces are alike. Wearable art celebrating the heritage of tequila making.',
    limit: 1,
    badge: 'One of one',
  },
  {
    id: 'bespoke-folio',
    name: 'Artisan Leather Folio',
    price: 320,
    section: 'bespoke',
    action: 'request',
    image: 'expLazarosHacienda',
    description: 'Hand-tooled leather folio with agave embossing.',
    story: 'Crafted by master leatherworkers using techniques passed down through generations, with aged brass hardware. Limited to 25 pieces.',
    limit: 1,
    badge: 'Limited',
  },
  {
    id: 'bespoke-still',
    name: "Collector's Copper Still",
    price: 1200,
    section: 'bespoke',
    action: 'request',
    image: 'expLaCava',
    description: 'Museum-quality 1:8 copper alembic still.',
    story: 'Handmade by third-generation coppersmiths from Tequila, Jalisco. A conversation piece and a testament to the craft.',
    limit: 1,
    badge: 'Limited',
  },
];

const bottleProduct = (b: BottleRecord): ShopProduct => {
  const prices = bottlePrices[b.id] ?? {};
  const sizePrices = Object.fromEntries(b.sizes.filter((s) => typeof prices[s.label] === 'number').map((s) => [s.label, prices[s.label]]));
  return {
    id: b.id,
    name: b.name,
    price: null,
    ...(Object.keys(sizePrices).length ? { sizePrices } : {}),
    section: 'bottles',
    action: 'reserve',
    image: 'bottle',
    description: b.tagline,
    ...(b.story ? { story: b.story } : {}),
    limit: b.gift || isCollectorBottle(b) ? 2 : 6,
    sizes: b.sizes.map((s) => s.label),
    ...(b.limited ? { badge: 'Limited' as const } : b.gift ? { badge: 'Gift set' as const } : {}),
    bottle: b,
  };
};

export const bottleProducts: ShopProduct[] = bottleRecords.map(bottleProduct);
export const shopProducts: ShopProduct[] = [...bottleProducts, ...handmade];

const byId = new Map(shopProducts.map((p) => [p.id, p]));
export const productById = (id: string) => byId.get(id);

/** Name with the brand for bottles ("Maestro Dobel Blanco"), as receipts and the counter need it. */
export const fullProductName = (p: ShopProduct) => (p.bottle ? `${bottleBrands[p.bottle.brand].name} ${p.name}` : p.name);

/** What one unit costs in the chosen size, or null when it is priced at pickup. */
export const priceFor = (p: ShopProduct, size?: string | null): number | null => (size && p.sizePrices?.[size] !== undefined ? p.sizePrices[size] : p.price);

/** Lowest known price across sizes, for "from $X" on cards. */
export function fromPrice(p: ShopProduct): number | null {
  const all = [p.price, ...Object.values(p.sizePrices ?? {})].filter((n): n is number => typeof n === 'number');
  return all.length ? Math.min(...all) : null;
}
