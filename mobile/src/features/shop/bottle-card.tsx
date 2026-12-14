import { router } from 'expo-router';
import { ArrowUpRight, Gift, Sparkles } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { bottleBrands } from '@shared/content/bottles';
import { fromPrice, type ShopProduct } from '@shared/content/shop';

import { PressCard } from '@/components/ui/card';
import { Tag } from '@/components/ui/chip';
import { Text } from '@/components/ui/text';
import { colors, fonts, radii } from '@/theme/tokens';

import { BottleArt } from './bottle-art';

export const money = (n: number) => `$${n.toLocaleString(undefined, { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;

/** "750 ml", "3 sizes" */
export const sizeSummary = (p: ShopProduct) => {
  const sizes = p.sizes ?? [];
  return sizes.length === 1 ? sizes[0] : `${sizes.length} sizes`;
};

export const abvLabel = (abv: number | null) => (abv === null ? null : abv === 0 ? 'Non-alcoholic' : `${abv}% ABV`);

const openProduct = (id: string) => router.push({ pathname: '/shop/[id]', params: { id } });

/** Grid card for the bottle shop: lit bottle, brand, name, style and price or sizes. */
export function BottleCard({ product, width }: { product: ShopProduct; width: number }) {
  const b = product.bottle!;
  const brand = bottleBrands[b.brand];
  const from = fromPrice(product);
  const multi = (product.sizes?.length ?? 0) > 1;
  const abv = abvLabel(b.abv);
  return (
    <PressCard
      onPress={() => openProduct(product.id)}
      accessibilityLabel={`${brand.name} ${product.name}. ${b.type}${abv ? `, ${abv}` : ''}. ${from !== null ? `${multi ? 'From ' : ''}${money(from)}` : sizeSummary(product)}`}
      style={{ width }}
      radius={radii.md}
      offset={3}
    >
      <BottleArt bottle={b} style={{ height: Math.round(width * 1.24) }} inset={{ top: 18, bottom: 16, side: 14 }} transition={0} />
      {b.limited || b.gift ? (
        <Tag
          label={b.limited ? 'Limited' : 'Gift set'}
          icon={b.limited ? Sparkles : Gift}
          color={b.limited ? colors.sun : colors.blush}
          style={styles.tag}
        />
      ) : null}
      <View style={styles.body}>
        <Text variant="label" numberOfLines={1} color={colors.terracotta} style={styles.brand}>
          {brand.name}
        </Text>
        <Text style={styles.name} numberOfLines={2}>
          {product.name}
        </Text>
        <Text variant="small" numberOfLines={1}>
          {abv ? `${b.type} · ${abv}` : b.type}
        </Text>
        <View style={styles.foot}>
          {from !== null ? (
            <Text style={styles.price} numberOfLines={1}>
              {multi ? <Text style={styles.from}>from </Text> : null}
              {money(from)}
            </Text>
          ) : (
            <Text style={styles.sizes} numberOfLines={1}>
              {sizeSummary(product)}
            </Text>
          )}
          <View style={styles.go}>
            <ArrowUpRight size={14} color={colors.paper} strokeWidth={2.6} />
          </View>
        </View>
      </View>
    </PressCard>
  );
}

const styles = StyleSheet.create({
  tag: { position: 'absolute', top: 8, left: 8 },
  body: { paddingHorizontal: 10, paddingTop: 9, paddingBottom: 10, gap: 2, borderTopWidth: 1.5, borderColor: colors.ink, backgroundColor: colors.card },
  brand: { fontSize: 9.5, letterSpacing: 0.9 },
  name: { fontFamily: fonts.serif, fontSize: 16, lineHeight: 20, color: colors.ink, minHeight: 40 },
  foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6, gap: 6 },
  price: { fontFamily: fonts.serifBlack, fontSize: 17, color: colors.terracotta, flexShrink: 1 },
  from: { fontFamily: fonts.serifItalic, fontSize: 13, color: colors.inkMuted },
  sizes: { fontFamily: fonts.sansSemiBold, fontSize: 13, color: colors.inkSoft, flexShrink: 1 },
  go: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
});
