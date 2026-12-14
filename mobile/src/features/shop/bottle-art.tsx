import { Image, type ImageStyle } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { bottleImageFor, type BottleCategory, type BottleRecord } from '@shared/content/bottles';

import { colors } from '@/theme/tokens';

import { bottleImages } from './bottle-images.generated';

type Look = { bg: readonly [string, string]; halo: string; floor: string; dark?: boolean };

/** Studio backdrop per shelf: each style of tequila gets the color of what's in the glass. */
export const bottleLook: Record<BottleCategory, Look> = {
  blanco: { bg: ['#EEF6F7', '#C9E3EA'], halo: 'rgba(255,255,255,0.75)', floor: 'rgba(44,122,150,0.20)' },
  reposado: { bg: ['#FCEFD6', '#F2C77E'], halo: 'rgba(255,248,232,0.8)', floor: 'rgba(173,58,0,0.20)' },
  anejo: { bg: ['#F8E2C6', '#DDA166'], halo: 'rgba(255,240,220,0.7)', floor: 'rgba(90,40,10,0.24)' },
  'extra-anejo': { bg: ['#33241B', '#120E0C'], halo: 'rgba(242,165,65,0.20)', floor: 'rgba(0,0,0,0.45)', dark: true },
  cristalino: { bg: ['#F4F6F8', '#D4DEE6'], halo: 'rgba(255,255,255,0.85)', floor: 'rgba(60,80,100,0.18)' },
  gold: { bg: ['#FCF0CC', '#E9C463'], halo: 'rgba(255,250,230,0.8)', floor: 'rgba(120,80,0,0.22)' },
  flavored: { bg: ['#ECF3EE', '#B9CDBE'], halo: 'rgba(255,255,255,0.7)', floor: 'rgba(47,79,58,0.22)' },
  cocktails: { bg: ['#FEEDE7', '#FCC8BA'], halo: 'rgba(255,255,255,0.75)', floor: 'rgba(173,58,0,0.18)' },
  mixers: { bg: ['#F6F3DE', '#DDE3B6'], halo: 'rgba(255,255,255,0.75)', floor: 'rgba(79,122,94,0.22)' },
};

/**
 * Bottle photos ship inside the app (trimmed WebP, ~45 KB each, see scripts/optimize-bottle-images.mjs),
 * so the shop never waits on the network. A photo the optimizer hasn't seen yet falls back to the CDN.
 */
export function bottleImageSource(b: BottleRecord, size?: string) {
  const url = bottleImageFor(b, size);
  const id = url.slice(url.lastIndexOf('/') + 1).replace(/\.\w+$/, '');
  return bottleImages[id]?.asset ?? { uri: url };
}

type Props = {
  bottle: BottleRecord;
  size?: string;
  style?: StyleProp<ViewStyle>;
  /** inset of the bottle inside the backdrop */
  inset?: { top: number; bottom: number; side?: number };
  priority?: 'low' | 'normal' | 'high';
  /** fade a new size's photo in (product page); cards swap instantly */
  transition?: number;
};

/** A bottle cut-out lit on a tinted studio sweep with a soft halo and floor shadow. */
export function BottleArt({ bottle, size, style, inset = { top: 16, bottom: 16 }, priority = 'normal', transition = 160 }: Props) {
  const look = bottleLook[bottle.category];
  const side = inset.side ?? 10;
  const imageStyle: ImageStyle = { position: 'absolute', top: inset.top, bottom: inset.bottom, left: side, right: side };
  return (
    <View style={[styles.wrap, style]}>
      <LinearGradient colors={look.bg} style={StyleSheet.absoluteFill} />
      <View style={[styles.haloBox, { top: inset.top, bottom: inset.bottom }]} pointerEvents="none">
        <View style={[styles.halo, { backgroundColor: look.halo }]} />
      </View>
      <View style={[styles.floor, { backgroundColor: look.floor, bottom: Math.max(2, inset.bottom - 5) }]} pointerEvents="none" />
      <Image
        source={bottleImageSource(bottle, size)}
        style={imageStyle}
        contentFit="contain"
        contentPosition="bottom"
        transition={transition}
        priority={priority}
        recyclingKey={`${bottle.id}:${size ?? ''}`}
        cachePolicy="memory-disk"
        accessibilityIgnoresInvertColors
        accessible={false}
      />
    </View>
  );
}

export const bottleTextOn = (b: BottleRecord) => (bottleLook[b.category].dark ? colors.paper : colors.ink);

const styles = StyleSheet.create({
  wrap: { overflow: 'hidden' },
  haloBox: { position: 'absolute', left: 0, right: 0, alignItems: 'center', justifyContent: 'center' },
  halo: { width: '78%', aspectRatio: 1, maxHeight: '92%', borderRadius: 999 },
  floor: { position: 'absolute', left: '30%', right: '30%', height: 9, borderRadius: 999, opacity: 0.75 },
});
