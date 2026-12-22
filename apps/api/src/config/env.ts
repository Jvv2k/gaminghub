import { z } from 'zod';

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  CORS_ORIGIN: z.string().default('*'),
  SUPABASE_URL: z.string().url().optional(),
  SUPABASE_PUBLISHABLE_KEY: z.string().min(1).optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
  AI_PROVIDER: z.enum(['gemini', 'openai', 'cloudflare', 'fallback']).default('gemini'),
  AI_REQUEST_TIMEOUT_MS: z.coerce.number().int().min(1000).max(30000).default(8000),
  CLOUDFLARE_AI_MODEL: z.string().default('@cf/meta/llama-3.3-70b-instruct-fp8-fast'),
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
  REVENUECAT_WEBHOOK_SECRET: z.string().optional(),
  DISCORD_BOT_TOKEN: z.string().optional(),
  DISCORD_GUILD_ID: z.string().optional(),
  DISCORD_SCRIMS_CATEGORY_ID: z.string().optional(),
  DISCORD_INVITE_URL: z.string().url().optional(),
  DISCORD_CLIENT_ID: z.string().optional(),
  DISCORD_CLIENT_SECRET: z.string().optional(),
  TWITCH_CLIENT_ID: z.string().optional(),
  TWITCH_CLIENT_SECRET: z.string().optional(),
  BATTLENET_CLIENT_ID: z.string().optional(),
  BATTLENET_CLIENT_SECRET: z.string().optional(),
  X_CLIENT_ID: z.string().optional(),
  X_CLIENT_SECRET: z.string().optional(),
  GOOGLE_OAUTH_CLIENT_ID: z.string().optional(),
  GOOGLE_OAUTH_CLIENT_SECRET: z.string().optional(),
  API_PUBLIC_URL: z.string().url().optional(),
  STEAM_WEB_API_KEY: z.string().optional(),
  RIOT_API_KEY: z.string().optional(),
  RIOT_CLIENT_ID: z.string().optional(),
  RIOT_CLIENT_SECRET: z.string().optional(),
  RIOT_VERIFICATION_TOKEN: z.string().optional(),
  EPIC_CLIENT_ID: z.string().optional(),
  EPIC_CLIENT_SECRET: z.string().optional(),
  EPIC_DEPLOYMENT_ID: z.string().optional(),
  TRN_API_KEY: z.string().optional(),
});

export type AppEnv = z.infer<typeof EnvSchema>;

function normalizeSource(source: Record<string, unknown>): Record<string, string | undefined> {
  const cleaned: Record<string, string | undefined> = {};
  for (const [key, value] of Object.entries(source)) {
    if (typeof value === 'string') {
      cleaned[key] = value.trim() === '' ? undefined : value;
    }
  }
  return cleaned;
}

const initialProcessEnv =
  typeof process !== 'undefined' && process.env
    ? (process.env as Record<string, unknown>)
    : {};

export const env: AppEnv = EnvSchema.parse(normalizeSource(initialProcessEnv));

export function hydrateRuntimeEnv(bindings: Record<string, unknown>): AppEnv {
  const merged = {
    ...normalizeSource(
      typeof process !== 'undefined' && process.env
        ? (process.env as Record<string, unknown>)
        : {},
    ),
    ...normalizeSource(bindings),
  };

  const parsed = EnvSchema.parse(merged);
  Object.assign(env, parsed);
  return env;
}
