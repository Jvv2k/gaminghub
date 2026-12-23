import { Router } from 'express';
import { hasActiveProMembership, UpdateUserProfileSchema } from '@gaminghub/shared';
import { env } from '../../config/env.js';
import {
  createAdminSupabaseClient,
  createUserScopedSupabaseClient,
} from '../../config/supabase.js';
import { requireAuth } from '../../middleware/auth.js';
import { HttpError } from '../../middleware/error-handler.js';

export const profileRouter = Router();

const PROFILE_COLUMNS = `
  id,
  username,
  display_name,
  biography_text,
  avatar_image_address,
  avatar_media_format,
  cover_banner_image_address,
  cover_banner_media_format,
  preferred_timezone,
  primary_game_id,
  preferred_role,
  weekly_practice_minutes_goal,
  membership_tier,
  membership_status,
  membership_billing_provider,
  membership_expires_at,
  app_state,
  created_at,
  updated_at
`;

function buildDefaultUsername(email: string | null, userId: string): string {
  const emailPrefix = (email?.split('@')[0] ?? 'player')
    .replace(/[^a-zA-Z0-9_.-]/g, '')
    .slice(0, 18);
  const shortSuffix = userId.replace(/-/g, '').slice(0, 6);
  return `${emailPrefix || 'player'}_${shortSuffix}`.toLowerCase();
}

profileRouter.get('/me', requireAuth, async (req, res, next) => {
  try {
    const supabase = createUserScopedSupabaseClient(req.accessToken!);
    const { data: existingProfile, error } = await supabase
      .from('user_profiles')
      .select(PROFILE_COLUMNS)
      .eq('id', req.authUser!.id)
      .maybeSingle();

    if (error) {
      throw new Error(error.message);
    }

    if (existingProfile) {
      res.json({
        profile: existingProfile,
        entitlements: {
          has_active_pro_membership: hasActiveProMembership(existingProfile),
          can_use_animated_profile_media: hasActiveProMembership(existingProfile),
        },
      });
      return;
    }

    // Bootstrap profile row cleanly on first authenticated request
    const defaultUsername = buildDefaultUsername(req.authUser!.email, req.authUser!.id);
    const defaultDisplayName = req.authUser!.email?.split('@')[0] ?? 'Competitor';

    const { data: createdProfile, error: insertError } = await supabase
      .from('user_profiles')
      .insert({
        id: req.authUser!.id,
        username: defaultUsername,
        display_name: defaultDisplayName,
      })
      .select(PROFILE_COLUMNS)
      .single();

    if (insertError || !createdProfile) {
      throw new Error(insertError?.message ?? 'Failed to initialize user profile.');
    }

    res.status(201).json({
      profile: createdProfile,
      entitlements: {
        has_active_pro_membership: false,
        can_use_animated_profile_media: false,
      },
    });
  } catch (err) {
    next(err);
  }
});

profileRouter.patch('/me', requireAuth, async (req, res, next) => {
  try {
    const parsedInput = UpdateUserProfileSchema.parse(req.body);
    const supabase = createUserScopedSupabaseClient(req.accessToken!);

    const { data: currentProfile, error: fetchError } = await supabase
      .from('user_profiles')
      .select(PROFILE_COLUMNS)
      .eq('id', req.authUser!.id)
      .single();

    if (fetchError || !currentProfile) {
      throw new HttpError(404, 'User profile not found. Call GET /api/v1/profile/me first.');
    }

    const wantsAnimatedMedia =
      parsedInput.avatar_media_format === 'animated_media' ||
      parsedInput.cover_banner_media_format === 'animated_media';

    if (wantsAnimatedMedia && !hasActiveProMembership(currentProfile)) {
      throw new HttpError(
        403,
        'Animated avatars and animated cover banners require an active GamingHub Pro membership.',
        { code: 'PRO_MEMBERSHIP_REQUIRED' },
      );
    }

    // Exclusively reserve the "developer" badge for the founder account
    const isFounder =
      req.authUser!.id === '90479cdf-c6fe-41ec-b88a-e6b046fe1258' ||
      req.authUser!.email?.toLowerCase() === 'ijxmxsr@gmail.com';
    const sanitizedInput = { ...parsedInput };
    if (!isFounder && sanitizedInput.app_state && typeof sanitizedInput.app_state === 'object') {
      const draft = (sanitizedInput.app_state as Record<string, unknown>).profileDraft;
      if (draft && typeof draft === 'object') {
        const d = { ...(draft as Record<string, unknown>) };
        if (d.profileBadge === 'developer') d.profileBadge = 'competitive';
        if (d.secondaryBadge === 'developer') d.secondaryBadge = null;
        sanitizedInput.app_state = {
          ...(sanitizedInput.app_state as Record<string, unknown>),
          profileDraft: d,
        };
      }
    }

    const { data: updatedProfile, error: updateError } = await supabase
      .from('user_profiles')
      .update(sanitizedInput)
      .eq('id', req.authUser!.id)
      .select(PROFILE_COLUMNS)
      .single();

    if (updateError || !updatedProfile) {
      throw new Error(updateError?.message ?? 'Failed to update user profile.');
    }

    const isPro = hasActiveProMembership(updatedProfile);
    res.json({
      profile: updatedProfile,
      entitlements: {
        has_active_pro_membership: isPro,
        can_use_animated_profile_media: isPro,
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * Development/sandbox toggle to preview GamingHub Pro animated avatar & banner perks
 * before connecting StoreKit 2 / Google Play Billing via RevenueCat in store release builds.
 */
profileRouter.post('/membership/sandbox-toggle', requireAuth, async (req, res, next) => {
  try {
    if (env.NODE_ENV === 'production') {
      throw new HttpError(
        403,
        'Sandbox membership toggle is disabled in production. Use Apple App Store or Google Play billing.',
      );
    }

    const supabase = createUserScopedSupabaseClient(req.accessToken!);
    const { data: currentProfile, error: fetchError } = await supabase
      .from('user_profiles')
      .select(PROFILE_COLUMNS)
      .eq('id', req.authUser!.id)
      .single();

    if (fetchError || !currentProfile) {
      throw new HttpError(404, 'User profile not found.');
    }

    const activate = !hasActiveProMembership(currentProfile);
    const thirtyDaysFromNow = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

    const updatePayload = activate
      ? {
          membership_tier: 'pro' as const,
          membership_status: 'active' as const,
          membership_billing_provider: 'promotional_grant' as const,
          membership_expires_at: thirtyDaysFromNow,
        }
      : {
          membership_tier: 'free' as const,
          membership_status: 'inactive' as const,
          membership_expires_at: null,
          avatar_media_format: 'static_image' as const,
          cover_banner_media_format: 'static_image' as const,
        };

    const { data: updatedProfile, error: updateError } = await supabase
      .from('user_profiles')
      .update(updatePayload)
      .eq('id', req.authUser!.id)
      .select(PROFILE_COLUMNS)
      .single();

    if (updateError || !updatedProfile) {
      throw new Error(updateError?.message ?? 'Failed to toggle sandbox membership.');
    }

    const isPro = hasActiveProMembership(updatedProfile);
    res.json({
      profile: updatedProfile,
      entitlements: {
        has_active_pro_membership: isPro,
        can_use_animated_profile_media: isPro,
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * Permanently deletes user profile media, cascaded database records, and Supabase Auth account
 * (Required by Apple App Store Guideline 5.1.1(v) and Google Play Data Deletion Policy).
 */
profileRouter.delete('/me', requireAuth, async (req, res, next) => {
  try {
    const userId = req.authUser!.id;
    const userSupabase = createUserScopedSupabaseClient(req.accessToken!);

    // 1. Remove user's uploaded avatar & cover banner files from Storage
    const { data: mediaFiles } = await userSupabase.storage
      .from('profile-media')
      .list(userId, { limit: 100 });

    if (mediaFiles && mediaFiles.length > 0) {
      const filePaths = mediaFiles.map((file) => `${userId}/${file.name}`);
      await userSupabase.storage.from('profile-media').remove(filePaths);
    }

    // 2. Delete user_profiles row (ON DELETE CASCADE removes follows, presets, scrims, routines, logs)
    const { error: deleteProfileError } = await userSupabase
      .from('user_profiles')
      .delete()
      .eq('id', userId);

    if (deleteProfileError) {
      throw new Error(deleteProfileError.message);
    }

    // 3. Delete Supabase Auth identity when service-role admin client is configured (production)
    const adminSupabase = createAdminSupabaseClient();
    let authUserDeleted = false;
    if (adminSupabase) {
      const { error: adminDeleteError } = await adminSupabase.auth.admin.deleteUser(userId);
      if (adminDeleteError) {
        throw new Error(`Failed to remove Auth identity: ${adminDeleteError.message}`);
      }
      authUserDeleted = true;
    }

    res.json({
      deleted: true,
      profile_and_data_deleted: true,
      auth_identity_deleted: authUserDeleted,
    });
  } catch (err) {
    next(err);
  }
});
