import type {
  MatchDataProvider,
  NormalizedExternalMatch,
  NormalizedExternalTeam,
} from './match-provider.adapter.js';

export const LIQUIPEDIA_WIKI_MAP: Record<string, string> = {
  fortnite: 'fortnite',
  gearsofwar: 'gears-of-war-e-day',
  apexlegends: 'apex-legends',
  halo: 'halo-infinite',
  fighters: 'street-fighter-6',
};

interface RawLiquipediaMatch {
  match2id?: string;
  date?: string;
  finished?: number | boolean;
  bestof?: number;
  tournament?: string;
  stream?: { twitch?: string; youtube?: string };
  match2opponents?: Array<{
    name?: string;
    score?: number;
  }>;
}

const MINIMUM_COOLDOWN_MS = 15 * 60 * 1000;

/**
 * Official LiquipediaDB (LPDB v3) REST API adapter.
 * Strictly follows Liquipedia Terms of Use:
 * - Zero HTML scraping (official JSON API only)
 * - Custom User-Agent + Accept-Encoding: gzip
 * - Enforced >= 15-minute cooldown between fetches
 * - CC-BY-SA 3.0 attribution metadata included on every match
 */
export class LiquipediaMatchProvider implements MatchDataProvider {
  public readonly providerName = 'liquipedia' as const;
  public readonly supportedGameSlugs = Object.values(LIQUIPEDIA_WIKI_MAP);
  public readonly attributionNotice = 'Liquipedia (CC-BY-SA 3.0)';

  private lastFetchTimestamp = 0;
  private cachedResults: NormalizedExternalMatch[] = [];
  private lastTeamsFetchTimestamp = 0;
  private cachedTeams: NormalizedExternalTeam[] = [];

  constructor(
    private readonly apiKey: string | undefined,
    private readonly userAgent: string,
    private readonly cooldownMilliseconds = MINIMUM_COOLDOWN_MS,
  ) {}

  public isConfigured(): boolean {
    return Boolean(this.apiKey && this.apiKey.trim().length > 0);
  }

  public async fetchUpcomingAndLiveMatches(
    timeoutMilliseconds = 8000,
  ): Promise<NormalizedExternalMatch[]> {
    if (!this.apiKey) {
      throw new Error('LIQUIPEDIA_API_KEY is not configured.');
    }

    const now = Date.now();
    if (this.lastFetchTimestamp > 0 && now - this.lastFetchTimestamp < this.cooldownMilliseconds) {
      return this.cachedResults;
    }

    const wikis = Object.keys(LIQUIPEDIA_WIKI_MAP).join('|');
    const url = new URL('https://api.liquipedia.net/api/v3/match');
    url.searchParams.set('wiki', wikis);
    url.searchParams.set('conditions', '[[finished::0]]');
    url.searchParams.set('limit', '30');
    url.searchParams.set('order', 'date asc');

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMilliseconds);

    try {
      const response = await fetch(url.toString(), {
        headers: {
          Authorization: `Apikey ${this.apiKey}`,
          'User-Agent': this.userAgent,
          'Accept-Encoding': 'gzip',
          Accept: 'application/json',
        },
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`LiquipediaDB API HTTP ${response.status}`);
      }

      const payload = (await response.json()) as {
        result?: Array<RawLiquipediaMatch & { wiki?: string }>;
      };

      const normalized: NormalizedExternalMatch[] = [];
      for (const item of payload.result ?? []) {
        const mappedGameSlug = item.wiki ? LIQUIPEDIA_WIKI_MAP[item.wiki] : undefined;
        const home = item.match2opponents?.[0];
        const away = item.match2opponents?.[1];

        if (!mappedGameSlug || !item.match2id || !home?.name || !away?.name || !item.date) {
          continue;
        }

        const parsedDate = new Date(item.date);
        if (Number.isNaN(parsedDate.getTime())) continue;

        const isFinished = item.finished === 1 || item.finished === true;
        const isLive = !isFinished && parsedDate.getTime() <= now;
        const bestOf =
          item.bestof && [1, 2, 3, 5, 7].includes(item.bestof) ? item.bestof : 3;

        const streamUrl = item.stream?.twitch
          ? `https://twitch.tv/${item.stream.twitch}`
          : item.stream?.youtube
            ? `https://youtube.com/${item.stream.youtube}`
            : null;

        normalized.push({
          external_provider_reference: `liquipedia-${item.wiki}-${item.match2id}`,
          game_slug: mappedGameSlug,
          tournament_name: item.tournament ?? 'Competitive Event',
          home_team_name: home.name,
          home_team_tag: home.name.replace(/[^a-zA-Z0-9]/g, '').slice(0, 4).toUpperCase() || 'HOM',
          away_team_name: away.name,
          away_team_tag: away.name.replace(/[^a-zA-Z0-9]/g, '').slice(0, 4).toUpperCase() || 'AWY',
          best_of_maps_count: bestOf,
          match_status: isFinished ? 'completed' : isLive ? 'live' : 'scheduled',
          home_roster_score: Math.max(0, Number(home.score ?? 0)),
          away_roster_score: Math.max(0, Number(away.score ?? 0)),
          scheduled_start_timestamp: parsedDate.toISOString(),
          stream_web_address: streamUrl,
          data_source_attribution: this.attributionNotice,
        });
      }

      this.lastFetchTimestamp = now;
      this.cachedResults = normalized;
      return normalized;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  public async fetchTeams(timeoutMilliseconds = 8000): Promise<NormalizedExternalTeam[]> {
    if (!this.apiKey) {
      throw new Error('LIQUIPEDIA_API_KEY is not configured.');
    }

    const now = Date.now();
    if (
      this.lastTeamsFetchTimestamp > 0 &&
      now - this.lastTeamsFetchTimestamp < this.cooldownMilliseconds
    ) {
      return this.cachedTeams;
    }

    const wikis = Object.keys(LIQUIPEDIA_WIKI_MAP).join('|');
    const url = new URL('https://api.liquipedia.net/api/v3/team');
    url.searchParams.set('wiki', wikis);
    url.searchParams.set('limit', '40');

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMilliseconds);

    try {
      const response = await fetch(url.toString(), {
        headers: {
          Authorization: `Apikey ${this.apiKey}`,
          'User-Agent': this.userAgent,
          'Accept-Encoding': 'gzip',
          Accept: 'application/json',
        },
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`LiquipediaDB Teams API HTTP ${response.status}`);
      }

      const payload = (await response.json()) as {
        result?: Array<{
          pagename?: string;
          name?: string;
          region?: string;
          wiki?: string;
        }>;
      };

      const normalized: NormalizedExternalTeam[] = [];
      for (const team of payload.result ?? []) {
        const displayName = team.name ?? team.pagename;
        if (!displayName || !team.wiki) continue;

        normalized.push({
          external_provider_reference: `liquipedia-team-${team.wiki}-${displayName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
          full_name: displayName,
          short_tag: displayName.replace(/[^a-zA-Z0-9]/g, '').slice(0, 4).toUpperCase() || 'PRO',
          game_slug: LIQUIPEDIA_WIKI_MAP[team.wiki] ?? null,
          country_code: null,
          logo_image_address: null,
          data_source_attribution: this.attributionNotice,
        });
      }

      this.lastTeamsFetchTimestamp = now;
      this.cachedTeams = normalized;
      return normalized;
    } finally {
      clearTimeout(timeoutId);
    }
  }
}
