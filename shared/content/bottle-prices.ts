/**
 * Bottle prices in US dollars, by product id and size label.
 *
 * The Proximo feed carries no retail prices, so the Mercado team sets them here. A size
 * without a price shows "Price at pickup" in the app and is rung up at the counter. This
 * file is never touched by scripts/import-bottles.mjs, so re-importing the feed keeps it.
 *
 * Product ids and size labels are in bottles.generated.ts. Example:
 *
 *   '1800-tequila-blanco': { '750 ml': 34, '1.75 L': 58 },
 *   'cuervo-especial-gold': { '50 ml': 3, '750 ml': 22, '10 × 50 ml': 25 },
 */
export const bottlePrices: Record<string, Record<string, number>> = {};
