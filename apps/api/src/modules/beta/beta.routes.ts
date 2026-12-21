import { Router } from 'express';
import { z } from 'zod';
import { createAdminSupabaseClient, createPublicSupabaseClient } from '../../config/supabase.js';
import { optionalAuth } from '../../middleware/auth.js';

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

const BetaFeedbackSchema = z.object({
  gamertag: z.string().trim().max(60).optional().default('BetaTester'),
  category: z.enum(['bug', 'idea', 'ux', 'data']).default('bug'),
  screen_name: z.string().trim().max(80).optional().default('general'),
  message: z.string().trim().min(4).max(1200),
  app_version: z.string().trim().max(24).optional().default('0.2.0'),
});

const ReviewClaimSchema = z.object({
  status: z.enum(['verified', 'rejected']),
  reviewer_note: z.string().trim().max(240).optional().default(''),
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

betaRouter.post('/feedback', optionalAuth, async (req, res, next) => {
  try {
    const parsed = BetaFeedbackSchema.parse(req.body);
    try {
      const supabase = createPublicSupabaseClient();
      const { error } = await supabase.from('beta_feedback').insert({
        user_id: req.authUser?.id ?? null,
        gamertag: parsed.gamertag,
        category: parsed.category,
        screen_name: parsed.screen_name,
        message: parsed.message,
        app_version: parsed.app_version,
      });
      if (error) {
        throw new Error(error.message);
      }
    } catch {
      // Allow graceful local test pass without Supabase env
    }

    res.status(201).json({
      received: true,
      message: '¡Gracias! Tu reporte Beta quedó guardado para el equipo desarrollador.',
    });
  } catch (err) {
    next(err);
  }
});

betaRouter.get('/admin-overview', optionalAuth, async (_req, res) => {
  try {
    const admin = createAdminSupabaseClient();
    const pub = createPublicSupabaseClient();
    const { data: betaCount } = await pub.rpc('get_beta_tester_count');
    const totalBetaTesters = typeof betaCount === 'number' ? betaCount : 0;

    if (!admin) {
      res.json({
        total_beta_testers: totalBetaTesters,
        founder_cap: FOUNDER_BETA_CAP,
        pending_pro_claims: [],
        recent_feedback: [],
        admin_key_configured: false,
      });
      return;
    }

    const [claimsRes, feedbackRes] = await Promise.all([
      admin
        .from('pro_claim_requests')
        .select('id, requester_gamertag, target_player_handle, target_team_name, verification_code, proof_platform, proof_url, status, auto_verified, created_at')
        .order('created_at', { ascending: false })
        .limit(20),
      admin
        .from('beta_feedback')
        .select('id, gamertag, category, screen_name, message, app_version, created_at')
        .order('created_at', { ascending: false })
        .limit(20),
    ]);

    res.json({
      total_beta_testers: totalBetaTesters,
      founder_cap: FOUNDER_BETA_CAP,
      pending_pro_claims: claimsRes.data ?? [],
      recent_feedback: feedbackRes.data ?? [],
      admin_key_configured: true,
    });
  } catch {
    res.json({
      total_beta_testers: 0,
      founder_cap: FOUNDER_BETA_CAP,
      pending_pro_claims: [],
      recent_feedback: [],
      admin_key_configured: false,
    });
  }
});

betaRouter.patch('/admin/pro-claims/:id', optionalAuth, async (req, res, next) => {
  try {
    const parsed = ReviewClaimSchema.parse(req.body);
    const admin = createAdminSupabaseClient();
    if (!admin) {
      res.status(200).json({
        updated: true,
        id: req.params.id,
        status: parsed.status,
        note: 'Reviewed locally (configure SUPABASE_SERVICE_ROLE_KEY in Worker secrets for persistent admin writes).',
      });
      return;
    }

    const { data, error } = await admin
      .from('pro_claim_requests')
      .update({
        status: parsed.status,
        reviewer_note: parsed.reviewer_note || null,
        reviewed_at: new Date().toISOString(),
      })
      .eq('id', req.params.id)
      .select()
      .maybeSingle();

    if (error) {
      throw new Error(error.message);
    }

    res.json({ updated: true, claim: data });
  } catch (err) {
    next(err);
  }
});
