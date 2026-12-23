import { z } from 'zod';

export const PROFILE_MEDIA_FORMATS = ['static_image', 'animated_media'] as const;
export type ProfileMediaFormat = (typeof PROFILE_MEDIA_FORMATS)[number];

export const MEMBERSHIP_TIERS = ['free', 'pro'] as const;
export type MembershipTier = (typeof MEMBERSHIP_TIERS)[number];

export const MEMBERSHIP_STATUSES = [
  'inactive',
  'active',
  'grace_period',
  'expired',
  'cancelled',
] as const;
export type MembershipStatus = (typeof MEMBERSHIP_STATUSES)[number];

export const MEMBERSHIP_BILLING_PROVIDERS = [
  'apple_app_store',
  'google_play',
  'promotional_grant',
] as const;
export type MembershipBillingProvider = (typeof MEMBERSHIP_BILLING_PROVIDERS)[number];

export const UpdateUserProfileSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3)
    .max(30)
    .regex(/^[a-zA-Z0-9_.-]+$/, 'Username may only contain letters, numbers, underscores, dots, and hyphens.')
    .optional(),
  display_name: z.string().trim().min(2).max(50).optional(),
  biography_text: z.string().trim().max(240).nullable().optional(),
  primary_game_id: z.string().uuid().nullable().optional(),
  preferred_role: z.string().trim().max(50).nullable().optional(),
  weekly_practice_minutes_goal: z.number().int().min(30).max(4000).optional(),
  avatar_image_address: z.string().url().nullable().optional(),
  avatar_media_format: z.enum(PROFILE_MEDIA_FORMATS).optional(),
  cover_banner_image_address: z.string().url().nullable().optional(),
  cover_banner_media_format: z.enum(PROFILE_MEDIA_FORMATS).optional(),
  app_state: z.record(z.string(), z.unknown()).optional(),
});

export type UpdateUserProfileInput = z.infer<typeof UpdateUserProfileSchema>;

export interface MembershipEntitlementSnapshot {
  membership_tier: MembershipTier;
  membership_status: MembershipStatus;
  membership_expires_at: string | null;
}

export function hasActiveProMembership(
  profile: MembershipEntitlementSnapshot | null | undefined,
  nowTimestamp = Date.now(),
): boolean {
  if (!profile) {
    return false;
  }
  if (profile.membership_tier !== 'pro') {
    return false;
  }
  if (profile.membership_status !== 'active' && profile.membership_status !== 'grace_period') {
    return false;
  }
  if (!profile.membership_expires_at) {
    return true;
  }
  return new Date(profile.membership_expires_at).getTime() > nowTimestamp;
}

export function isAnimatedMediaMimeType(mimeType: string | null | undefined): boolean {
  if (!mimeType) {
    return false;
  }
  const normalized = mimeType.toLowerCase().trim();
  return normalized === 'image/gif' || normalized === 'video/mp4';
}
