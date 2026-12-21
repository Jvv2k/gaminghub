import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { DisplayFont } from '@/constants/theme';
import { resolveApiMediaUrl } from '@/services/api';

interface BrandTone {
  bg: string;
  fg: string;
}

const KNOWN_ORG_TONES: Record<string, BrandTone> = {
  FAZ: { bg: '#1E1315', fg: '#FF6B61' },
  FAZE: { bg: '#1E1315', fg: '#FF6B61' },
  FNC: { bg: '#1F1810', fg: '#FF8A3D' },
  G2: { bg: '#1C1416', fg: '#F87171' },
  KRU: { bg: '#1F131B', fg: '#F472B6' },
  LEV: { bg: '#111A26', fg: '#7DD3FC' },
  NAV: { bg: '#1E1B0E', fg: '#FDE047' },
  NAVI: { bg: '#1E1B0E', fg: '#FDE047' },
  OPT: { bg: '#111E16', fg: '#4ADE80' },
  OPTIC: { bg: '#111E16', fg: '#4ADE80' },
  SEN: { bg: '#211216', fg: '#FB7185' },
  T1: { bg: '#211215', fg: '#FB7185' },
  TL: { bg: '#111824', fg: '#60A5FA' },
  TS: { bg: '#171A21', fg: '#EAEAF2' },
  VIT: { bg: '#1E1B0F', fg: '#FACC15' },
};

const FALLBACK_TONES: readonly BrandTone[] = [
  { bg: '#171A21', fg: '#E5E7EB' },
  { bg: '#141B26', fg: '#93C5FD' },
  { bg: '#131F1A', fg: '#6EE7B7' },
  { bg: '#1F1B12', fg: '#FCD34D' },
  { bg: '#1B1524', fg: '#D8B4FE' },
];

function pickOrgTone(tag: string): BrandTone {
  const upper = tag.trim().toUpperCase();
  if (KNOWN_ORG_TONES[upper]) return KNOWN_ORG_TONES[upper];
  let hash = 0;
  for (let i = 0; i < upper.length; i += 1) {
    hash = (hash * 31 + upper.charCodeAt(i)) % FALLBACK_TONES.length;
  }
  return FALLBACK_TONES[Math.abs(hash)] ?? FALLBACK_TONES[0]!;
}

/**
 * Clean broadcast team crest — flat tonal container with zero neon outline boxes.
 */
export function TeamCrest({
  tag,
  logoUrl,
  size = 28,
}: {
  tag: string;
  logoUrl?: string | null;
  size?: number;
}) {
  const [imageFailed, setImageFailed] = useState(false);
  useEffect(() => {
    setImageFailed(false);
  }, [logoUrl]);
  const cleanTag = tag.trim().toUpperCase().slice(0, 3) || 'PRO';
  const tone = pickOrgTone(tag);
  const resolvedUri = !imageFailed ? resolveApiMediaUrl(logoUrl) : null;
  const fontSize = size >= 44 ? 15 : size >= 36 ? 13 : size >= 28 ? 11 : 10;

  return (
    <View
      style={[
        styles.crest,
        {
          width: size,
          height: size,
          borderRadius: Math.max(4, Math.round(size * 0.2)),
          backgroundColor: resolvedUri ? '#14171E' : tone.bg,
        },
      ]}>
      {resolvedUri ? (
        <Image
          source={{ uri: resolvedUri }}
          style={{
            width: Math.round(size * 0.78),
            height: Math.round(size * 0.78),
          }}
          contentFit="contain"
          cachePolicy="memory-disk"
          transition={160}
          onError={() => setImageFailed(true)}
        />
      ) : (
        <Text
          style={[
            styles.label,
            {
              fontSize,
              color: tone.fg,
            },
          ]}
          numberOfLines={1}>
          {cleanTag}
        </Text>
      )}
    </View>
  );
}

/**
 * Clean pro player avatar — subtle tonal frame with top-aligned face crop.
 */
export function PlayerAvatar({
  handle,
  photoUrl,
  size = 40,
  accentColor = '#FFFFFF',
}: {
  handle: string;
  photoUrl?: string | null;
  size?: number;
  accentColor?: string;
}) {
  const [imageFailed, setImageFailed] = useState(false);
  useEffect(() => {
    setImageFailed(false);
  }, [photoUrl]);
  const resolvedUri = !imageFailed ? resolveApiMediaUrl(photoUrl) : null;
  const initials = handle.trim().slice(0, 2).toUpperCase() || 'PR';

  return (
    <View
      style={[
        styles.avatar,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: '#171A21',
        },
      ]}>
      {resolvedUri ? (
        <Image
          source={{ uri: resolvedUri }}
          style={{ width: size, height: size, borderRadius: size / 2 }}
          contentFit="cover"
          contentPosition="top"
          cachePolicy="memory-disk"
          transition={160}
          onError={() => setImageFailed(true)}
        />
      ) : (
        <Text style={[styles.avatarLabel, { fontSize: Math.round(size * 0.38), color: accentColor }]}>
          {initials}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  crest: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  label: {
    fontFamily: DisplayFont.bold,
    letterSpacing: 0.2,
  },
  avatar: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarLabel: {
    fontFamily: DisplayFont.bold,
    letterSpacing: 0.2,
  },
});
