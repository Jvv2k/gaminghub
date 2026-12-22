import { env } from '../../config/env.js';

export interface NormalizedExternalMatch {
  external_provider_reference: string;
  game_slug: string;
  game_name?: string;
  tournament_name: string;
  home_team_name: string;
  home_team_tag: string;
  home_team_logo_url?: string | null;
  away_team_name: string;
  away_team_tag: string;
  away_team_logo_url?: string | null;
  best_of_maps_count: number;
  match_status: 'scheduled' | 'live' | 'completed';
  home_roster_score: number;
  away_roster_score: number;
  scheduled_start_timestamp: string;
  stream_web_address: string | null;
  data_source_attribution: string;
}

export interface NormalizedExternalTeam {
  external_provider_reference: string;
  full_name: string;
  short_tag: string;
  game_slug: string | null;
  country_code: string | null;
  logo_image_address: string | null;
  data_source_attribution: string;
}

export interface MatchDataProvider {
  readonly providerName: 'seeded_catalog' | 'pandascore' | 'liquipedia';
  readonly supportedGameSlugs: readonly string[];
  readonly attributionNotice: string;
  isConfigured(): boolean;
  fetchUpcomingAndLiveMatches(timeoutMilliseconds?: number): Promise<NormalizedExternalMatch[]>;
  fetchTeams?(timeoutMilliseconds?: number): Promise<NormalizedExternalTeam[]>;
}

/**
 * Default resilient provider using the seeded PostgreSQL catalog (zero external quota required).
 */
export class SeededCatalogMatchProvider implements MatchDataProvider {
  public readonly providerName = 'seeded_catalog' as const;
  public readonly supportedGameSlugs = [] as const;
  public readonly attributionNotice = 'GamingHub Seeded Catalog';

  public isConfigured(): boolean {
    return true;
  }

  public async fetchUpcomingAndLiveMatches(): Promise<NormalizedExternalMatch[]> {
    return [];
  }
}

export const PANDASCORE_GAME_SLUG_MAP: Record<string, string> = {
  valorant: 'valorant',
  'cs-go': 'counter-strike-2',
  'league-of-legends': 'league-of-legends',
  'dota-2': 'dota-2',
  'r6-siege': 'rainbow-six-siege',
  rl: 'rocket-league',
  ow: 'overwatch-2',
  'cod-mw': 'call-of-duty',
  fifa: 'ea-sports-fc',
  mlbb: 'mobile-legends',
  pubg: 'pubg',
};

export const PANDASCORE_GAME_DISPLAY_NAME: Record<string, string> = {
  valorant: 'Valorant',
  'counter-strike-2': 'Counter-Strike 2',
  'league-of-legends': 'League of Legends',
  'dota-2': 'Dota 2',
  'rainbow-six-siege': 'Rainbow Six Siege',
  'rocket-league': 'Rocket League',
  'overwatch-2': 'Overwatch 2',
  'call-of-duty': 'Call of Duty',
  'ea-sports-fc': 'EA Sports FC',
  'mobile-legends': 'Mobile Legends',
  pubg: 'PUBG',
};

interface RawPandaScoreMatch {
  id: number;
  status: string;
  number_of_games?: number;
  begin_at?: string;
  official_stream_url?: string | null;
  streams_list?: Array<{ raw_url?: string | null }>;
  videogame?: { slug?: string; name?: string };
  tournament?: { name?: string };
  league?: { name?: string };
  opponents?: Array<{
    opponent?: { name?: string; acronym?: string | null; image_url?: string | null };
  }>;
  results?: Array<{ score?: number }>;
}

/**
 * PandaScore REST API adapter (Free Tier supports 1,000 req/hr across 11 major esports titles).
 * Fetches both currently running (LIVE) and upcoming scheduled matches.
 */
export class PandaScoreMatchProvider implements MatchDataProvider {
  public readonly providerName = 'pandascore' as const;
  public readonly supportedGameSlugs = Object.values(PANDASCORE_GAME_SLUG_MAP);
  public readonly attributionNotice = 'PandaScore API';

  constructor(private readonly explicitApiKey?: string | undefined) {}

  private resolveApiKey(): string | undefined {
    const raw = this.explicitApiKey ?? env.PANDASCORE_API_KEY;
    return raw && raw.trim().length > 0 ? raw.trim() : undefined;
  }

  public isConfigured(): boolean {
    return Boolean(this.resolveApiKey());
  }

  public async fetchUpcomingAndLiveMatches(
    timeoutMilliseconds = 7000,
    includeRecentPast = false,
  ): Promise<NormalizedExternalMatch[]> {
    const apiKey = this.resolveApiKey();
    if (!apiKey) {
      throw new Error('PANDASCORE_API_KEY is not configured.');
    }

    const requests: Array<Promise<RawPandaScoreMatch[]>> = [
      this.fetchEndpoint(
        'https://api.pandascore.co/matches/running?page[size]=25',
        timeoutMilliseconds,
        apiKey,
      ),
      this.fetchEndpoint(
        'https://api.pandascore.co/matches/upcoming?page[size]=35&sort=begin_at',
        timeoutMilliseconds,
        apiKey,
      ),
    ];

    if (includeRecentPast) {
      requests.push(
        this.fetchEndpoint(
          'https://api.pandascore.co/matches/past?page[size]=20&sort=-begin_at',
          timeoutMilliseconds,
          apiKey,
        ).catch(() => []),
      );
    }

    const batches = await Promise.all(requests);
    const deduplicated = new Map<string, NormalizedExternalMatch>();
    for (const batch of batches) {
      for (const raw of batch) {
        const normalized = this.normalizeMatch(raw);
        if (normalized) {
          deduplicated.set(normalized.external_provider_reference, normalized);
        }
      }
    }

    return Array.from(deduplicated.values());
  }

  public async fetchTeams(timeoutMilliseconds = 7000): Promise<NormalizedExternalTeam[]> {
    const apiKey = this.resolveApiKey();
    if (!apiKey) {
      throw new Error('PANDASCORE_API_KEY is not configured.');
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMilliseconds);

    try {
      const response = await fetch('https://api.pandascore.co/teams?page[size]=50', {
        headers: {
          Authorization: `Bearer ${apiKey}`,
          Accept: 'application/json',
        },
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`PandaScore Teams API HTTP ${response.status}`);
      }

      const rawTeams = (await response.json()) as Array<{
        id: number;
        name?: string;
        acronym?: string | null;
        location?: string | null;
        image_url?: string | null;
        current_videogame?: { slug?: string | null } | null;
      }>;

      const normalized: NormalizedExternalTeam[] = [];
      for (const team of rawTeams) {
        if (!team.name) continue;
        const mappedGame = team.current_videogame?.slug
          ? (PANDASCORE_GAME_SLUG_MAP[team.current_videogame.slug] ?? null)
          : null;

        normalized.push({
          external_provider_reference: `pandascore-team-${team.id}`,
          full_name: team.name,
          short_tag: (
            team.acronym ||
            team.name.replace(/[^a-zA-Z0-9]/g, '').slice(0, 4) ||
            'PRO'
          ).toUpperCase(),
          game_slug: mappedGame,
          country_code:
            team.location && team.location.length === 2 ? team.location.toUpperCase() : null,
          logo_image_address: team.image_url ?? null,
          data_source_attribution: this.attributionNotice,
        });
      }

      return normalized;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  private async fetchEndpoint(
    url: string,
    timeoutMilliseconds: number,
    apiKey: string,
  ): Promise<RawPandaScoreMatch[]> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMilliseconds);

    try {
      const response = await fetch(url, {
        headers: {
          Authorization: `Bearer ${apiKey}`,
          Accept: 'application/json',
        },
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`PandaScore API HTTP ${response.status}`);
      }

      return (await response.json()) as RawPandaScoreMatch[];
    } finally {
      clearTimeout(timeoutId);
    }
  }

  private normalizeMatch(item: RawPandaScoreMatch): NormalizedExternalMatch | null {
    const mappedGameSlug = item.videogame?.slug
      ? PANDASCORE_GAME_SLUG_MAP[item.videogame.slug]
      : undefined;
    const home = item.opponents?.[0]?.opponent;
    const away = item.opponents?.[1]?.opponent;

    if (!mappedGameSlug || !home?.name || !away?.name || !item.begin_at) {
      return null;
    }

    const status =
      item.status === 'running'
        ? 'live'
        : item.status === 'finished'
          ? 'completed'
          : 'scheduled';

    const bestOf =
      item.number_of_games && [1, 2, 3, 5, 7].includes(item.number_of_games)
        ? item.number_of_games
        : 3;

    const streamUrl = item.official_stream_url ?? item.streams_list?.[0]?.raw_url ?? null;

    return {
      external_provider_reference: `pandascore-${item.id}`,
      game_slug: mappedGameSlug,
      game_name: PANDASCORE_GAME_DISPLAY_NAME[mappedGameSlug] ?? item.videogame?.name ?? mappedGameSlug,
      tournament_name: item.league?.name
        ? `${item.league.name} — ${item.tournament?.name ?? ''}`.trim()
        : (item.tournament?.name ?? 'Official Tournament'),
      home_team_name: home.name,
      home_team_tag: (home.acronym || home.name.replace(/[^a-zA-Z0-9]/g, '').slice(0, 4)).toUpperCase(),
      home_team_logo_url: home.image_url ?? null,
      away_team_name: away.name,
      away_team_tag: (away.acronym || away.name.replace(/[^a-zA-Z0-9]/g, '').slice(0, 4)).toUpperCase(),
      away_team_logo_url: away.image_url ?? null,
      best_of_maps_count: bestOf,
      match_status: status,
      home_roster_score: item.results?.[0]?.score ?? 0,
      away_roster_score: item.results?.[1]?.score ?? 0,
      scheduled_start_timestamp: item.begin_at,
      stream_web_address: streamUrl,
      data_source_attribution: this.attributionNotice,
    };
  }
}
