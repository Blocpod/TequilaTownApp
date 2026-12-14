import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Package, ShoppingBag } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { FlatList, Platform, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { bottleBrandOrder, isCollectorBottle, matchBottles, type BottleBrandId, type BottleFilter } from '@shared/content/bottles';
import { bottleProducts, fromPrice, shopProducts, shopSections, type ShopProduct, type ShopSection } from '@shared/content/shop';

import { PressCard, PrintCard } from '@/components/ui/card';
import { Chip, Tag } from '@/components/ui/chip';
import { IconButton } from '@/components/ui/icon-button';
import { PaperBackground, TopBar } from '@/components/ui/screen';
import { EmptyState } from '@/components/ui/states';
import { Text } from '@/components/ui/text';
import { BottleCard, money } from '@/features/shop/bottle-card';
import { BottleSearch, BrandRail, CollectorShelf, ShelfChips } from '@/features/shop/bottle-shelf';
import { usePrefs } from '@/state/prefs';
import { useIsSignedIn } from '@/state/session';
import { art, artFor } from '@/theme/art';
import { colors, fonts, gutter, radii } from '@/theme/tokens';

const GAP = 14;
/** Top-shelf carousel: extra añejos first, then private casks, dealt out one house at a time. */
const collectorPicks = (() => {
  const picks = bottleProducts.filter((p) => isCollectorBottle(p.bottle!)).sort((a, b) => Number(a.bottle!.category !== 'extra-anejo') - Number(b.bottle!.category !== 'extra-anejo'));
  const byBrand = bottleBrandOrder.map((id) => picks.filter((p) => p.bottle!.brand === id));
  const dealt: ShopProduct[] = [];
  while (byBrand.some((q) => q.length)) for (const q of byBrand) if (q.length) dealt.push(q.shift()!);
  return dealt;
})();
const brandCounts = Object.fromEntries(bottleBrandOrder.map((id) => [id, bottleProducts.filter((p) => p.bottle!.brand === id).length])) as Record<BottleBrandId, number>;

export default function Shop() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const signedIn = useIsSignedIn();
  const bagCount = usePrefs((s) => s.bag.reduce((n, b) => n + b.qty, 0));
  const [section, setSection] = useState<ShopSection>('bottles');
  const [query, setQuery] = useState('');
  const [brand, setBrand] = useState<BottleBrandId | null>(null);
  const [filter, setFilter] = useState<BottleFilter>('all');
  const cell = Math.floor((Math.min(width, 720) - gutter * 2 - GAP) / 2);
  const bottles = section === 'bottles';
  const browsing = bottles && !query.trim() && !brand && filter === 'all';

  const products = useMemo(
    () => (bottles ? matchBottles(bottleProducts, { query, brand, filter }) : shopProducts.filter((p) => p.section === section)),
    [bottles, query, brand, filter, section],
  );
  const meta = shopSections.find((s) => s.id === section)!;
  const resetFilters = () => {
    setQuery('');
    setBrand(null);
    setFilter('all');
  };

  const header = (
    <View>
      <View style={{ height: 330 }}>
        <Image source={art.shopHero.source} placeholder={{ blurhash: art.shopHero.blurhash! }} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="center" />
        <LinearGradient colors={['rgba(18,14,12,0.5)', 'rgba(18,14,12,0.1)', colors.paper]} locations={[0, 0.5, 1]} style={StyleSheet.absoluteFill} />
        <View style={styles.heroText}>
          <Text variant="lede" color={colors.terracotta}>
            Shop, sip & savor
          </Text>
          <Text variant="hero">EL MERCADO</Text>
        </View>
      </View>

      <View style={{ paddingHorizontal: gutter, gap: 16, paddingBottom: 18 }}>
        <PrintCard background={colors.sun} offset={3} contentStyle={styles.strip}>
          <ShoppingBag size={20} color={colors.ink} />
          <Text variant="small" color={colors.ink} style={{ flex: 1, fontFamily: fonts.sansSemiBold }}>
            Reserve in the app, then pay & pick up at the Mercado (Zone 11). No lines, no sell-outs.
          </Text>
        </PrintCard>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: gutter }} style={{ marginHorizontal: -gutter }}>
          {shopSections.map((s) => (
            <Chip key={s.id} label={s.id === 'bottles' ? `Bottles · ${bottleProducts.length}` : s.name} selected={section === s.id} onPress={() => setSection(s.id)} />
          ))}
        </ScrollView>

        {bottles ? (
          <>
            <View style={{ gap: 4 }}>
              <Text variant="title">THE BOTTLE SHOP</Text>
              <Text variant="lede">Five tequila houses, one counter. Reserve any bottle now and collect it at the Mercado.</Text>
            </View>
            <BottleSearch value={query} onChange={setQuery} count={bottleProducts.length} />
            <BrandRail value={brand} onChange={setBrand} counts={brandCounts} />
            {browsing ? <CollectorShelf items={collectorPicks} /> : null}
            <ShelfChips value={filter} onChange={setFilter} />
            <View style={styles.resultRow}>
              <Text variant="label" color={colors.inkSoft}>
                {products.length === 1 ? '1 bottle' : `${products.length} bottles`}
              </Text>
              {!browsing ? <Chip label="Clear all" onPress={resetFilters} style={styles.clearChip} /> : null}
            </View>
          </>
        ) : (
          <Text variant="lede">{meta.description}</Text>
        )}
      </View>
    </View>
  );

  return (
    <View style={{ flex: 1 }}>
      <PaperBackground />
      <TopBar
        tone="glass"
        title="El Mercado"
        right={
          <>
            {signedIn ? <IconButton icon={Package} tone="glass" label="My reservations" onPress={() => router.push('/shop/orders')} /> : null}
            <IconButton icon={ShoppingBag} tone="glass" label={`Bag, ${bagCount} items`} badge={bagCount} onPress={() => router.push('/shop/bag')} />
          </>
        }
      />
      <FlatList
        data={products}
        keyExtractor={(p) => p.id}
        numColumns={2}
        ListHeaderComponent={header}
        columnWrapperStyle={styles.row}
        ItemSeparatorComponent={RowGap}
        contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        initialNumToRender={6}
        maxToRenderPerBatch={8}
        windowSize={7}
        removeClippedSubviews={Platform.OS === 'android'}
        ListEmptyComponent={
          <Animated.View entering={FadeIn} style={{ paddingHorizontal: gutter }}>
            <EmptyState art="tileShop" title="Nothing on that shelf" message="No bottles match. Try another brand, style or search." action={{ label: 'Show every bottle', onPress: resetFilters }} />
          </Animated.View>
        }
        renderItem={({ item, index }) => (
          <Animated.View entering={index < 6 ? FadeInDown.delay(index * 50).springify() : FadeIn.duration(220)}>
            {item.bottle ? <BottleCard product={item} width={cell} /> : <ProductCard product={item} width={cell} />}
          </Animated.View>
        )}
      />
    </View>
  );
}

const RowGap = () => <View style={{ height: GAP }} />;

function ProductCard({ product: p, width }: { product: ShopProduct; width: number }) {
  const price = fromPrice(p);
  return (
    <PressCard onPress={() => router.push({ pathname: '/shop/[id]', params: { id: p.id } })} accessibilityLabel={`${p.name}${price !== null ? `, ${money(price)}` : ''}`} style={{ width }} radius={radii.md}>
      <View style={{ height: width }}>
        <Image source={artFor(p.image).source} style={StyleSheet.absoluteFill} contentFit="cover" />
        {p.badge ? <Tag label={p.badge} color={p.badge === 'Coming soon' ? colors.cristal : colors.blush} style={{ position: 'absolute', top: 8, left: 8 }} /> : null}
      </View>
      <View style={styles.cellBody}>
        <Text variant="bodyStrong" numberOfLines={1}>
          {p.name}
        </Text>
        <Text style={styles.price}>{price !== null ? money(price) : 'Price at pickup'}</Text>
      </View>
    </PressCard>
  );
}

const styles = StyleSheet.create({
  heroText: { position: 'absolute', left: gutter, right: gutter, bottom: 18 },
  strip: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  row: { gap: GAP, paddingHorizontal: gutter },
  resultRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 32 },
  clearChip: { height: 32, paddingHorizontal: 12 },
  cellBody: { padding: 10, gap: 2, borderTopWidth: 1.5, borderColor: colors.ink },
  price: { fontFamily: fonts.serifBlack, fontSize: 17, color: colors.terracotta },
});
