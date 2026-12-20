import { Router } from 'express';
import { z } from 'zod';
import { createPublicSupabaseClient } from '../../config/supabase.js';

export const betaRouter = Router();

const FOUNDER_BETA_CAP = 14;

const BetaApplySchema = z.object({
  email: z.string().trim().email().max(160),
  gamertag: z.string().trim().min(2).max(48),
  discord_handle: z.string().trim().max(64).optional().default(''),
  platform: z.enum(['android', 'ios', 'both']).default('android'),
  primary_game: z.string().trim().min(2).max(60),
  rank_or_team: z.string().trim().max(80).optional().default(''),
  source_channel: z.string().trim().max(40).optional().default('landing'),
});

betaRouter.get('/status', async (_req, res) => {
  try {
    const supabase = createPublicSupabaseClient();
    const { data, error } = await supabase.rpc('get_beta_tester_count');
    const totalRegistered = !error && typeof data === 'number' ? data : 0;
    res.json({
      total_registered: totalRegistered,
      founder_cap: FOUNDER_BETA_CAP,
      spots_remaining: Math.max(0, FOUNDER_BETA_CAP - totalRegistered),
      beta_open: true,
    });
  } catch {
    res.json({
      total_registered: 0,
      founder_cap: FOUNDER_BETA_CAP,
      spots_remaining: FOUNDER_BETA_CAP,
      beta_open: true,
    });
  }
});

betaRouter.post('/apply', async (req, res, next) => {
  try {
    const parsed = BetaApplySchema.parse(req.body);
    const normalizedEmail = parsed.email.toLowerCase();

    const supabase = createPublicSupabaseClient();
    const { error } = await supabase.from('beta_testers').insert({
      email: normalizedEmail,
      gamertag: parsed.gamertag,
      discord_handle: parsed.discord_handle || null,
      platform: parsed.platform,
      primary_game: parsed.primary_game,
      rank_or_team: parsed.rank_or_team || null,
      source_channel: parsed.source_channel || 'landing',
    });

    if (error) {
      if (error.code === '23505') {
        const { data: countData } = await supabase.rpc('get_beta_tester_count');
        const total = typeof countData === 'number' ? countData : 1;
        res.status(200).json({
          registered: true,
          already_registered: true,
          message: 'Este correo ya está registrado en la Beta Fundadora de GamingHub.',
          total_registered: total,
          founder_cap: FOUNDER_BETA_CAP,
          spots_remaining: Math.max(0, FOUNDER_BETA_CAP - total),
        });
        return;
      }
      throw new Error(error.message);
    }

    const { data: countData } = await supabase.rpc('get_beta_tester_count');
    const total = typeof countData === 'number' ? countData : 1;

    res.status(201).json({
      registered: true,
      already_registered: false,
      message: `¡Lugar reservado para ${parsed.gamertag}! Te enviaremos el enlace de instalación y acceso al canal de beta testers.`,
      total_registered: total,
      founder_cap: FOUNDER_BETA_CAP,
      spots_remaining: Math.max(0, FOUNDER_BETA_CAP - total),
    });
  } catch (err) {
    next(err);
  }
});
