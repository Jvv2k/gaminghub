import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { DisplayFont } from '@/constants/theme';
import { resolveApiMediaUrl } from '@/services/api';

interface BrandTone {
  bg: string;
  ring: string;
  fg: string;
}

const KNOWN_ORG_TONES: Record<string, BrandTone> = {
  FAZ: { bg: '#2B1216', ring: '#E43D30', fg: '#FF6B61' },
  FAZE: { bg: '#2B1216', ring: '#E43D30', fg: '#FF6B61' },
  FNC: { bg: '#2A1D0D', ring: '#FF5900', fg: '#FF8A3D' },
  G2: { bg: '#231618', ring: '#DC2626', fg: '#F87171' },
  KRU: { bg: '#2B1222', ring: '#EC4899', fg: '#F472B6' },
  LEV: { bg: '#101F33', ring: '#38BDF8', fg: '#7DD3FC' },
  NAV: { bg: '#29230A', ring: '#FACC15', fg: '#FDE047' },
  NAVI: { bg: '#29230A', ring: '#FACC15', fg: '#FDE047' },
  OPT: { bg: '#112618', ring: '#22C55E', fg: '#4ADE80' },
  OPTIC: { bg: '#112618', ring: '#22C55E', fg: '#4ADE80' },
  SEN: { bg: '#2D1118', ring: '#EF4444', fg: '#FB7185' },
  T1: { bg: '#2E1015', ring: '#E11D48', fg: '#FB7185' },
  TL: { bg: '#101D30', ring: '#3B82F6', fg: '#60A5FA' },
  TS: { bg: '#1E2129', ring: '#A1A1AA', fg: '#F4F4F5' },
  VIT: { bg: '#2A230C', ring: '#EAB308', fg: '#FACC15' },
};

const FALLBACK_TONES: readonly BrandTone[] = [
  { bg: '#241518', ring: '#FF5A36', fg: '#FF8F78' },
  { bg: '#132131', ring: '#38BDF8', fg: '#7DD3FC' },
  { bg: '#16271F', ring: '#10B981', fg: '#34D399' },
  { bg: '#261D0E', ring: '#F59E0B', fg: '#FBBF24' },
  { bg: '#21162B', ring: '#A855F7', fg: '#C084FC' },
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
 * Renders the real darkmode organization logo (via Liquipedia/PandaScore cached
 * media proxy) inside a dark carbon emblem, with an instant brand-colored
 * geometric monogram fallback whenever an image is unavailable.
 */
export function TeamCrest({
  tag,
  logoUrl,
  size = 36,
}: {
  tag: string;
  logoUrl?: string | null;
  size?: number;
}) {
  const [imageFailed, setImageFailed] = useState(false);
  const cleanTag = tag.trim().toUpperCase().slice(0, 3) || 'PRO';
  const tone = pickOrgTone(tag);
  const resolvedUri = !imageFailed ? resolveApiMediaUrl(logoUrl) : null;
  const fontSize = size >= 44 ? 13 : size >= 36 ? 11 : size >= 30 ? 10 : 9;

  return (
    <View
      style={[
        styles.crest,
        {
          width: size,
          height: size,
          borderRadius: Math.round(size * 0.28),
          backgroundColor: resolvedUri ? '#14171E' : tone.bg,
          borderColor: resolvedUri ? 'rgba(255, 255, 255, 0.12)' : tone.ring,
        },
      ]}>
      {resolvedUri ? (
        <Image
          source={{ uri: resolvedUri }}
          style={{
            width: Math.round(size * 0.74),
            height: Math.round(size * 0.74),
          }}
          contentFit="contain"
          cachePolicy="memory-disk"
          transition={180}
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
 * Renders a real pro player portrait (Liquipedia/PandaScore cached photo)
 * with top-aligned face framing and a clean monogram fallback.
 */
export function PlayerAvatar({
  handle,
  photoUrl,
  size = 40,
  accentColor = '#FF5A36',
}: {
  handle: string;
  photoUrl?: string | null;
  size?: number;
  accentColor?: string;
}) {
  const [imageFailed, setImageFailed] = useState(false);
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
          borderColor: resolvedUri ? 'rgba(255, 255, 255, 0.16)' : accentColor,
          backgroundColor: '#171A20',
        },
      ]}>
      {resolvedUri ? (
        <Image
          source={{ uri: resolvedUri }}
          style={{ width: size - 2, height: size - 2, borderRadius: (size - 2) / 2 }}
          contentFit="cover"
          contentPosition="top"
          cachePolicy="memory-disk"
          transition={180}
          onError={() => setImageFailed(true)}
        />
      ) : (
        <Text style={[styles.avatarLabel, { fontSize: Math.round(size * 0.34), color: accentColor }]}>
          {initials}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  crest: {
    borderWidth: 1,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  label: {
    fontFamily: DisplayFont.bold,
    letterSpacing: -0.2,
  },
  avatar: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarLabel: {
    fontFamily: DisplayFont.bold,
    letterSpacing: -0.3,
  },
});
