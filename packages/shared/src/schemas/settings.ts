import { z } from 'zod';
import { INPUT_DEVICE_TYPES, PRESET_VISIBILITY_SCOPES } from '../constants/games.js';

export const CreateCompetitiveSettingPresetSchema = z
  .object({
    game_id: z.string().uuid(),
    preset_title: z.string().trim().min(2).max(80),
    preset_description: z.string().trim().max(500).optional(),
    visibility_scope: z.enum(PRESET_VISIBILITY_SCOPES).default('private'),
    is_active_for_game: z.boolean().default(false),
    input_device_type: z.enum(INPUT_DEVICE_TYPES).default('mouse_and_keyboard'),
    mouse_dots_per_inch: z.number().int().min(100).max(30000).nullable().optional(),
    in_game_sensitivity: z.number().positive().max(1000).nullable().optional(),
    scoped_sensitivity_multiplier: z.number().positive().max(10).nullable().optional(),
    polling_rate_hertz: z
      .union([
        z.literal(125),
        z.literal(250),
        z.literal(500),
        z.literal(1000),
        z.literal(2000),
        z.literal(4000),
        z.literal(8000),
      ])
      .nullable()
      .optional(),
    resolution_width_pixels: z.number().int().positive().nullable().optional(),
    resolution_height_pixels: z.number().int().positive().nullable().optional(),
    aspect_ratio_label: z.string().trim().max(20).nullable().optional(),
    display_refresh_rate_hertz: z.number().int().positive().max(1000).nullable().optional(),
    frames_per_second_limit: z.number().int().min(0).max(2000).nullable().optional(),
    field_of_view_degrees: z.number().min(60).max(150).nullable().optional(),
    crosshair_share_code: z.string().trim().max(250).nullable().optional(),
    controller_settings_configuration: z.record(z.unknown()).default({}),
    camera_and_game_specific_configuration: z.record(z.unknown()).default({}),
    video_settings_configuration: z.record(z.unknown()).default({}),
    peripherals_configuration: z.record(z.unknown()).default({}),
  })
  .superRefine((data, context) => {
    if (
      data.input_device_type === 'mouse_and_keyboard' &&
      (data.mouse_dots_per_inch == null || data.in_game_sensitivity == null)
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          'mouse_dots_per_inch and in_game_sensitivity are required when input_device_type is mouse_and_keyboard',
        path: ['mouse_dots_per_inch'],
      });
    }
  });

export type CreateCompetitiveSettingPresetInput = z.infer<
  typeof CreateCompetitiveSettingPresetSchema
>;
