import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { BadgeCheck, Gift, MapPin, ShoppingBag, Sparkles } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, interpolate, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { bottleBrands, defaultBottleSize } from '@shared/content/bottles';
import { fullProductName, priceFor, type ShopProduct } from '@shared/content/shop';

import { Button } from '@/components/ui/button';
import { PrintCard } from '@/components/ui/card';
import { Chip, Tag } from '@/components/ui/chip';
import { IconButton } from '@/components/ui/icon-button';
import { PaperBackground, TopBar } from '@/components/ui/screen';
import { SectionHeader } from '@/components/ui/section';
import { Stepper } from '@/components/ui/stepper';
import { Text } from '@/components/ui/text';
import { toast } from '@/components/ui/toast';
import { usePrefs } from '@/state/prefs';
import { colors, fonts, gutter, radii } from '@/theme/tokens';

import { BottleArt, bottleLook } from './bottle-art';
import { abvLabel, money } from './bottle-card';

const HERO = 480;

export function BottleDetail({ product }: { product: ShopProduct }) {
  const b = product.bottle!;
  const brand = bottleBrands[b.brand];
  const insets = useSafeAreaInsets();
  const addToBag = usePrefs((s) => s.addToBag);
  const bagCount = usePrefs((s) => s.bag.reduce((n, l) => n + l.qty, 0));
  const [size, setSize] = useState(() => defaultBottleSize(b));
  const [qty, setQty] = useState(1);
  const unit = priceFor(product, size);
  const look = bottleLook[b.category];

  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.set(e.contentOffset.y);
  });
  const heroStyle = useAnimatedStyle(() => {
    const y = scrollY.get();
    return { transform: [{ translateY: y < 0 ? y / 2 : y * 0.45 }, { scale: y < 0 ? 1 + -y / HERO : interpolate(y, [0, HERO], [1, 1.06], 'clamp') }] };
  });

  const add = () => {
    addToBag({ productId: product.id, qty, size }, product.limit);
    toast.success('Added to your bag', `${fullProductName(product)}, ${size}, quantity ${qty}`);
  };

  const specs = [
    { label: 'Strength', value: abvLabel(b.abv) ?? 'n/a' },
    b.proof ? { label: 'Proof', value: String(b.proof) } : null,
    { label: 'Style', value: b.type },
    b.origin ? { label: 'Origin', value: b.origin === 'United States' ? 'USA' : b.origin } : null,
  ].filter((s): s is { label: string; value: string } => !!s);

  return (
    <View style={{ flex: 1 }}>
      <PaperBackground />
      <TopBar
        title={product.name}
        tone="glass"
        scrollY={scrollY}
        threshold={HERO - 120}
        right={<IconButton icon={ShoppingBag} tone="glass" label={`Bag, ${bagCount} items`} badge={bagCount} onPress={() => router.push('/shop/bag')} />}
      />
      <Animated.ScrollView onScroll={onScroll} scrollEventThrottle={16} contentContainerStyle={{ paddingBottom: insets.bottom + 48 }} showsVerticalScrollIndicator={false}>
        <View style={{ height: HERO, overflow: 'hidden' }}>
          <Animated.View style={[StyleSheet.absoluteFill, heroStyle]}>
            <BottleArt bottle={b} size={size} style={StyleSheet.absoluteFill} inset={{ top: insets.top + 78, bottom: 62, side: 48 }} priority="high" transition={260} />
          </Animated.View>
          <LinearGradient colors={['rgba(18,14,12,0.28)', 'rgba(18,14,12,0)']} style={[StyleSheet.absoluteFill, { bottom: HERO - insets.top - 90 }]} />
          <LinearGradient colors={['rgba(243,233,210,0)', colors.paper]} style={[StyleSheet.absoluteFill, { top: HERO - 70 }]} />
        </View>

        <View style={styles.body}>
          <Animated.View entering={FadeInDown.springify()} style={{ gap: 8 }}>
            <Text variant="label" color={colors.terracotta}>
              {brand.full}
            </Text>
            <Text style={styles.name} accessibilityRole="header">
              {product.name}
            </Text>
            <View style={styles.tags}>
              <Tag label={b.type} color={look.dark ? colors.ink : look.bg[1]} textColor={look.dark ? colors.paper : colors.ink} />
              {b.limited ? <Tag label="Limited edition" icon={Sparkles} color={colors.sun} /> : null}
              {b.gift ? <Tag label="Gift set" icon={Gift} color={colors.blush} /> : null}
            </View>
            <View style={styles.priceRow}>
              {unit !== null ? (
                <Text style={styles.price}>{money(unit)}</Text>
              ) : (
                <Text style={styles.pricePending}>Price at pickup</Text>
              )}
              <Text variant="small">{size}</Text>
            </View>
          </Animated.View>

          <Text style={styles.tagline}>{b.tagline}</Text>

          <PrintCard offset={3} background={colors.card} contentStyle={styles.specs}>
            {specs.map((s, i) => (
              <View key={s.label} style={[styles.spec, i > 0 && styles.specDivider]}>
                <Text variant="label" style={{ fontSize: 9.5 }} numberOfLines={1}>
                  {s.label}
                </Text>
                <Text style={styles.specValue} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.8}>
                  {s.value}
                </Text>
              </View>
            ))}
          </PrintCard>

          {product.sizes && product.sizes.length > 1 ? (
            <View style={{ gap: 10 }}>
              <Text variant="label">Size</Text>
              <View style={styles.sizes}>
                {product.sizes.map((s) => (
                  <Chip key={s} label={s} selected={size === s} onPress={() => setSize(s)} />
                ))}
              </View>
            </View>
          ) : null}

          <View style={styles.buyRow}>
            <View style={{ gap: 6 }}>
              <Text variant="label">Quantity</Text>
              <Stepper value={qty} max={product.limit} onChange={setQty} label="Quantity" />
            </View>
            <Text variant="small" style={{ flex: 1, textAlign: 'right' }}>
              Limit {product.limit} per guest
            </Text>
          </View>
          <Button label={unit !== null ? `Add to bag · ${money(unit * qty)}` : 'Add to bag'} icon={ShoppingBag} onPress={add} full />
          <View style={styles.pickupNote}>
            <MapPin size={16} color={colors.terracotta} />
            <Text variant="small" style={{ flex: 1 }}>
              Reserve now, then pay and collect at the Mercado (Zone 11). Bring a valid ID: bottles are for guests 21 and over.
            </Text>
          </View>

          {b.tasting?.length ? (
            <View style={{ gap: 12 }}>
              <SectionHeader kicker="In the glass" title="Tasting notes" />
              <PrintCard offset={3} background={colors.cardWarm} contentStyle={{ paddingVertical: 4 }}>
                {b.tasting.map(([label, text], i) => (
                  <View key={label + i} style={[styles.noteRow, i > 0 && styles.noteDivider]}>
                    <Text variant="label" color={colors.terracotta} style={styles.noteLabel}>
                      {label}
                    </Text>
                    <Text variant="body" style={{ flex: 1 }}>
                      {text}
                    </Text>
                  </View>
                ))}
              </PrintCard>
            </View>
          ) : null}

          {b.story ? (
            <View style={{ gap: 10 }}>
              <SectionHeader kicker="The story" title={`About this ${b.category === 'cocktails' ? 'cocktail' : b.category === 'mixers' ? 'mixer' : 'bottle'}`} />
              {b.story.split('\n').map((para, i) => (
                <Text key={i} variant="body" style={{ fontSize: 16, lineHeight: 25 }}>
                  {para}
                </Text>
              ))}
            </View>
          ) : null}

          {b.highlights?.length ? (
            <View style={{ gap: 10 }}>
              <SectionHeader kicker="Good to know" title="Highlights" />
              {b.highlights.map((h, i) => (
                <View key={i} style={styles.highlight}>
                  <BadgeCheck size={18} color={colors.agave} style={{ marginTop: 2 }} />
                  <Text variant="body" style={{ flex: 1 }}>
                    {h}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}

          {b.about ? (
            <PrintCard offset={4} background={colors.night} shadowColor={colors.terracotta} borderColor={colors.night} contentStyle={{ padding: 18, gap: 6 }}>
              <Text variant="label" color={colors.sun}>
                The house
              </Text>
              <Text style={styles.house}>{brand.full}</Text>
              <Text variant="body" color="rgba(243,233,210,0.82)">
                {b.about}
              </Text>
            </PrintCard>
          ) : null}

          {b.legal ? (
            <Text variant="small" style={styles.legal}>
              {b.legal}
            </Text>
          ) : null}
        </View>
      </Animated.ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: gutter, gap: 20, marginTop: -18 },
  name: { fontFamily: fonts.serifBlack, fontSize: 32, lineHeight: 36, color: colors.ink },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 10, marginTop: 2 },
  price: { fontFamily: fonts.serifBlack, fontSize: 28, color: colors.terracotta },
  pricePending: { fontFamily: fonts.serifItalic, fontSize: 20, color: colors.terracotta },
  tagline: { fontFamily: fonts.serifRegular, fontSize: 18, lineHeight: 27, color: colors.inkSoft },
  specs: { flexDirection: 'row', paddingVertical: 12 },
  spec: { flex: 1, alignItems: 'center', gap: 4, paddingHorizontal: 6 },
  specDivider: { borderLeftWidth: 1, borderColor: colors.inkFaint },
  specValue: { fontFamily: fonts.serif, fontSize: 15, lineHeight: 19, color: colors.ink, textAlign: 'center' },
  sizes: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  buyRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  pickupNote: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', padding: 12, borderRadius: radii.md, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.inkMuted },
  noteRow: { flexDirection: 'row', gap: 14, paddingHorizontal: 14, paddingVertical: 12 },
  noteDivider: { borderTopWidth: 1, borderColor: colors.inkFaint },
  noteLabel: { width: 62, marginTop: 4 },
  highlight: { flexDirection: 'row', gap: 10 },
  house: { fontFamily: fonts.serifBlack, fontSize: 22, lineHeight: 27, color: colors.paper },
  legal: { fontSize: 11.5, lineHeight: 16, marginTop: 4 },
});
