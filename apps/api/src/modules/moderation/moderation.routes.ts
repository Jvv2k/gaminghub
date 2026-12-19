import { Router } from 'express';
import { z } from 'zod';
import { createUserScopedSupabaseClient } from '../../config/supabase.js';
import { requireAuth } from '../../middleware/auth.js';

export const moderationRouter = Router();

const CreateContentReportSchema = z.object({
  reported_entity_type: z.enum(['setting_preset', 'user_profile']),
  reported_entity_id: z.string().uuid(),
  reason_category: z.enum([
    'inappropriate_media',
    'spam',
    'harassment',
    'misleading_content',
    'other',
  ]),
  additional_details_text: z.string().trim().max(500).optional(),
});

moderationRouter.post('/reports', requireAuth, async (req, res, next) => {
  try {
    const parsedInput = CreateContentReportSchema.parse(req.body);
    const supabase = createUserScopedSupabaseClient(req.accessToken!);

    const { data, error } = await supabase
      .from('content_reports')
      .insert({
        reporter_user_id: req.authUser!.id,
        ...parsedInput,
      })
      .select()
      .single();

    if (error) {
      throw new Error(error.message);
    }

    res.status(201).json({ report: data });
  } catch (err) {
    next(err);
  }
});
