import { Router } from 'express';
import { createPublicSupabaseClient } from '../../config/supabase.js';
import {
  EXTRA_COMPETITIVE_GAMES,
  FEATURED_RANK_BY_SLUG,
} from '../esports/global-catalog.data.js';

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

    const dbGames = (data ?? []).map((game) => {
      const rank = FEATURED_RANK_BY_SLUG[game.slug] ?? 50;
      return {
        ...game,
        is_featured: Boolean(FEATURED_RANK_BY_SLUG[game.slug]),
        popularity_rank: rank,
      };
    });

    const existingSlugs = new Set(dbGames.map((g) => g.slug));
    const mergedGames = [
      ...dbGames,
      ...EXTRA_COMPETITIVE_GAMES.filter((extra) => !existingSlugs.has(extra.slug)),
    ].sort((a, b) => a.popularity_rank - b.popularity_rank || a.full_name.localeCompare(b.full_name));

    res.json({ games: mergedGames });
  } catch (err) {
    next(err);
  }
});
