import { router } from 'expo-router';
import { Search, X } from 'lucide-react-native';
import { useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { bottleBrandOrder, bottleBrands, bottleFilters, type BottleBrandId, type BottleFilter } from '@shared/content/bottles';
import type { ShopProduct } from '@shared/content/shop';

import { PressCard } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { PressableScale } from '@/components/ui/pressable-scale';
import { Text } from '@/components/ui/text';
import { colors, fonts, gutter, radii } from '@/theme/tokens';

import { BottleArt } from './bottle-art';
import { abvLabel } from './bottle-card';

export function BottleSearch({ value, onChange, count }: { value: string; onChange: (q: string) => void; count: number }) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={[styles.search, focused && { borderColor: colors.terracotta, borderWidth: 2 }]}>
      <Search size={18} color={colors.inkMuted} strokeWidth={2.2} />
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={`Search ${count} bottles, brands, flavors`}
        placeholderTextColor={colors.inkMuted}
        selectionColor={colors.terracotta}
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="search"
        clearButtonMode="never"
        maxFontSizeMultiplier={1.3}
        accessibilityLabel="Search bottles"
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={styles.searchInput}
      />
      {value ? (
        <Pressable onPress={() => onChange('')} hitSlop={12} accessibilityRole="button" accessibilityLabel="Clear search" style={styles.clear}>
          <X size={14} color={colors.paper} strokeWidth={2.8} />
        </Pressable>
      ) : null}
    </View>
  );
}

/** House tiles: tap one to shop a single brand, tap again for everything. */
export function BrandRail({ value, onChange, counts }: { value: BottleBrandId | null; onChange: (b: BottleBrandId | null) => void; counts: Record<BottleBrandId, number> }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail} style={styles.bleed}>
      {bottleBrandOrder.map((id) => {
        const on = value === id;
        const brand = bottleBrands[id];
        return (
          <PressableScale
            key={id}
            onPress={() => onChange(on ? null : id)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            accessibilityLabel={`${brand.full}, ${counts[id]} bottles`}
            style={[styles.brandTile, on && styles.brandTileOn]}
          >
            <Text style={[styles.brandName, on && { color: colors.paper }]} numberOfLines={2}>
              {brand.name}
            </Text>
            <Text variant="small" color={on ? colors.blush : colors.inkMuted} numberOfLines={1} style={{ fontSize: 12 }}>
              {counts[id] === 1 ? '1 bottle' : `${counts[id]} bottles`}
            </Text>
          </PressableScale>
        );
      })}
    </ScrollView>
  );
}

export function ShelfChips({ value, onChange }: { value: BottleFilter; onChange: (f: BottleFilter) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={styles.bleed} keyboardShouldPersistTaps="handled">
      {bottleFilters.map((f) => (
        <Chip key={f.id} label={f.label} selected={value === f.id} onPress={() => onChange(f.id)} />
      ))}
    </ScrollView>
  );
}

/** Night-lit carousel of the top-shelf pours. */
export function CollectorShelf({ items }: { items: ShopProduct[] }) {
  if (!items.length) return null;
  return (
    <View style={[styles.bleed, styles.collector]}>
      <View style={{ paddingHorizontal: gutter, gap: 2 }}>
        <Text variant="label" color={colors.sun}>
          Top shelf
        </Text>
        <Text variant="title" color={colors.paper}>
          {"THE COLLECTOR'S SHELF"}
        </Text>
        <Text variant="small" color="rgba(243,233,210,0.7)">
          Extra añejos, private casks and numbered editions. Two per guest.
        </Text>
      </View>
      <FlatList
        horizontal
        data={items}
        keyExtractor={(p) => p.id}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: gutter, gap: 12, paddingTop: 14 }}
        initialNumToRender={4}
        windowSize={5}
        renderItem={({ item }) => {
          const b = item.bottle!;
          return (
            <PressCard
              onPress={() => router.push({ pathname: '/shop/[id]', params: { id: item.id } })}
              accessibilityLabel={`${bottleBrands[b.brand].name} ${item.name}`}
              background={colors.nightCard}
              borderColor="rgba(242,165,65,0.45)"
              shadowColor={colors.terracotta}
              radius={radii.md}
              offset={3}
              style={{ width: 166 }}
            >
              <BottleArt bottle={{ ...b, category: 'extra-anejo' }} style={{ height: 196 }} inset={{ top: 20, bottom: 16, side: 16 }} transition={0} />
              <View style={{ padding: 10, gap: 2, borderTopWidth: 1, borderColor: 'rgba(242,165,65,0.35)' }}>
                <Text variant="label" color={colors.sun} numberOfLines={1} style={{ fontSize: 9.5, letterSpacing: 0.9 }}>
                  {bottleBrands[b.brand].name}
                </Text>
                <Text style={styles.collectorName} numberOfLines={3}>
                  {item.name}
                </Text>
                <Text variant="small" color="rgba(243,233,210,0.6)" numberOfLines={1}>
                  {[b.type, abvLabel(b.abv)].filter(Boolean).join(' · ')}
                </Text>
              </View>
            </PressCard>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  bleed: { marginHorizontal: -gutter },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 52,
    paddingHorizontal: 14,
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: colors.ink,
    backgroundColor: colors.card,
  },
  searchInput: { flex: 1, fontFamily: fonts.sansMedium, fontSize: 16, color: colors.ink, paddingVertical: 10 },
  clear: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.inkMuted, alignItems: 'center', justifyContent: 'center' },
  rail: { gap: 10, paddingHorizontal: gutter },
  brandTile: {
    width: 128,
    minHeight: 74,
    paddingHorizontal: 12,
    paddingVertical: 10,
    justifyContent: 'space-between',
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: colors.ink,
    backgroundColor: colors.cardWarm,
  },
  brandTileOn: { backgroundColor: colors.ink },
  brandName: { fontFamily: fonts.serifBlack, fontSize: 15, lineHeight: 18, color: colors.ink },
  chips: { gap: 8, paddingHorizontal: gutter },
  collector: { backgroundColor: colors.night, paddingVertical: 22, marginTop: 4 },
  collectorName: { fontFamily: fonts.serif, fontSize: 15, lineHeight: 19, color: colors.paper, minHeight: 57 },
});
