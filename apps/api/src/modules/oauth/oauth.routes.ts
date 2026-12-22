import { Router } from 'express';
import { env } from '../../config/env.js';

export const oauthRouter = Router();

const DEFAULT_APP_CALLBACK = 'gaminghub://oauth-callback';

function getApiPublicUrl(req: { protocol: string; get: (h: string) => string | undefined }): string {
  if (env.API_PUBLIC_URL) return env.API_PUBLIC_URL.replace(/\/$/, '');
  const host = req.get('host');
  if (host) {
    const proto = host.includes('localhost') || host.includes('127.0.0.1') ? 'http' : 'https';
    return `${proto}://${host}`;
  }
  return 'https://gaminghub-api.gaminghub-api.workers.dev';
}

function isSafeAppRedirect(raw?: string): string {
  if (!raw) return DEFAULT_APP_CALLBACK;
  if (raw.startsWith('gaminghub://') || raw.startsWith('exp://')) {
    return raw;
  }
  return DEFAULT_APP_CALLBACK;
}

function appendParams(baseUrl: string, params: Record<string, string>): string {
  const sep = baseUrl.includes('?') ? '&' : '?';
  const qs = new URLSearchParams(params).toString();
  return `${baseUrl}${sep}${qs}`;
}

function encodeBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function generatePkcePair(): Promise<{ verifier: string; challenge: string }> {
  const randomBytes = new Uint8Array(32);
  globalThis.crypto.getRandomValues(randomBytes);
  const verifier = encodeBase64Url(randomBytes);
  const digest = await globalThis.crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(verifier),
  );
  const challenge = encodeBase64Url(new Uint8Array(digest));
  return { verifier, challenge };
}

function encodeStatePayload(payload: Record<string, string>): string {
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  return encodeBase64Url(bytes);
}

function decodeStatePayload(raw?: string): Record<string, string> {
  if (!raw) return {};
  try {
    const padded = raw.replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (padded.length % 4)) % 4;
    const json = atob(`${padded}${'='.repeat(padLen)}`);
    const parsed = JSON.parse(json) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, string>) : {};
  } catch {
    return { r: raw };
  }
}

function extractXmlTag(xml: string, tag: string): string | null {
  const cdata = xml.match(new RegExp(`<${tag}><!\\[CDATA\\[([\\s\\S]*?)\\]\\]><\\/${tag}>`, 'i'));
  if (cdata?.[1]) return cdata[1].trim();
  const plain = xml.match(new RegExp(`<${tag}>([^<]+)<\\/${tag}>`, 'i'));
  return plain?.[1]?.trim() ?? null;
}

function extractSteamTopGamesFromXml(xml: string): Array<{ name: string; hours: string }> {
  const results: Array<{ name: string; hours: string }> = [];
  const blocks = xml.match(/<mostPlayedGame>[\s\S]*?<\/mostPlayedGame>/gi) ?? [];
  for (const block of blocks.slice(0, 3)) {
    const name = extractXmlTag(block, 'gameName');
    const hours = extractXmlTag(block, 'hoursPlayed') ?? extractXmlTag(block, 'hoursOnRecord') ?? '';
    if (name) {
      results.push({ name, hours: hours ? `${hours}h` : 'Reciente' });
    }
  }
  return results;
}

/**
 * Reports which real OAuth / OpenID providers are live right now.
 * Steam OpenID 2.0 works out-of-the-box with zero API key needed!
 */
oauthRouter.get('/providers', (_req, res) => {
  res.json({
    providers: [
      {
        id: 'steam',
        name: 'Steam',
        oauth_ready: true,
        protocol: 'openid_2',
        scopes: ['openid', 'public_profile_top_games'],
        notes: 'Inicio de sesión oficial de Steam activo (detecta tu perfil y Top 3 juegos).',
      },
      {
        id: 'discord',
        name: 'Discord',
        oauth_ready: Boolean(env.DISCORD_CLIENT_ID && env.DISCORD_CLIENT_SECRET),
        protocol: 'oauth2',
        scopes: ['identify', 'connections'],
        notes: 'Al activarse con DISCORD_CLIENT_ID/SECRET importa automáticamente Steam, Riot, Xbox, PSN, Epic, Twitch y X verificados.',
      },
      {
        id: 'twitch',
        name: 'Twitch',
        oauth_ready: Boolean(env.TWITCH_CLIENT_ID && env.TWITCH_CLIENT_SECRET),
        protocol: 'oauth2',
        scopes: ['user:read:email'],
        notes: 'Requiere TWITCH_CLIENT_ID y TWITCH_CLIENT_SECRET (gratis en dev.twitch.tv).',
      },
      {
        id: 'battlenet',
        name: 'Battle.net',
        oauth_ready: Boolean(env.BATTLENET_CLIENT_ID && env.BATTLENET_CLIENT_SECRET),
        protocol: 'oauth2',
        scopes: ['openid'],
        notes: 'Requiere BATTLENET_CLIENT_ID y BATTLENET_CLIENT_SECRET (gratis en develop.battle.net).',
      },
      {
        id: 'x',
        name: 'X / Twitter',
        oauth_ready: Boolean(env.X_CLIENT_ID && env.X_CLIENT_SECRET),
        protocol: 'oauth2',
        scopes: ['users.read'],
        notes: 'Requiere X_CLIENT_ID y X_CLIENT_SECRET (developer.x.com).',
      },
      {
        id: 'youtube',
        name: 'YouTube',
        oauth_ready: Boolean(env.GOOGLE_OAUTH_CLIENT_ID && env.GOOGLE_OAUTH_CLIENT_SECRET),
        protocol: 'oauth2',
        scopes: ['https://www.googleapis.com/auth/youtube.readonly'],
        notes: 'Requiere GOOGLE_OAUTH_CLIENT_ID y GOOGLE_OAUTH_CLIENT_SECRET (Google Cloud Console).',
      },
      {
        id: 'riot',
        name: 'Riot Games (RSO)',
        oauth_ready: Boolean(env.RIOT_CLIENT_ID && env.RIOT_CLIENT_SECRET),
        protocol: 'oauth2',
        scopes: ['openid', 'cpid'],
        notes: 'Requiere aprobación de Production API Key + Riot Sign On (RIOT_CLIENT_ID y RIOT_CLIENT_SECRET).',
      },
      {
        id: 'epic',
        name: 'Epic Games',
        oauth_ready: Boolean(env.EPIC_CLIENT_ID && env.EPIC_CLIENT_SECRET),
        protocol: 'oauth2',
        scopes: ['basic_profile'],
        notes: 'Requiere Epic Account Services Brand Review (EPIC_CLIENT_ID y EPIC_CLIENT_SECRET).',
      },
    ],
  });
});

/**
 * REAL STEAM OPENID 2.0 LOGIN (works immediately with zero client secret!)
 */
oauthRouter.get('/steam/start', (req, res) => {
  const apiBase = getApiPublicUrl(req);
  const appRedirect = isSafeAppRedirect(
    typeof req.query.redirect_uri === 'string' ? req.query.redirect_uri : undefined,
  );
  const returnTo = `${apiBase}/api/v1/oauth/steam/callback?app_redirect=${encodeURIComponent(appRedirect)}`;

  const steamUrl = new URL('https://steamcommunity.com/openid/login');
  steamUrl.searchParams.set('openid.ns', 'http://specs.openid.net/auth/2.0');
  steamUrl.searchParams.set('openid.mode', 'checkid_setup');
  steamUrl.searchParams.set('openid.return_to', returnTo);
  steamUrl.searchParams.set('openid.realm', apiBase);
  steamUrl.searchParams.set('openid.identity', 'http://specs.openid.net/auth/2.0/identifier_select');
  steamUrl.searchParams.set('openid.claimed_id', 'http://specs.openid.net/auth/2.0/identifier_select');

  res.redirect(steamUrl.toString());
});

oauthRouter.get('/steam/callback', async (req, res) => {
  const appRedirect = isSafeAppRedirect(
    typeof req.query.app_redirect === 'string' ? req.query.app_redirect : undefined,
  );

  try {
    const claimedId = typeof req.query['openid.claimed_id'] === 'string' ? req.query['openid.claimed_id'] : '';
    const match = claimedId.match(/\/openid\/id\/(\d{15,22})$/);
    if (!match?.[1]) {
      res.redirect(appendParams(appRedirect, { provider: 'steam', status: 'error', reason: 'missing_steam_id' }));
      return;
    }

    // Verify OpenID 2.0 cryptographic assertion directly with Steam
    const verifyBody = new URLSearchParams();
    for (const [k, v] of Object.entries(req.query)) {
      if (k.startsWith('openid.') && typeof v === 'string') {
        verifyBody.set(k, v);
      }
    }
    verifyBody.set('openid.mode', 'check_authentication');

    const verifyRes = await fetch('https://steamcommunity.com/openid/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: verifyBody.toString(),
    });
    const verifyText = await verifyRes.text();
    if (!verifyText.includes('is_valid:true')) {
      res.redirect(appendParams(appRedirect, { provider: 'steam', status: 'error', reason: 'invalid_signature' }));
      return;
    }

    const steamId = match[1];
    let handle = steamId;
    let topGamesJson = '[]';

    // Fetch public Steam XML profile (persona name + Top 3 most played games, zero API key needed!)
    try {
      const xmlRes = await fetch(`https://steamcommunity.com/profiles/${steamId}/?xml=1`, {
        headers: { 'User-Agent': env.LIQUIPEDIA_USER_AGENT },
      });
      if (xmlRes.ok) {
        const xml = await xmlRes.text();
        const persona = extractXmlTag(xml, 'steamID');
        if (persona) handle = persona;
        const topGames = extractSteamTopGamesFromXml(xml);
        if (topGames.length > 0) topGamesJson = JSON.stringify(topGames);
      }
    } catch {
      // Non-fatal: still verified SteamID64
    }

    res.redirect(
      appendParams(appRedirect, {
        provider: 'steam',
        status: 'connected',
        handle,
        external_id: steamId,
        top_games: topGamesJson,
      }),
    );
  } catch {
    res.redirect(appendParams(appRedirect, { provider: 'steam', status: 'error', reason: 'callback_failed' }));
  }
});

/**
 * REAL DISCORD OAUTH 2.0 LOGIN (identify + connections -> imports Steam/Riot/Xbox/PSN/Epic/Twitch/X!)
 */
oauthRouter.get('/discord/start', (req, res) => {
  const appRedirect = isSafeAppRedirect(
    typeof req.query.redirect_uri === 'string' ? req.query.redirect_uri : undefined,
  );
  if (!env.DISCORD_CLIENT_ID || !env.DISCORD_CLIENT_SECRET) {
    res.redirect(
      appendParams(appRedirect, {
        provider: 'discord',
        status: 'needs_config',
        reason: 'DISCORD_CLIENT_ID_not_configured',
      }),
    );
    return;
  }

  const apiBase = getApiPublicUrl(req);
  const callbackUrl = `${apiBase}/api/v1/oauth/discord/callback`;
  const url = new URL('https://discord.com/api/oauth2/authorize');
  url.searchParams.set('client_id', env.DISCORD_CLIENT_ID);
  url.searchParams.set('redirect_uri', callbackUrl);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', 'identify connections');
  url.searchParams.set('state', encodeURIComponent(appRedirect));

  res.redirect(url.toString());
});

oauthRouter.get('/discord/callback', async (req, res) => {
  const rawState = typeof req.query.state === 'string' ? decodeURIComponent(req.query.state) : undefined;
  const appRedirect = isSafeAppRedirect(rawState);
  const code = typeof req.query.code === 'string' ? req.query.code : '';

  if (!code || !env.DISCORD_CLIENT_ID || !env.DISCORD_CLIENT_SECRET) {
    res.redirect(appendParams(appRedirect, { provider: 'discord', status: 'error', reason: 'missing_code' }));
    return;
  }

  try {
    const apiBase = getApiPublicUrl(req);
    const tokenRes = await fetch('https://discord.com/api/oauth2/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: env.DISCORD_CLIENT_ID,
        client_secret: env.DISCORD_CLIENT_SECRET,
        grant_type: 'authorization_code',
        code,
        redirect_uri: `${apiBase}/api/v1/oauth/discord/callback`,
      }).toString(),
    });
    if (!tokenRes.ok) {
      res.redirect(appendParams(appRedirect, { provider: 'discord', status: 'error', reason: 'token_exchange_failed' }));
      return;
    }

    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    const accessToken = tokenJson.access_token;
    if (!accessToken) {
      res.redirect(appendParams(appRedirect, { provider: 'discord', status: 'error', reason: 'no_token' }));
      return;
    }

    const [meRes, connRes] = await Promise.all([
      fetch('https://discord.com/api/users/@me', { headers: { Authorization: `Bearer ${accessToken}` } }),
      fetch('https://discord.com/api/users/@me/connections', { headers: { Authorization: `Bearer ${accessToken}` } }),
    ]);

    const me = (await meRes.json()) as { id?: string; username?: string; global_name?: string };
    const conns = connRes.ok
      ? ((await connRes.json()) as Array<{ type: string; name: string; verified?: boolean }>)
      : [];

    const imported = conns
      .filter((c) => c.verified !== false)
      .slice(0, 8)
      .map((c) => ({ type: c.type, name: c.name }));

    res.redirect(
      appendParams(appRedirect, {
        provider: 'discord',
        status: 'connected',
        handle: `@${me.username || me.global_name || 'discord'}`,
        external_id: me.id || '',
        connections: JSON.stringify(imported),
      }),
    );
  } catch {
    res.redirect(appendParams(appRedirect, { provider: 'discord', status: 'error', reason: 'callback_failed' }));
  }
});

/**
 * REAL TWITCH OAUTH 2.0 LOGIN
 */
oauthRouter.get('/twitch/start', (req, res) => {
  const appRedirect = isSafeAppRedirect(
    typeof req.query.redirect_uri === 'string' ? req.query.redirect_uri : undefined,
  );
  if (!env.TWITCH_CLIENT_ID || !env.TWITCH_CLIENT_SECRET) {
    res.redirect(
      appendParams(appRedirect, {
        provider: 'twitch',
        status: 'needs_config',
        reason: 'TWITCH_CLIENT_ID_not_configured',
      }),
    );
    return;
  }

  const apiBase = getApiPublicUrl(req);
  const url = new URL('https://id.twitch.tv/oauth2/authorize');
  url.searchParams.set('client_id', env.TWITCH_CLIENT_ID);
  url.searchParams.set('redirect_uri', `${apiBase}/api/v1/oauth/twitch/callback`);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', 'user:read:email');
  url.searchParams.set('state', encodeURIComponent(appRedirect));

  res.redirect(url.toString());
});

oauthRouter.get('/twitch/callback', async (req, res) => {
  const rawState = typeof req.query.state === 'string' ? decodeURIComponent(req.query.state) : undefined;
  const appRedirect = isSafeAppRedirect(rawState);
  const code = typeof req.query.code === 'string' ? req.query.code : '';

  if (!code || !env.TWITCH_CLIENT_ID || !env.TWITCH_CLIENT_SECRET) {
    res.redirect(appendParams(appRedirect, { provider: 'twitch', status: 'error', reason: 'missing_code' }));
    return;
  }

  try {
    const apiBase = getApiPublicUrl(req);
    const tokenRes = await fetch('https://id.twitch.tv/oauth2/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: env.TWITCH_CLIENT_ID,
        client_secret: env.TWITCH_CLIENT_SECRET,
        code,
        grant_type: 'authorization_code',
        redirect_uri: `${apiBase}/api/v1/oauth/twitch/callback`,
      }).toString(),
    });
    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    if (!tokenJson.access_token) {
      res.redirect(appendParams(appRedirect, { provider: 'twitch', status: 'error', reason: 'no_token' }));
      return;
    }

    const userRes = await fetch('https://api.twitch.tv/helix/users', {
      headers: {
        Authorization: `Bearer ${tokenJson.access_token}`,
        'Client-Id': env.TWITCH_CLIENT_ID,
      },
    });
    const userJson = (await userRes.json()) as { data?: Array<{ id: string; login: string; display_name: string }> };
    const profile = userJson.data?.[0];

    res.redirect(
      appendParams(appRedirect, {
        provider: 'twitch',
        status: 'connected',
        handle: profile?.login || profile?.display_name || 'twitch',
        external_id: profile?.id || '',
      }),
    );
  } catch {
    res.redirect(appendParams(appRedirect, { provider: 'twitch', status: 'error', reason: 'callback_failed' }));
  }
});

/**
 * REAL BATTLE.NET OAUTH 2.0 LOGIN (returns official BattleTag)
 */
oauthRouter.get('/battlenet/start', (req, res) => {
  const appRedirect = isSafeAppRedirect(
    typeof req.query.redirect_uri === 'string' ? req.query.redirect_uri : undefined,
  );
  if (!env.BATTLENET_CLIENT_ID || !env.BATTLENET_CLIENT_SECRET) {
    res.redirect(
      appendParams(appRedirect, {
        provider: 'battlenet',
        status: 'needs_config',
        reason: 'BATTLENET_CLIENT_ID_not_configured',
      }),
    );
    return;
  }

  const apiBase = getApiPublicUrl(req);
  const url = new URL('https://oauth.battle.net/authorize');
  url.searchParams.set('client_id', env.BATTLENET_CLIENT_ID);
  url.searchParams.set('redirect_uri', `${apiBase}/api/v1/oauth/battlenet/callback`);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', 'openid');
  url.searchParams.set('state', encodeStatePayload({ r: appRedirect }));

  res.redirect(url.toString());
});

oauthRouter.get('/battlenet/callback', async (req, res) => {
  const stateData = decodeStatePayload(
    typeof req.query.state === 'string' ? req.query.state : undefined,
  );
  const appRedirect = isSafeAppRedirect(stateData.r);
  const code = typeof req.query.code === 'string' ? req.query.code : '';

  if (!code || !env.BATTLENET_CLIENT_ID || !env.BATTLENET_CLIENT_SECRET) {
    res.redirect(appendParams(appRedirect, { provider: 'battlenet', status: 'error', reason: 'missing_code' }));
    return;
  }

  try {
    const apiBase = getApiPublicUrl(req);
    const basicAuth = btoa(`${env.BATTLENET_CLIENT_ID}:${env.BATTLENET_CLIENT_SECRET}`);
    const tokenRes = await fetch('https://oauth.battle.net/token', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basicAuth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: `${apiBase}/api/v1/oauth/battlenet/callback`,
      }).toString(),
    });

    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    if (!tokenJson.access_token) {
      res.redirect(appendParams(appRedirect, { provider: 'battlenet', status: 'error', reason: 'no_token' }));
      return;
    }

    const userRes = await fetch('https://oauth.battle.net/userinfo', {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    });
    const userJson = (await userRes.json()) as { id?: number | string; sub?: string; battletag?: string };

    res.redirect(
      appendParams(appRedirect, {
        provider: 'battlenet',
        status: 'connected',
        handle: userJson.battletag || String(userJson.id ?? 'battlenet'),
        external_id: String(userJson.sub ?? userJson.id ?? ''),
      }),
    );
  } catch {
    res.redirect(appendParams(appRedirect, { provider: 'battlenet', status: 'error', reason: 'callback_failed' }));
  }
});

/**
 * REAL YOUTUBE / GOOGLE OAUTH 2.0 LOGIN (youtube.readonly -> channel handle)
 */
oauthRouter.get('/youtube/start', (req, res) => {
  const appRedirect = isSafeAppRedirect(
    typeof req.query.redirect_uri === 'string' ? req.query.redirect_uri : undefined,
  );
  if (!env.GOOGLE_OAUTH_CLIENT_ID || !env.GOOGLE_OAUTH_CLIENT_SECRET) {
    res.redirect(
      appendParams(appRedirect, {
        provider: 'youtube',
        status: 'needs_config',
        reason: 'GOOGLE_OAUTH_CLIENT_ID_not_configured',
      }),
    );
    return;
  }

  const apiBase = getApiPublicUrl(req);
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.searchParams.set('client_id', env.GOOGLE_OAUTH_CLIENT_ID);
  url.searchParams.set('redirect_uri', `${apiBase}/api/v1/oauth/youtube/callback`);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', 'https://www.googleapis.com/auth/youtube.readonly');
  url.searchParams.set('access_type', 'online');
  url.searchParams.set('prompt', 'select_account');
  url.searchParams.set('state', encodeStatePayload({ r: appRedirect }));

  res.redirect(url.toString());
});

oauthRouter.get('/youtube/callback', async (req, res) => {
  const stateData = decodeStatePayload(
    typeof req.query.state === 'string' ? req.query.state : undefined,
  );
  const appRedirect = isSafeAppRedirect(stateData.r);
  const code = typeof req.query.code === 'string' ? req.query.code : '';

  if (!code || !env.GOOGLE_OAUTH_CLIENT_ID || !env.GOOGLE_OAUTH_CLIENT_SECRET) {
    res.redirect(appendParams(appRedirect, { provider: 'youtube', status: 'error', reason: 'missing_code' }));
    return;
  }

  try {
    const apiBase = getApiPublicUrl(req);
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: env.GOOGLE_OAUTH_CLIENT_ID,
        client_secret: env.GOOGLE_OAUTH_CLIENT_SECRET,
        code,
        grant_type: 'authorization_code',
        redirect_uri: `${apiBase}/api/v1/oauth/youtube/callback`,
      }).toString(),
    });
    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    if (!tokenJson.access_token) {
      res.redirect(appendParams(appRedirect, { provider: 'youtube', status: 'error', reason: 'no_token' }));
      return;
    }

    const chRes = await fetch(
      'https://youtube.googleapis.com/youtube/v3/channels?part=snippet&mine=true',
      { headers: { Authorization: `Bearer ${tokenJson.access_token}` } },
    );
    const chJson = (await chRes.json()) as {
      items?: Array<{ id: string; snippet?: { title?: string; customUrl?: string } }>;
    };
    const channel = chJson.items?.[0];
    const handle = (channel?.snippet?.customUrl || channel?.snippet?.title || 'youtube').replace(
      /^@/,
      '',
    );

    res.redirect(
      appendParams(appRedirect, {
        provider: 'youtube',
        status: 'connected',
        handle,
        external_id: channel?.id || '',
      }),
    );
  } catch {
    res.redirect(appendParams(appRedirect, { provider: 'youtube', status: 'error', reason: 'callback_failed' }));
  }
});

/**
 * REAL X / TWITTER OAUTH 2.0 PKCE LOGIN (users.read -> @username)
 */
oauthRouter.get('/x/start', async (req, res) => {
  const appRedirect = isSafeAppRedirect(
    typeof req.query.redirect_uri === 'string' ? req.query.redirect_uri : undefined,
  );
  if (!env.X_CLIENT_ID || !env.X_CLIENT_SECRET) {
    res.redirect(
      appendParams(appRedirect, {
        provider: 'x',
        status: 'needs_config',
        reason: 'X_CLIENT_ID_not_configured',
      }),
    );
    return;
  }

  const apiBase = getApiPublicUrl(req);
  const { verifier, challenge } = await generatePkcePair();
  const url = new URL('https://x.com/i/oauth2/authorize');
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('client_id', env.X_CLIENT_ID);
  url.searchParams.set('redirect_uri', `${apiBase}/api/v1/oauth/x/callback`);
  url.searchParams.set('scope', 'users.read tweet.read');
  url.searchParams.set('code_challenge', challenge);
  url.searchParams.set('code_challenge_method', 'S256');
  url.searchParams.set('state', encodeStatePayload({ r: appRedirect, v: verifier }));

  res.redirect(url.toString());
});

oauthRouter.get('/x/callback', async (req, res) => {
  const stateData = decodeStatePayload(
    typeof req.query.state === 'string' ? req.query.state : undefined,
  );
  const appRedirect = isSafeAppRedirect(stateData.r);
  const code = typeof req.query.code === 'string' ? req.query.code : '';
  const verifier = stateData.v || '';

  if (!code || !verifier || !env.X_CLIENT_ID || !env.X_CLIENT_SECRET) {
    res.redirect(appendParams(appRedirect, { provider: 'x', status: 'error', reason: 'missing_code' }));
    return;
  }

  try {
    const apiBase = getApiPublicUrl(req);
    const basicAuth = btoa(`${env.X_CLIENT_ID}:${env.X_CLIENT_SECRET}`);
    const tokenRes = await fetch('https://api.x.com/2/oauth2/token', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basicAuth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        code,
        grant_type: 'authorization_code',
        redirect_uri: `${apiBase}/api/v1/oauth/x/callback`,
        code_verifier: verifier,
      }).toString(),
    });
    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    if (!tokenJson.access_token) {
      res.redirect(appendParams(appRedirect, { provider: 'x', status: 'error', reason: 'no_token' }));
      return;
    }

    const meRes = await fetch('https://api.x.com/2/users/me', {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    });
    const meJson = (await meRes.json()) as { data?: { id?: string; username?: string } };

    res.redirect(
      appendParams(appRedirect, {
        provider: 'x',
        status: 'connected',
        handle: meJson.data?.username || 'x_user',
        external_id: meJson.data?.id || '',
      }),
    );
  } catch {
    res.redirect(appendParams(appRedirect, { provider: 'x', status: 'error', reason: 'callback_failed' }));
  }
});

/**
 * REAL RIOT SIGN ON (RSO) OAUTH 2.0 LOGIN (returns official Riot ID: gameName#tagLine)
 */
oauthRouter.get('/riot/start', (req, res) => {
  const appRedirect = isSafeAppRedirect(
    typeof req.query.redirect_uri === 'string' ? req.query.redirect_uri : undefined,
  );
  if (!env.RIOT_CLIENT_ID || !env.RIOT_CLIENT_SECRET) {
    res.redirect(
      appendParams(appRedirect, {
        provider: 'riot',
        status: 'needs_config',
        reason: 'RIOT_CLIENT_ID_not_configured',
      }),
    );
    return;
  }

  const apiBase = getApiPublicUrl(req);
  const url = new URL('https://auth.riotgames.com/authorize');
  url.searchParams.set('client_id', env.RIOT_CLIENT_ID);
  url.searchParams.set('redirect_uri', `${apiBase}/api/v1/oauth/riot/callback`);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', 'openid cpid');
  url.searchParams.set('state', encodeStatePayload({ r: appRedirect }));

  res.redirect(url.toString());
});

oauthRouter.get('/riot/callback', async (req, res) => {
  const stateData = decodeStatePayload(
    typeof req.query.state === 'string' ? req.query.state : undefined,
  );
  const appRedirect = isSafeAppRedirect(stateData.r);
  const code = typeof req.query.code === 'string' ? req.query.code : '';

  if (!code || !env.RIOT_CLIENT_ID || !env.RIOT_CLIENT_SECRET) {
    res.redirect(appendParams(appRedirect, { provider: 'riot', status: 'error', reason: 'missing_code' }));
    return;
  }

  try {
    const apiBase = getApiPublicUrl(req);
    const basicAuth = btoa(`${env.RIOT_CLIENT_ID}:${env.RIOT_CLIENT_SECRET}`);
    const tokenRes = await fetch('https://auth.riotgames.com/token', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basicAuth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: `${apiBase}/api/v1/oauth/riot/callback`,
      }).toString(),
    });
    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    if (!tokenJson.access_token) {
      res.redirect(appendParams(appRedirect, { provider: 'riot', status: 'error', reason: 'no_token' }));
      return;
    }

    const acctRes = await fetch('https://americas.api.riotgames.com/riot/account/v1/accounts/me', {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    });
    const acct = (await acctRes.json()) as {
      puuid?: string;
      gameName?: string;
      tagLine?: string;
    };
    const handle =
      acct.gameName && acct.tagLine ? `${acct.gameName}#${acct.tagLine}` : acct.gameName || 'RiotPlayer';

    res.redirect(
      appendParams(appRedirect, {
        provider: 'riot',
        status: 'connected',
        handle,
        external_id: acct.puuid || '',
      }),
    );
  } catch {
    res.redirect(appendParams(appRedirect, { provider: 'riot', status: 'error', reason: 'callback_failed' }));
  }
});

/**
 * REAL EPIC GAMES ACCOUNT SERVICES OAUTH 2.0 LOGIN (returns official Epic displayName)
 */
oauthRouter.get('/epic/start', (req, res) => {
  const appRedirect = isSafeAppRedirect(
    typeof req.query.redirect_uri === 'string' ? req.query.redirect_uri : undefined,
  );
  if (!env.EPIC_CLIENT_ID || !env.EPIC_CLIENT_SECRET) {
    res.redirect(
      appendParams(appRedirect, {
        provider: 'epic',
        status: 'needs_config',
        reason: 'EPIC_CLIENT_ID_not_configured',
      }),
    );
    return;
  }

  const apiBase = getApiPublicUrl(req);
  const url = new URL('https://www.epicgames.com/id/authorize');
  url.searchParams.set('client_id', env.EPIC_CLIENT_ID);
  url.searchParams.set('redirect_uri', `${apiBase}/api/v1/oauth/epic/callback`);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', 'basic_profile');
  url.searchParams.set('state', encodeStatePayload({ r: appRedirect }));

  res.redirect(url.toString());
});

oauthRouter.get('/epic/callback', async (req, res) => {
  const stateData = decodeStatePayload(
    typeof req.query.state === 'string' ? req.query.state : undefined,
  );
  const appRedirect = isSafeAppRedirect(stateData.r);
  const code = typeof req.query.code === 'string' ? req.query.code : '';

  if (!code || !env.EPIC_CLIENT_ID || !env.EPIC_CLIENT_SECRET) {
    res.redirect(appendParams(appRedirect, { provider: 'epic', status: 'error', reason: 'missing_code' }));
    return;
  }

  try {
    const basicAuth = btoa(`${env.EPIC_CLIENT_ID}:${env.EPIC_CLIENT_SECRET}`);
    const bodyParams = new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      scope: 'basic_profile',
    });
    if (env.EPIC_DEPLOYMENT_ID) {
      bodyParams.set('deployment_id', env.EPIC_DEPLOYMENT_ID);
    }

    const tokenRes = await fetch('https://api.epicgames.dev/epic/oauth/v2/token', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basicAuth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: bodyParams.toString(),
    });
    const tokenJson = (await tokenRes.json()) as { access_token?: string; account_id?: string };
    if (!tokenJson.access_token || !tokenJson.account_id) {
      res.redirect(appendParams(appRedirect, { provider: 'epic', status: 'error', reason: 'no_token' }));
      return;
    }

    const userRes = await fetch(
      `https://api.epicgames.dev/epic/id/v2/accounts?accountId=${encodeURIComponent(tokenJson.account_id)}`,
      { headers: { Authorization: `Bearer ${tokenJson.access_token}` } },
    );
    const users = (await userRes.json()) as Array<{ accountId?: string; displayName?: string }>;
    const profile = users[0];

    res.redirect(
      appendParams(appRedirect, {
        provider: 'epic',
        status: 'connected',
        handle: profile?.displayName || tokenJson.account_id,
        external_id: tokenJson.account_id,
      }),
    );
  } catch {
    res.redirect(appendParams(appRedirect, { provider: 'epic', status: 'error', reason: 'callback_failed' }));
  }
});
