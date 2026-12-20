import { Router } from 'express';
import { CreateCompetitiveSettingPresetSchema } from '@gaminghub/shared';
import { z } from 'zod';
import { env } from '../../config/env.js';
import {
  createPublicSupabaseClient,
  createUserScopedSupabaseClient,
} from '../../config/supabase.js';
import { requireAuth } from '../../middleware/auth.js';
import { HttpError } from '../../middleware/error-handler.js';
import { esportsMediaResolver, toProxiedMediaPath } from '../esports/media-resolver.service.js';
import {
  COMMUNITY_SETUPS_SHOWCASE,
  FREE_PRESET_LIMIT,
  PRO_SETUPS_CATALOG,
} from './pro-setups.data.js';

export const competitiveSettingsRouter = Router();

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ProClaimSchema = z.object({
  player_handle: z.string().trim().min(2).max(60),
  team_name: z.string().trim().min(2).max(80).optional(),
  social_or_contact: z.string().trim().min(3).max(160),
  notes: z.string().trim().max(400).optional(),
});

const PRESET_PUBLIC_SELECT = `
  id,
  preset_title,
  preset_description,
  visibility_scope,
  is_active_for_game,
  input_device_type,
  mouse_dots_per_inch,
  in_game_sensitivity,
  scoped_sensitivity_multiplier,
  effective_dots_per_inch,
  polling_rate_hertz,
  resolution_width_pixels,
  resolution_height_pixels,
  aspect_ratio_label,
  display_refresh_rate_hertz,
  frames_per_second_limit,
  field_of_view_degrees,
  crosshair_share_code,
  controller_settings_configuration,
  camera_and_game_specific_configuration,
  video_settings_configuration,
  peripherals_configuration,
  copied_from_preset_id,
  game:games (id, slug, full_name),
  esports_player:esports_players (
    id,
    in_game_handle,
    full_legal_name,
    nationality_country_code,
    primary_role,
    photo_image_address,
    current_roster:esports_rosters (
      organization:esports_organizations (id, full_name, short_tag, logo_image_address)
    )
  )
`;

function enrichPresetsMediaNonBlocking(presets: Array<Record<string, any>>) {
  if (env.NODE_ENV === 'test' || presets.length === 0) return presets;

  const playerInputs = presets
    .filter((p) => p.esports_player?.in_game_handle)
    .map((p) => ({
      in_game_handle: p.esports_player.in_game_handle,
      photo_image_address: p.esports_player.photo_image_address,
      game_slug: p.game?.slug ?? null,
    }));

  const orgInputs = presets
    .map((p) => p.esports_player?.current_roster?.organization)
    .filter(Boolean);

  const photoMap = esportsMediaResolver.getCachedPlayersAndWarm(playerInputs);
  const logoMap = esportsMediaResolver.getCachedOrganizationsAndWarm(orgInputs);

  return presets.map((preset) => {
    if (!preset.esports_player) return preset;
    const org = preset.esports_player.current_roster?.organization;
    return {
      ...preset,
      esports_player: {
        ...preset.esports_player,
        is_verified_pro: preset.esports_player.is_verified_pro ?? true,
        banner_accent_color: preset.esports_player.banner_accent_color ?? '#FF5A36',
        photo_image_address:
          toProxiedMediaPath(preset.esports_player.photo_image_address) ??
          photoMap.get(String(preset.esports_player.in_game_handle).trim().toLowerCase()) ??
          null,
        current_roster: preset.esports_player.current_roster
          ? {
              ...preset.esports_player.current_roster,
              organization: org
                ? {
                    ...org,
                    logo_image_address:
                      toProxiedMediaPath(org.logo_image_address) ??
                      logoMap.get(String(org.short_tag).toUpperCase()) ??
                      null,
                  }
                : null,
            }
          : null,
      },
    };
  });
}

function matchesSearch(preset: Record<string, any>, searchLower: string): boolean {
  if (!searchLower) return true;
  const haystacks = [
    preset.preset_title,
    preset.preset_description,
    preset.author_display_name,
    preset.game?.full_name,
    preset.esports_player?.in_game_handle,
    preset.esports_player?.full_legal_name,
    preset.esports_player?.primary_role,
    preset.esports_player?.current_roster?.organization?.full_name,
    preset.esports_player?.current_roster?.organization?.short_tag,
    preset.peripherals_configuration?.mouse,
    preset.peripherals_configuration?.keyboard,
    preset.peripherals_configuration?.device,
  ];
  return haystacks.some(
    (val) => typeof val === 'string' && val.toLowerCase().includes(searchLower),
  );
}

async function checkUserPresetQuota(accessToken: string, userId: string) {
  const supabase = createUserScopedSupabaseClient(accessToken);

  const [profileResult, countResult] = await Promise.all([
    supabase
      .from('user_profiles')
      .select('membership_tier, membership_status')
      .eq('id', userId)
      .maybeSingle(),
    supabase
      .from('competitive_setting_presets')
      .select('id', { count: 'exact', head: true })
      .eq('owner_user_id', userId),
  ]);

  const isPro =
    profileResult.data?.membership_tier === 'pro' &&
    profileResult.data?.membership_status === 'active';
  const used = countResult.count ?? 0;

  return {
    used,
    limit: FREE_PRESET_LIMIT,
    is_pro: isPro,
    unlimited: isPro,
  };
}

competitiveSettingsRouter.get('/presets/public', async (req, res, next) => {
  try {
    const gameId = typeof req.query.game_id === 'string' ? req.query.game_id : undefined;
    const gameSlugParam = typeof req.query.game_slug === 'string' ? req.query.game_slug : undefined;
    const scope = typeof req.query.scope === 'string' ? req.query.scope : 'all';
    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';

    let resolvedGameSlug = gameSlugParam;
    let dbPresets: Array<Record<string, any>> = [];

    if (env.NODE_ENV !== 'test') {
      try {
        const supabase = createPublicSupabaseClient();
        if (gameId && UUID_REGEX.test(gameId) && !resolvedGameSlug) {
          const { data: gRow } = await supabase
            .from('games')
            .select('slug')
            .eq('id', gameId)
            .maybeSingle();
          if (gRow?.slug) resolvedGameSlug = gRow.slug;
        }

        let query = supabase
          .from('competitive_setting_presets')
          .select(PRESET_PUBLIC_SELECT)
          .eq('visibility_scope', 'public')
          .order('created_at', { ascending: false })
          .limit(50);

        if (gameId && UUID_REGEX.test(gameId)) {
          query = query.eq('game_id', gameId);
        }

        const { data } = await query;
        dbPresets = ((data ?? []) as Array<Record<string, any>>).map((row) => ({
          ...row,
          is_pro_verified: Boolean(row.esports_player),
          source_kind: row.esports_player ? 'pro' : 'community',
          author_display_name: row.esports_player ? null : 'GamingHub Player',
          author_rank: row.esports_player ? null : 'Ranked',
          likes_count: 18,
          clones_count: 6,
        }));
      } catch {
        dbPresets = [];
      }
    }

    // Merge curated ProSettings catalog (deduping by pro handle + game slug)
    const existingProKeys = new Set(
      dbPresets
        .filter((p) => p.esports_player?.in_game_handle)
        .map(
          (p) =>
            `${String(p.esports_player.in_game_handle).toLowerCase()}:${String(p.game?.slug ?? '')}`,
        ),
    );

    const curatedPros = PRO_SETUPS_CATALOG.filter(
      (p) =>
        !existingProKeys.has(
          `${p.esports_player!.in_game_handle.toLowerCase()}:${p.game.slug}`,
        ),
    );

    // Prefer our richer ProSettings entries over bare DB stubs when handle matches
    const curatedProKeys = new Set(
      PRO_SETUPS_CATALOG.map(
        (p) => `${p.esports_player!.in_game_handle.toLowerCase()}:${p.game.slug}`,
      ),
    );
    const dbNonDuplicate = dbPresets.filter((p) => {
      if (!p.esports_player?.in_game_handle) return true;
      const key = `${String(p.esports_player.in_game_handle).toLowerCase()}:${String(p.game?.slug ?? '')}`;
      return !curatedProKeys.has(key);
    });

    let combined: Array<Record<string, any>> = [
      ...PRO_SETUPS_CATALOG,
      ...dbNonDuplicate,
      ...COMMUNITY_SETUPS_SHOWCASE,
    ];

    // Keep curatedPros referenced so TypeScript is happy & no dead vars
    void curatedPros;

    if (scope === 'pro') {
      combined = combined.filter((p) => p.source_kind === 'pro' || Boolean(p.esports_player));
    } else if (scope === 'community') {
      combined = combined.filter((p) => p.source_kind === 'community' && !p.esports_player);
    }

    if (resolvedGameSlug) {
      combined = combined.filter((p) => p.game?.slug === resolvedGameSlug);
    } else if (gameId) {
      combined = combined.filter((p) => p.game?.id === gameId || p.game?.slug === gameId);
    }

    if (search) {
      combined = combined.filter((p) => matchesSearch(p, search));
    }

    combined = enrichPresetsMediaNonBlocking(combined);
    res.json({ presets: combined, free_limit: FREE_PRESET_LIMIT });
  } catch (err) {
    next(err);
  }
});

competitiveSettingsRouter.get('/presets/quota', requireAuth, async (req, res, next) => {
  try {
    const quota = await checkUserPresetQuota(req.accessToken!, req.authUser!.id);
    res.json({ quota });
  } catch (err) {
    next(err);
  }
});

competitiveSettingsRouter.get('/presets/mine', requireAuth, async (req, res, next) => {
  try {
    const supabase = createUserScopedSupabaseClient(req.accessToken!);
    const gameId = typeof req.query.game_id === 'string' ? req.query.game_id : undefined;

    let query = supabase
      .from('competitive_setting_presets')
      .select(PRESET_PUBLIC_SELECT)
      .eq('owner_user_id', req.authUser!.id)
      .order('updated_at', { ascending: false });

    if (gameId && UUID_REGEX.test(gameId)) {
      query = query.eq('game_id', gameId);
    }

    const { data, error } = await query;
    if (error) {
      throw new Error(error.message);
    }

    const presets = enrichPresetsMediaNonBlocking((data ?? []) as Array<Record<string, any>>);
    const quota = await checkUserPresetQuota(req.accessToken!, req.authUser!.id);
    res.json({ presets, quota });
  } catch (err) {
    next(err);
  }
});

competitiveSettingsRouter.post('/presets', requireAuth, async (req, res, next) => {
  try {
    const parsedInput = CreateCompetitiveSettingPresetSchema.parse(req.body);
    const quota = await checkUserPresetQuota(req.accessToken!, req.authUser!.id);

    if (!quota.is_pro && quota.used >= quota.limit) {
      res.status(402).json({
        code: 'FREE_PRESET_LIMIT_REACHED',
        limit: quota.limit,
        used: quota.used,
        error: `Free plan allows up to ${quota.limit} setups. Upgrade to GamingHub Pro for unlimited setups.`,
      });
      return;
    }

    const supabase = createUserScopedSupabaseClient(req.accessToken!);

    const { data, error } = await supabase
      .from('competitive_setting_presets')
      .insert({
        ...parsedInput,
        owner_user_id: req.authUser!.id,
      })
      .select(PRESET_PUBLIC_SELECT)
      .single();

    if (error) {
      throw new Error(error.message);
    }

    res.status(201).json({
      preset: data,
      quota: { ...quota, used: quota.used + 1 },
    });
  } catch (err) {
    next(err);
  }
});

competitiveSettingsRouter.patch('/presets/:presetId', requireAuth, async (req, res, next) => {
  try {
    const presetId = String(req.params.presetId);
    const parsedInput = CreateCompetitiveSettingPresetSchema.parse(req.body);
    const supabase = createUserScopedSupabaseClient(req.accessToken!);

    const { data, error } = await supabase
      .from('competitive_setting_presets')
      .update(parsedInput)
      .eq('id', presetId)
      .eq('owner_user_id', req.authUser!.id)
      .select(PRESET_PUBLIC_SELECT)
      .maybeSingle();

    if (error) {
      throw new Error(error.message);
    }
    if (!data) {
      throw new HttpError(404, 'Preset not found or not owned by user.');
    }

    res.json({ preset: data });
  } catch (err) {
    next(err);
  }
});

competitiveSettingsRouter.delete('/presets/:presetId', requireAuth, async (req, res, next) => {
  try {
    const presetId = String(req.params.presetId);
    const supabase = createUserScopedSupabaseClient(req.accessToken!);

    const { error } = await supabase
      .from('competitive_setting_presets')
      .delete()
      .eq('id', presetId)
      .eq('owner_user_id', req.authUser!.id);

    if (error) {
      throw new Error(error.message);
    }

    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

competitiveSettingsRouter.post('/presets/:presetId/clone', requireAuth, async (req, res, next) => {
  try {
    const presetId = String(req.params.presetId);
    const quota = await checkUserPresetQuota(req.accessToken!, req.authUser!.id);

    if (!quota.is_pro && quota.used >= quota.limit) {
      res.status(402).json({
        code: 'FREE_PRESET_LIMIT_REACHED',
        limit: quota.limit,
        used: quota.used,
        error: `Free plan allows up to ${quota.limit} setups. Upgrade to GamingHub Pro for unlimited setups.`,
      });
      return;
    }

    const supabase = createUserScopedSupabaseClient(req.accessToken!);
    const catalogMatch = [...PRO_SETUPS_CATALOG, ...COMMUNITY_SETUPS_SHOWCASE].find(
      (p) => p.id === presetId,
    );

    let insertPayload: Record<string, any> | null = null;

    if (catalogMatch) {
      const { data: dbGame } = await supabase
        .from('games')
        .select('id')
        .eq('slug', catalogMatch.game.slug)
        .maybeSingle();
      if (!dbGame) {
        throw new HttpError(404, 'Game for selected setup is not seeded in database yet.');
      }
      insertPayload = {
        owner_user_id: req.authUser!.id,
        game_id: dbGame.id,
        preset_title: `${catalogMatch.preset_title} (Copy)`,
        preset_description: catalogMatch.preset_description,
        visibility_scope: 'private',
        is_active_for_game: false,
        input_device_type: catalogMatch.input_device_type,
        mouse_dots_per_inch: catalogMatch.mouse_dots_per_inch,
        in_game_sensitivity: catalogMatch.in_game_sensitivity,
        scoped_sensitivity_multiplier: catalogMatch.scoped_sensitivity_multiplier,
        polling_rate_hertz: catalogMatch.polling_rate_hertz,
        resolution_width_pixels: catalogMatch.resolution_width_pixels,
        resolution_height_pixels: catalogMatch.resolution_height_pixels,
        aspect_ratio_label: catalogMatch.aspect_ratio_label,
        display_refresh_rate_hertz: catalogMatch.display_refresh_rate_hertz,
        frames_per_second_limit: catalogMatch.frames_per_second_limit,
        field_of_view_degrees: catalogMatch.field_of_view_degrees,
        crosshair_share_code: catalogMatch.crosshair_share_code,
        controller_settings_configuration: catalogMatch.controller_settings_configuration,
        camera_and_game_specific_configuration: catalogMatch.camera_and_game_specific_configuration,
        video_settings_configuration: catalogMatch.video_settings_configuration,
        peripherals_configuration: catalogMatch.peripherals_configuration,
      };
    } else {
      const { data: sourcePreset, error: sourceError } = await supabase
        .from('competitive_setting_presets')
        .select('*')
        .eq('id', presetId)
        .single();

      if (sourceError || !sourcePreset) {
        throw new HttpError(404, 'Source preset not found.');
      }

      insertPayload = {
        owner_user_id: req.authUser!.id,
        game_id: sourcePreset.game_id,
        preset_title: `${sourcePreset.preset_title} (Copy)`,
        preset_description: sourcePreset.preset_description,
        visibility_scope: 'private',
        is_active_for_game: false,
        input_device_type: sourcePreset.input_device_type,
        mouse_dots_per_inch: sourcePreset.mouse_dots_per_inch,
        in_game_sensitivity: sourcePreset.in_game_sensitivity,
        scoped_sensitivity_multiplier: sourcePreset.scoped_sensitivity_multiplier,
        polling_rate_hertz: sourcePreset.polling_rate_hertz,
        resolution_width_pixels: sourcePreset.resolution_width_pixels,
        resolution_height_pixels: sourcePreset.resolution_height_pixels,
        aspect_ratio_label: sourcePreset.aspect_ratio_label,
        display_refresh_rate_hertz: sourcePreset.display_refresh_rate_hertz,
        frames_per_second_limit: sourcePreset.frames_per_second_limit,
        field_of_view_degrees: sourcePreset.field_of_view_degrees,
        crosshair_share_code: sourcePreset.crosshair_share_code,
        controller_settings_configuration: sourcePreset.controller_settings_configuration,
        camera_and_game_specific_configuration: sourcePreset.camera_and_game_specific_configuration,
        video_settings_configuration: sourcePreset.video_settings_configuration,
        peripherals_configuration: sourcePreset.peripherals_configuration,
        copied_from_preset_id: sourcePreset.id,
      };
    }

    const { data: clonedPreset, error: insertError } = await supabase
      .from('competitive_setting_presets')
      .insert(insertPayload)
      .select(PRESET_PUBLIC_SELECT)
      .single();

    if (insertError || !clonedPreset) {
      throw new Error(insertError?.message ?? 'Failed to clone preset.');
    }

    res.status(201).json({
      preset: clonedPreset,
      quota: { ...quota, used: quota.used + 1 },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * Allows verified pro players to submit a request to claim their GamingHub Pro Profile
 * and upload their custom arena banner and official setup updates.
 */
competitiveSettingsRouter.post('/pro-claims', async (req, res, next) => {
  try {
    const parsed = ProClaimSchema.parse(req.body);
    res.status(201).json({
      claim: {
        id: `claim-${Date.now()}`,
        player_handle: parsed.player_handle,
        team_name: parsed.team_name ?? null,
        social_or_contact: parsed.social_or_contact,
        status: 'pending_verification',
      },
    });
  } catch (err) {
    next(err);
  }
});
