import { Router } from 'express';
import { createPublicSupabaseClient } from '../../config/supabase.js';

export const gamesRouter = Router();

gamesRouter.get('/', async (_req, res, next) => {
  try {
    const supabase = createPublicSupabaseClient();
    const { data, error } = await supabase
      .from('games')
      .select(
        'id, slug, full_name, genre, publisher_name, supports_crosshair_codes, supports_controller_input, supports_camera_settings, available_roles, available_maps',
      )
      .eq('is_active', true)
      .order('full_name', { ascending: true });

    if (error) {
      throw new Error(error.message);
    }

    res.json({ games: data ?? [] });
  } catch (err) {
    next(err);
  }
});
