import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';

import { API_BASE_URL } from '@/services/api';

WebBrowser.maybeCompleteAuthSession();

export type OAuthProviderId =
  | 'steam'
  | 'discord'
  | 'twitch'
  | 'battlenet'
  | 'riot'
  | 'epic'
  | 'x'
  | 'youtube';

export interface OAuthConnectResult {
  status: 'connected' | 'cancelled' | 'needs_config' | 'error';
  provider: OAuthProviderId;
  handle?: string;
  externalId?: string;
  topGames?: Array<{ name: string; hours: string }>;
  importedConnections?: Array<{ type: string; name: string }>;
  reason?: string;
}

/**
 * Opens an official OAuth / OpenID authentication session in the system browser
 * (Chrome Custom Tabs / ASWebAuthenticationSession) and returns the verified
 * account handle, external ID, and auto-detected games back to GamingHub.
 */
export async function launchOfficialOAuthConnect(
  provider: OAuthProviderId,
): Promise<OAuthConnectResult> {
  const redirectUri = Linking.createURL('oauth-callback');
  const startUrl = `${API_BASE_URL}/api/v1/oauth/${encodeURIComponent(provider)}/start?redirect_uri=${encodeURIComponent(redirectUri)}`;

  try {
    const result = await WebBrowser.openAuthSessionAsync(startUrl, redirectUri);

    if (result.type !== 'success' || !result.url) {
      return { status: 'cancelled', provider };
    }

    const parsed = Linking.parse(result.url);
    const params = (parsed.queryParams ?? {}) as Record<string, string | undefined>;
    const status = params.status;

    if (status === 'needs_config') {
      return {
        status: 'needs_config',
        provider,
        reason: params.reason ?? 'OAuth client credentials not yet configured on server.',
      };
    }

    if (status !== 'connected' || !params.handle) {
      return {
        status: 'error',
        provider,
        reason: params.reason ?? 'No se pudo completar el inicio de sesión oficial.',
      };
    }

    let topGames: Array<{ name: string; hours: string }> = [];
    if (params.top_games) {
      try {
        topGames = JSON.parse(params.top_games);
      } catch {
        topGames = [];
      }
    }

    let importedConnections: Array<{ type: string; name: string }> = [];
    if (params.connections) {
      try {
        importedConnections = JSON.parse(params.connections);
      } catch {
        importedConnections = [];
      }
    }

    return {
      status: 'connected',
      provider,
      handle: params.handle,
      externalId: params.external_id,
      topGames,
      importedConnections,
    };
  } catch (err) {
    return {
      status: 'error',
      provider,
      reason: err instanceof Error ? err.message : 'OAuth session error',
    };
  }
}
