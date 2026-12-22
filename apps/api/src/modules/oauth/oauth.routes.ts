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
