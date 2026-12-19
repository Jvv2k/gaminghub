import { Router } from 'express';
import { CreateCompetitiveSettingPresetSchema } from '@gaminghub/shared';
import { env } from '../../config/env.js';
import {
  createPublicSupabaseClient,
  createUserScopedSupabaseClient,
} from '../../config/supabase.js';
import { requireAuth } from '../../middleware/auth.js';
import { HttpError } from '../../middleware/error-handler.js';
import { esportsMediaResolver, toProxiedMediaPath } from '../esports/media-resolver.service.js';

export const competitiveSettingsRouter = Router();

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
    primary_role,
    photo_image_address,
    current_roster:esports_rosters (
      organization:esports_organizations (id, full_name, short_tag, logo_image_address)
    )
  )
`;

competitiveSettingsRouter.get('/presets/public', async (req, res, next) => {
  try {
    const supabase = createPublicSupabaseClient();
    const gameId = typeof req.query.game_id === 'string' ? req.query.game_id : undefined;

    let query = supabase
      .from('competitive_setting_presets')
      .select(PRESET_PUBLIC_SELECT)
      .eq('visibility_scope', 'public')
      .order('created_at', { ascending: false })
      .limit(50);

    if (gameId) {
      query = query.eq('game_id', gameId);
    }

    const { data, error } = await query;
    if (error) {
      throw new Error(error.message);
    }

    let presets = data ?? [];
    if (env.NODE_ENV !== 'test' && presets.length > 0) {
      const playerInputs = (presets as Array<Record<string, any>>)
        .filter((p) => p.esports_player?.in_game_handle)
        .map((p) => ({
          in_game_handle: p.esports_player.in_game_handle,
          photo_image_address: p.esports_player.photo_image_address,
          game_slug: p.game?.slug ?? null,
        }));
      const orgInputs = (presets as Array<Record<string, any>>)
        .map((p) => p.esports_player?.current_roster?.organization)
        .filter(Boolean);
      const [photoMap, logoMap] = await Promise.all([
        esportsMediaResolver.warmPlayers(playerInputs),
        esportsMediaResolver.warmOrganizations(orgInputs),
      ]);
      presets = (presets as Array<Record<string, any>>).map((preset) => {
        if (!preset.esports_player) return preset;
        const org = preset.esports_player.current_roster?.organization;
        return {
          ...preset,
          esports_player: {
            ...preset.esports_player,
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
      }) as typeof presets;
    }

    res.json({ presets });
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

    if (gameId) {
      query = query.eq('game_id', gameId);
    }

    const { data, error } = await query;
    if (error) {
      throw new Error(error.message);
    }

    let presets = data ?? [];
    if (env.NODE_ENV !== 'test' && presets.length > 0) {
      const playerInputs = (presets as Array<Record<string, any>>)
        .filter((p) => p.esports_player?.in_game_handle)
        .map((p) => ({
          in_game_handle: p.esports_player.in_game_handle,
          photo_image_address: p.esports_player.photo_image_address,
          game_slug: p.game?.slug ?? null,
        }));
      const orgInputs = (presets as Array<Record<string, any>>)
        .map((p) => p.esports_player?.current_roster?.organization)
        .filter(Boolean);
      const [photoMap, logoMap] = await Promise.all([
        esportsMediaResolver.warmPlayers(playerInputs),
        esportsMediaResolver.warmOrganizations(orgInputs),
      ]);
      presets = (presets as Array<Record<string, any>>).map((preset) => {
        if (!preset.esports_player) return preset;
        const org = preset.esports_player.current_roster?.organization;
        return {
          ...preset,
          esports_player: {
            ...preset.esports_player,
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
      }) as typeof presets;
    }

    res.json({ presets });
  } catch (err) {
    next(err);
  }
});

competitiveSettingsRouter.post('/presets', requireAuth, async (req, res, next) => {
  try {
    const parsedInput = CreateCompetitiveSettingPresetSchema.parse(req.body);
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

    res.status(201).json({ preset: data });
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
    const supabase = createUserScopedSupabaseClient(req.accessToken!);

    const { data: sourcePreset, error: sourceError } = await supabase
      .from('competitive_setting_presets')
      .select('*')
      .eq('id', presetId)
      .single();

    if (sourceError || !sourcePreset) {
      throw new HttpError(404, 'Source preset not found.');
    }

    const { data: clonedPreset, error: insertError } = await supabase
      .from('competitive_setting_presets')
      .insert({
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
      })
      .select(PRESET_PUBLIC_SELECT)
      .single();

    if (insertError || !clonedPreset) {
      throw new Error(insertError?.message ?? 'Failed to clone preset.');
    }

    res.status(201).json({ preset: clonedPreset });
  } catch (err) {
    next(err);
  }
});
