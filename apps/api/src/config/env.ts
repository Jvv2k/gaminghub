import 'dotenv/config';
import { z } from 'zod';

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  CORS_ORIGIN: z.string().default('*'),
  SUPABASE_URL: z.string().url().optional(),
  SUPABASE_PUBLISHABLE_KEY: z.string().min(1).optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
  AI_PROVIDER: z.enum(['gemini', 'openai', 'fallback']).default('gemini'),
  AI_REQUEST_TIMEOUT_MS: z.coerce.number().int().min(1000).max(30000).default(8000),
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().default('gemini-2.5-flash'),
  OPENAI_API_KEY: z.string().optional(),
  OPENAI_MODEL: z.string().default('gpt-4o-mini'),
  PANDASCORE_API_KEY: z.string().optional(),
  LIQUIPEDIA_API_KEY: z.string().optional(),
  LIQUIPEDIA_USER_AGENT: z
    .string()
    .default('GamingHub/1.0 (https://gaminghub.app; contact@gaminghub.app)'),
  ESPORTS_SYNC_INTERVAL_MINUTES: z.coerce.number().int().min(15).max(1440).default(15),
  SYNC_ADMIN_SECRET: z.string().optional(),
  DISCORD_BOT_TOKEN: z.string().optional(),
  DISCORD_GUILD_ID: z.string().optional(),
  DISCORD_SCRIMS_CATEGORY_ID: z.string().optional(),
  DISCORD_INVITE_URL: z.string().url().optional(),
  STEAM_WEB_API_KEY: z.string().optional(),
  RIOT_API_KEY: z.string().optional(),
  TRN_API_KEY: z.string().optional(),
});

export const env = EnvSchema.parse(process.env);
