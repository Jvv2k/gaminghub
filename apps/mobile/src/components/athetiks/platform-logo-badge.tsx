import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

export type BrandLogoId =
  | 'steam'
  | 'discord'
  | 'twitch'
  | 'battlenet'
  | 'riot'
  | 'epic'
  | 'xbox'
  | 'playstation'
  | 'youtube'
  | 'x'
  | 'instagram';

interface BrandLogoDef {
  uri: string;
  abbr: string;
  tint: string;
  bg: string;
  border: string;
}

export const BRAND_LOGO_MAP: Record<BrandLogoId, BrandLogoDef> = {
  steam: {
    uri: 'https://cdn.simpleicons.org/steam/FFFFFF',
    abbr: 'STM',
    tint: '#E5E7EB',
    bg: '#141B26',
    border: '#253348',
  },
  discord: {
    uri: 'https://cdn.simpleicons.org/discord/5865F2',
    abbr: 'DSC',
    tint: '#5865F2',
    bg: '#15172B',
    border: '#2B305C',
  },
  twitch: {
    uri: 'https://cdn.simpleicons.org/twitch/9146FF',
    abbr: 'TW',
    tint: '#A78BFA',
    bg: '#1A1328',
    border: '#362359',
  },
  battlenet: {
    uri: 'https://cdn.simpleicons.org/battledotnet/00AEFF',
    abbr: 'BNET',
    tint: '#00AEFF',
    bg: '#0D1C29',
    border: '#1B3D5C',
  },
  riot: {
    uri: 'https://cdn.simpleicons.org/riotgames/EB0029',
    abbr: 'RIOT',
    tint: '#FF4655',
    bg: '#241115',
    border: '#4D1F27',
  },
  epic: {
    uri: 'https://cdn.simpleicons.org/epicgames/FFFFFF',
    abbr: 'EPIC',
    tint: '#F3F4F6',
    bg: '#171920',
    border: '#2C303D',
  },
  xbox: {
    uri: 'https://api.iconify.design/mdi/microsoft-xbox.svg?color=%2322C55E',
    abbr: 'XBX',
    tint: '#22C55E',
    bg: '#0E2015',
    border: '#1D472D',
  },
  playstation: {
    uri: 'https://cdn.simpleicons.org/playstation/3B82F6',
    abbr: 'PSN',
    tint: '#60A5FA',
    bg: '#0E192E',
    border: '#1E3866',
  },
  youtube: {
    uri: 'https://cdn.simpleicons.org/youtube/FF0000',
    abbr: 'YT',
    tint: '#F87171',
    bg: '#241010',
    border: '#4D1F1F',
  },
  x: {
    uri: 'https://cdn.simpleicons.org/x/FFFFFF',
    abbr: 'X',
    tint: '#F3F4F6',
    bg: '#15171D',
    border: '#2B2F3A',
  },
  instagram: {
    uri: 'https://cdn.simpleicons.org/instagram/E4405F',
    abbr: 'IG',
    tint: '#F472B6',
    bg: '#24111B',
    border: '#4D2038',
  },
};

export function PlatformLogoBadge({
  id,
  size = 38,
  circular = false,
}: {
  id: BrandLogoId;
  size?: number;
  circular?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const meta = BRAND_LOGO_MAP[id];
  const iconSize = Math.round(size * 0.54);

  return (
    <View
      style={[
        styles.wrap,
        {
          width: size,
          height: size,
          borderRadius: circular ? size / 2 : 10,
          backgroundColor: meta.bg,
          borderColor: meta.border,
        },
      ]}>
      {!failed ? (
        <Image
          source={{ uri: meta.uri }}
          style={{ width: iconSize, height: iconSize }}
          contentFit="contain"
          cachePolicy="memory-disk"
          onError={() => setFailed(true)}
        />
      ) : (
        <Text style={[styles.fallbackText, { color: meta.tint }]}>{meta.abbr}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  fallbackText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
});
