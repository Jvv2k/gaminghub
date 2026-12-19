import { isAnimatedMediaMimeType, type ProfileMediaFormat } from '@gaminghub/shared';
import * as ImagePicker from 'expo-image-picker';

import { supabase } from '@/services/supabase';

export type ProfileMediaSlot = 'avatar' | 'cover_banner';

export interface PickedMediaResult {
  uri: string;
  mimeType: string;
  extension: string;
  mediaFormat: ProfileMediaFormat;
}

function inferExtension(uri: string, mimeType: string): string {
  const mimeLower = mimeType.toLowerCase();
  if (mimeLower === 'image/gif') return 'gif';
  if (mimeLower === 'image/png') return 'png';
  if (mimeLower === 'image/webp') return 'webp';
  const match = uri.split('?')[0]?.match(/\.([a-zA-Z0-9]+)$/);
  return match?.[1]?.toLowerCase() ?? 'jpg';
}

export async function pickProfileMediaFromLibrary(
  slot: ProfileMediaSlot,
): Promise<PickedMediaResult | null> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    throw new Error('Necesitas permitir acceso a tu galería para subir imágenes o GIFs.');
  }

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    // Keep editing disabled when selecting animated GIFs so platforms do not flatten frames
    allowsEditing: false,
    quality: 0.9,
  });

  if (result.canceled || !result.assets?.[0]) {
    return null;
  }

  const asset = result.assets[0];
  const uri = asset.uri;
  const rawMime = asset.mimeType ?? (uri.toLowerCase().endsWith('.gif') ? 'image/gif' : 'image/jpeg');
  const extension = inferExtension(uri, rawMime);
  const animated = isAnimatedMediaMimeType(rawMime) || extension === 'gif';

  return {
    uri,
    mimeType: animated ? 'image/gif' : rawMime,
    extension,
    mediaFormat: animated ? 'animated_media' : 'static_image',
  };
}

export async function uploadProfileMediaToStorage(
  userId: string,
  slot: ProfileMediaSlot,
  picked: PickedMediaResult,
): Promise<{ publicUrl: string; mediaFormat: ProfileMediaFormat }> {
  const response = await fetch(picked.uri);
  const arrayBuffer = await response.arrayBuffer();

  const filePath = `${userId}/${slot}_${Date.now()}.${picked.extension}`;
  const { error: uploadError } = await supabase.storage
    .from('profile-media')
    .upload(filePath, arrayBuffer, {
      contentType: picked.mimeType,
      upsert: true,
    });

  if (uploadError) {
    throw new Error(`Error al subir archivo: ${uploadError.message}`);
  }

  const { data } = supabase.storage.from('profile-media').getPublicUrl(filePath);
  return {
    publicUrl: data.publicUrl,
    mediaFormat: picked.mediaFormat,
  };
}
