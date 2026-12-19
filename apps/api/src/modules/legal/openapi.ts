export const OPENAPI_DOCUMENT = {
  openapi: '3.1.0',
  info: {
    title: 'GamingHub API',
    version: '1.0.0',
    description:
      'Modular REST API for GamingHub: Esports Tracker & Home Widgets, Competitive Settings Hub, Scrimmage Analytics, AI Routine Coach with Deterministic Fallback, and Pro Profile Media.',
  },
  servers: [{ url: 'http://localhost:4000', description: 'Local Development Server' }],
  components: {
    securitySchemes: {
      BearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
  },
  paths: {
    '/health': { get: { summary: 'API health & active AI provider check' } },
    '/api/v1/games': { get: { summary: 'List the 6 supported competitive games' } },
    '/api/v1/profile/me': {
      get: { summary: 'Get or initialize authenticated user profile & Pro entitlements', security: [{ BearerAuth: [] }] },
      patch: { summary: 'Update profile fields and static/animated avatar or cover banner', security: [{ BearerAuth: [] }] },
      delete: { summary: 'Permanently delete user account, profile media, and all user data (Apple 5.1.1(v))', security: [{ BearerAuth: [] }] },
    },
    '/api/v1/esports/matches': { get: { summary: 'List live and scheduled matches (supports game_id, status, following_only)' } },
    '/api/v1/esports/follows': {
      get: { summary: 'List followed organizations, rosters, and players', security: [{ BearerAuth: [] }] },
      post: { summary: 'Follow or update alert/widget settings for an entity', security: [{ BearerAuth: [] }] },
    },
    '/api/v1/esports/widget-snapshot': {
      get: { summary: 'Compact Home Screen Widget snapshot for iOS WidgetKit & Android Glance', security: [{ BearerAuth: [] }] },
    },
    '/api/v1/settings/presets/public': { get: { summary: 'List Pro & community competitive presets' } },
    '/api/v1/settings/presets/mine': { get: { summary: 'List personal competitive presets', security: [{ BearerAuth: [] }] } },
    '/api/v1/settings/presets': { post: { summary: 'Create a KBM, Controller, or Hybrid preset', security: [{ BearerAuth: [] }] } },
    '/api/v1/settings/presets/{presetId}/clone': { post: { summary: 'Clone a public/Pro preset into personal hub', security: [{ BearerAuth: [] }] } },
    '/api/v1/scrimmages': {
      get: { summary: 'List scrimmage matches & player performances', security: [{ BearerAuth: [] }] },
      post: { summary: 'Record a scrimmage match with player stats', security: [{ BearerAuth: [] }] },
    },
    '/api/v1/scrimmages/stats/summary': {
      get: { summary: 'Aggregated win rate, KDA, ADR, HS%, map breakdown, and role breakdown', security: [{ BearerAuth: [] }] },
    },
    '/api/v1/coaching/routines': { get: { summary: 'List saved AI training routines and exercise progress', security: [{ BearerAuth: [] }] } },
    '/api/v1/coaching/routines/generate': {
      post: { summary: 'Generate & persist structured routine grounded in recent scrims (Gemini/OpenAI + Fallback)', security: [{ BearerAuth: [] }] },
    },
    '/api/v1/coaching/exercises/{exerciseId}': {
      patch: { summary: 'Toggle exercise completion and auto-sync parent plan status', security: [{ BearerAuth: [] }] },
    },
    '/api/v1/moderation/reports': {
      post: { summary: 'Report inappropriate UGC preset or profile (Apple 1.2 / Play UGC)', security: [{ BearerAuth: [] }] },
    },
    '/legal/privacy': { get: { summary: 'Public Privacy Policy HTML page' } },
    '/legal/terms': { get: { summary: 'Public Terms of Use (EULA) HTML page' } },
    '/legal/account-deletion': { get: { summary: 'Public Account Deletion instructions page (Google Play)' } },
  },
};
