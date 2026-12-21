import { env } from '../../config/env.js';
import { GLOBAL_ESPORTS_ORGS, GLOBAL_PRO_PLAYERS } from './global-catalog.data.js';
import { VERIFIED_ORG_LOGO_URLS, VERIFIED_PLAYER_PHOTO_URLS } from './verified-media.data.js';

const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const NEGATIVE_CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_IMAGE_CACHE_ENTRIES = 256;
const REQUEST_TIMEOUT_MS = 6000;
const LIQUIPEDIA_MIN_GAP_MS = 2200;

const ALLOWED_MEDIA_HOSTS = new Set([
  'liquipedia.net',
  'cdn.pandascore.co',
  'upload.wikimedia.org',
  'thumb.wikimedia.org',
]);

const GAME_SLUG_TO_LIQUIPEDIA_WIKI: Record<string, string> = {
  valorant: 'valorant',
  'counter-strike-2': 'counterstrike',
  'league-of-legends': 'leagueoflegends',
  'dota-2': 'dota2',
  'rainbow-six-siege': 'rainbowsix',
  'rocket-league': 'rocketleague',
  fortnite: 'fortnite',
  'gears-of-war-e-day': 'gearsofwar',
  'overwatch-2': 'overwatch',
  'call-of-duty': 'callofduty',
  'apex-legends': 'apexlegends',
  'ea-sports-fc': 'easportsfc',
  'halo-infinite': 'halo',
  'street-fighter-6': 'fighters',
  'tekken-8': 'fighters',
  'super-smash-bros-ultimate': 'smash',
  'mobile-legends': 'mobilelegends',
  pubg: 'pubg',
  'pubg-mobile': 'pubgmobile',
  'free-fire': 'freefire',
  'brawl-stars': 'brawlstars',
  'clash-royale': 'clashroyale',
  'honor-of-kings': 'honorofkings',
  'starcraft-2': 'starcraft2',
  'marvel-rivals': 'marvelrivals',
  deadlock: 'deadlock',
};

const BASE_ORG_HINTS: Record<string, { wiki: string; title: string; wikipedia?: string }> = {
  FAZE: { wiki: 'counterstrike', title: 'FaZe Clan', wikipedia: 'FaZe_Clan' },
  FNC: { wiki: 'valorant', title: 'Fnatic', wikipedia: 'Fnatic' },
  G2: { wiki: 'counterstrike', title: 'G2 Esports', wikipedia: 'G2_Esports' },
  KRU: { wiki: 'valorant', title: 'KRÜ Esports', wikipedia: 'KRÜ_Esports' },
  LEV: { wiki: 'valorant', title: 'Leviatán' },
  NAVI: { wiki: 'counterstrike', title: 'Natus Vincere', wikipedia: 'Natus_Vincere' },
  OPTIC: { wiki: 'callofduty', title: 'OpTic Gaming', wikipedia: 'OpTic_Gaming' },
  SEN: { wiki: 'valorant', title: 'Sentinels', wikipedia: 'Sentinels_(esports)' },
  T1: { wiki: 'leagueoflegends', title: 'T1', wikipedia: 'T1_(esports)' },
  TL: { wiki: 'counterstrike', title: 'Team Liquid', wikipedia: 'Team_Liquid' },
  TS: { wiki: 'counterstrike', title: 'Team Spirit', wikipedia: 'Team_Spirit_(esports)' },
  VIT: { wiki: 'counterstrike', title: 'Team Vitality', wikipedia: 'Team_Vitality' },
};

const ORG_HINTS: Record<string, { wiki: string; title: string; wikipedia?: string }> = {
  ...BASE_ORG_HINTS,
  ...Object.fromEntries(
    GLOBAL_ESPORTS_ORGS.map((org) => [
      org.short_tag.toUpperCase(),
      { wiki: org.wiki, title: org.wiki_title, wikipedia: org.wikipedia },
    ]),
  ),
};

const BASE_PLAYER_HINTS: Record<string, { wiki: string; title: string; wikipedia?: string }> = {
  zekken: { wiki: 'valorant', title: 'Zekken', wikipedia: 'Zekken' },
  zen: { wiki: 'rocketleague', title: 'Zen' },
  zywoo: { wiki: 'counterstrike', title: 'ZywOo', wikipedia: 'ZywOo' },
  mental: { wiki: 'gearsofwar', title: 'MentaL' },
  cyber: { wiki: 'rainbowsix', title: 'Cyber' },
  peterbot: { wiki: 'fortnite', title: 'Peterbot' },
};

const PLAYER_HINTS: Record<string, { wiki: string; title: string; wikipedia?: string }> = {
  ...BASE_PLAYER_HINTS,
  ...Object.fromEntries(
    GLOBAL_PRO_PLAYERS.map((player) => [
      player.in_game_handle.trim().toLowerCase(),
      { wiki: player.wiki, title: player.wiki_title, wikipedia: player.wikipedia },
    ]),
  ),
};

interface CachedUrlEntry {
  url: string | null;
  expiresAt: number;
}

interface CachedImageBuffer {
  buffer: Buffer;
  contentType: string;
  expiresAt: number;
}

function getUserAgent(): string {
  return env.LIQUIPEDIA_USER_AGENT || 'GamingHub/1.0 (https://gaminghub.app; contact@gaminghub.app)';
}

export function isAllowedMediaUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return ALLOWED_MEDIA_HOSTS.has(host) || host.endsWith('.liquipedia.net');
  } catch {
    return false;
  }
}

export function toProxiedMediaPath(rawUrl: string | null | undefined): string | null {
  if (!rawUrl || !rawUrl.trim()) return null;
  if (rawUrl.startsWith('/api/v1/esports/media?')) return rawUrl;
  if (!isAllowedMediaUrl(rawUrl)) return rawUrl;
  return `/api/v1/esports/media?url=${encodeURIComponent(rawUrl)}`;
}

function cleanWikiFileName(raw: string | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/^\s*(?:File|Image):/i, '')
    .split('\n')[0]
    ?.trim();
  if (!cleaned || cleaned.includes('{{') || cleaned.length < 4) return null;
  return cleaned;
}

function extractInfoboxImageFile(wikitext: string, preferDark: boolean): string | null {
  const darkMatch = wikitext.match(/\|\s*(?:imagedark|logodark)\s*=\s*([^\n|{}]+)/i);
  const stdMatch = wikitext.match(/\|\s*(?:image|logo)\s*=\s*([^\n|{}]+)/i);
  if (preferDark) {
    const darkFile = cleanWikiFileName(darkMatch?.[1]);
    if (darkFile) return darkFile;
  }
  return cleanWikiFileName(stdMatch?.[1]) ?? cleanWikiFileName(darkMatch?.[1]);
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = REQUEST_TIMEOUT_MS): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': getUserAgent(),
        Accept: 'application/json',
        'Accept-Encoding': 'gzip',
      },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Resolves real dark-mode esports organization logos and pro player portraits
 * via batched Liquipedia MediaWiki JSON API (CC-BY-SA 3.0) with polite rate
 * pacing, Wikimedia Commons fallback, and 24-hour caching.
 */
export class EsportsMediaResolver {
  private readonly urlCache = new Map<string, CachedUrlEntry>();
  private readonly imageCache = new Map<string, CachedImageBuffer>();
  private readonly warmingKeys = new Set<string>();
  private liquipediaQueue: Promise<void> = Promise.resolve();
  private lastLiquipediaCallAt = 0;

  private scheduleLiquipedia<T>(task: () => Promise<T>): Promise<T> {
    const run = this.liquipediaQueue.then(async () => {
      const elapsed = Date.now() - this.lastLiquipediaCallAt;
      if (this.lastLiquipediaCallAt > 0 && elapsed < LIQUIPEDIA_MIN_GAP_MS) {
        await delay(LIQUIPEDIA_MIN_GAP_MS - elapsed);
      }
      this.lastLiquipediaCallAt = Date.now();
      return task();
    });
    this.liquipediaQueue = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  /**
   * Instant non-blocking cache lookup + background warm-up trigger for large catalogs (40+ orgs).
   */
  public getCachedOrganizationsAndWarm(
    orgs: Array<{ short_tag: string; full_name: string; logo_image_address?: string | null }>,
  ): Map<string, string | null> {
    const results = new Map<string, string | null>();
    const toWarm: Array<{ short_tag: string; full_name: string; logo_image_address?: string | null }> = [];

    for (const org of orgs) {
      const tag = org.short_tag.toUpperCase();
      if (org.logo_image_address) {
        results.set(tag, toProxiedMediaPath(org.logo_image_address));
        continue;
      }
      const verifiedOrgUrl = VERIFIED_ORG_LOGO_URLS[tag];
      if (verifiedOrgUrl) {
        results.set(tag, toProxiedMediaPath(verifiedOrgUrl));
        continue;
      }
      const cacheKey = `org:${tag}`;
      const hit = this.getCachedUrl(cacheKey);
      if (hit !== undefined) {
        results.set(tag, toProxiedMediaPath(hit));
      } else {
        results.set(tag, null);
        if (!this.warmingKeys.has(cacheKey)) {
          this.warmingKeys.add(cacheKey);
          toWarm.push(org);
        }
      }
    }

    if (toWarm.length > 0) {
      void this.warmOrganizations(toWarm).finally(() => {
        for (const item of toWarm) {
          this.warmingKeys.delete(`org:${item.short_tag.toUpperCase()}`);
        }
      });
    }

    return results;
  }

  /**
   * Instant non-blocking cache lookup + background warm-up trigger for large player rosters (45+ pros).
   */
  public getCachedPlayersAndWarm(
    players: Array<{
      in_game_handle: string;
      photo_image_address?: string | null;
      game_slug?: string | null;
    }>,
  ): Map<string, string | null> {
    const results = new Map<string, string | null>();
    const toWarm: Array<{
      in_game_handle: string;
      photo_image_address?: string | null;
      game_slug?: string | null;
    }> = [];

    for (const player of players) {
      const key = player.in_game_handle.trim().toLowerCase();
      if (player.photo_image_address) {
        results.set(key, toProxiedMediaPath(player.photo_image_address));
        continue;
      }
      const verifiedPlayerUrl = VERIFIED_PLAYER_PHOTO_URLS[key];
      if (verifiedPlayerUrl) {
        results.set(key, toProxiedMediaPath(verifiedPlayerUrl));
        continue;
      }
      const cacheKey = `player:${key}`;
      const hit = this.getCachedUrl(cacheKey);
      if (hit !== undefined) {
        results.set(key, toProxiedMediaPath(hit));
      } else {
        results.set(key, null);
        if (!this.warmingKeys.has(cacheKey)) {
          this.warmingKeys.add(cacheKey);
          toWarm.push(player);
        }
      }
    }

    if (toWarm.length > 0) {
      void this.warmPlayers(toWarm).finally(() => {
        for (const item of toWarm) {
          this.warmingKeys.delete(`player:${item.in_game_handle.trim().toLowerCase()}`);
        }
      });
    }

    return results;
  }

  public async warmOrganizations(
    orgs: Array<{ short_tag: string; full_name: string; logo_image_address?: string | null }>,
  ): Promise<Map<string, string | null>> {
    const results = new Map<string, string | null>();
    const missingByWiki = new Map<
      string,
      Array<{ cacheKey: string; tag: string; title: string; wikipedia?: string }>
    >();

    for (const org of orgs) {
      const tag = org.short_tag.toUpperCase();
      if (org.logo_image_address) {
        results.set(tag, toProxiedMediaPath(org.logo_image_address));
        continue;
      }

      const verifiedOrgUrl = VERIFIED_ORG_LOGO_URLS[tag];
      if (verifiedOrgUrl) {
        results.set(tag, toProxiedMediaPath(verifiedOrgUrl));
        continue;
      }
      const cacheKey = `org:${tag}`;
      const hit = this.getCachedUrl(cacheKey);
      if (hit !== undefined) {
        results.set(tag, toProxiedMediaPath(hit));
        continue;
      }

      const hint = ORG_HINTS[tag];
      const wiki = hint?.wiki ?? 'counterstrike';
      const title = hint?.title ?? org.full_name;
      const list = missingByWiki.get(wiki) ?? [];
      if (!list.some((item) => item.tag === tag)) {
        list.push({ cacheKey, tag, title, wikipedia: hint?.wikipedia });
        missingByWiki.set(wiki, list);
      }
    }

    for (const [wiki, items] of missingByWiki.entries()) {
      const resolvedMap = await this.batchFetchLiquipediaImages(
        wiki,
        items.map((i) => i.title),
        true,
      );

      for (const item of items) {
        let url = resolvedMap.get(item.title.toLowerCase()) ?? null;
        if (!url && item.wikipedia) {
          url = await this.fetchWikipediaThumbnail(item.wikipedia);
        }
        this.setCachedUrl(item.cacheKey, url);
        results.set(item.tag, toProxiedMediaPath(url));
      }
    }

    return results;
  }

  public async warmPlayers(
    players: Array<{
      in_game_handle: string;
      photo_image_address?: string | null;
      game_slug?: string | null;
    }>,
  ): Promise<Map<string, string | null>> {
    const results = new Map<string, string | null>();
    const missingByWiki = new Map<
      string,
      Array<{ cacheKey: string; key: string; title: string; wikipedia?: string }>
    >();

    for (const player of players) {
      const key = player.in_game_handle.trim().toLowerCase();
      if (player.photo_image_address) {
        results.set(key, toProxiedMediaPath(player.photo_image_address));
        continue;
      }

      const verifiedPlayerUrl = VERIFIED_PLAYER_PHOTO_URLS[key];
      if (verifiedPlayerUrl) {
        results.set(key, toProxiedMediaPath(verifiedPlayerUrl));
        continue;
      }
      const cacheKey = `player:${key}`;
      const hit = this.getCachedUrl(cacheKey);
      if (hit !== undefined) {
        results.set(key, toProxiedMediaPath(hit));
        continue;
      }

      const hint = PLAYER_HINTS[key];
      const wiki =
        hint?.wiki ??
        (player.game_slug ? GAME_SLUG_TO_LIQUIPEDIA_WIKI[player.game_slug] : undefined) ??
        'valorant';
      const title = hint?.title ?? player.in_game_handle.trim();
      const list = missingByWiki.get(wiki) ?? [];
      if (!list.some((item) => item.key === key)) {
        list.push({ cacheKey, key, title, wikipedia: hint?.wikipedia });
        missingByWiki.set(wiki, list);
      }
    }

    for (const [wiki, items] of missingByWiki.entries()) {
      const resolvedMap = await this.batchFetchLiquipediaImages(
        wiki,
        items.map((i) => i.title),
        false,
      );

      for (const item of items) {
        let url = resolvedMap.get(item.title.toLowerCase()) ?? null;
        if (!url && item.wikipedia) {
          url = await this.fetchWikipediaThumbnail(item.wikipedia);
        }
        this.setCachedUrl(item.cacheKey, url);
        results.set(item.key, toProxiedMediaPath(url));
      }
    }

    return results;
  }

  public async fetchProxiedImage(rawUrl: string): Promise<{ buffer: Buffer; contentType: string } | null> {
    if (!isAllowedMediaUrl(rawUrl)) return null;

    const now = Date.now();
    const cached = this.imageCache.get(rawUrl);
    if (cached && cached.expiresAt > now) {
      return { buffer: cached.buffer, contentType: cached.contentType };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch(rawUrl, {
        headers: {
          'User-Agent': getUserAgent(),
          Accept: 'image/webp,image/png,image/jpeg,image/*;q=0.8',
        },
        signal: controller.signal,
      });

      if (!response.ok) return null;
      const contentType = response.headers.get('content-type') || 'image/png';
      if (!contentType.startsWith('image/')) return null;

      const arrayBuffer = await response.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      if (buffer.byteLength === 0 || buffer.byteLength > 4 * 1024 * 1024) return null;

      if (this.imageCache.size >= MAX_IMAGE_CACHE_ENTRIES) {
        const oldestKey = this.imageCache.keys().next().value;
        if (oldestKey) this.imageCache.delete(oldestKey);
      }

      this.imageCache.set(rawUrl, {
        buffer,
        contentType,
        expiresAt: now + CACHE_TTL_MS,
      });

      return { buffer, contentType };
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  private getCachedUrl(key: string): string | null | undefined {
    const entry = this.urlCache.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= Date.now()) {
      this.urlCache.delete(key);
      return undefined;
    }
    return entry.url;
  }

  private setCachedUrl(key: string, url: string | null) {
    this.urlCache.set(key, {
      url,
      expiresAt: Date.now() + (url ? CACHE_TTL_MS : NEGATIVE_CACHE_TTL_MS),
    });
  }

  private async fetchWikipediaThumbnail(pageSlug: string): Promise<string | null> {
    const data = await fetchJsonWithTimeout<{
      thumbnail?: { source?: string };
      originalimage?: { source?: string };
    }>(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(pageSlug)}`);

    const candidate = data?.thumbnail?.source ?? data?.originalimage?.source ?? null;
    return candidate && isAllowedMediaUrl(candidate) ? candidate : null;
  }

  private async batchFetchLiquipediaImages(
    wiki: string,
    pageTitles: string[],
    preferDark: boolean,
  ): Promise<Map<string, string>> {
    const result = new Map<string, string>();
    if (pageTitles.length === 0) return result;

    // Chunk into groups of 18 to stay comfortably under MediaWiki title/URL limits
    for (let i = 0; i < pageTitles.length; i += 18) {
      const chunk = pageTitles.slice(i, i + 18);
      const revData = await this.scheduleLiquipedia(() => {
        const revUrl = new URL(`https://liquipedia.net/${wiki}/api.php`);
        revUrl.searchParams.set('action', 'query');
        revUrl.searchParams.set('titles', chunk.join('|'));
        revUrl.searchParams.set('redirects', '1');
        revUrl.searchParams.set('prop', 'revisions');
        revUrl.searchParams.set('rvprop', 'content');
        revUrl.searchParams.set('rvsection', '0');
        revUrl.searchParams.set('format', 'json');

        return fetchJsonWithTimeout<{
          query?: {
            normalized?: Array<{ from: string; to: string }>;
            redirects?: Array<{ from: string; to: string }>;
            pages?: Record<
              string,
              { title?: string; missing?: string; revisions?: Array<{ '*': string }> }
            >;
          };
        }>(revUrl.toString());
      });

      const pages = revData?.query?.pages;
      if (!pages) continue;

      const aliasToFinal = new Map<string, string>();
      for (const orig of chunk) aliasToFinal.set(orig.toLowerCase(), orig.toLowerCase());
      for (const norm of revData?.query?.normalized ?? []) {
        aliasToFinal.set(norm.from.toLowerCase(), norm.to.toLowerCase());
      }
      for (const redir of revData?.query?.redirects ?? []) {
        for (const [k, v] of aliasToFinal.entries()) {
          if (v === redir.from.toLowerCase()) {
            aliasToFinal.set(k, redir.to.toLowerCase());
          }
        }
        aliasToFinal.set(redir.from.toLowerCase(), redir.to.toLowerCase());
      }

      const fileByFinalTitle = new Map<string, string>();
      const uniqueFiles = new Set<string>();

      for (const page of Object.values(pages)) {
        if (!page.title || page.missing !== undefined) continue;
        const wikitext = page.revisions?.[0]?.['*'];
        if (!wikitext) continue;
        const fileName = extractInfoboxImageFile(wikitext, preferDark);
        if (fileName) {
          fileByFinalTitle.set(page.title.toLowerCase(), fileName);
          uniqueFiles.add(fileName);
        }
      }

      if (uniqueFiles.size === 0) continue;

      const infoData = await this.scheduleLiquipedia(() => {
        const infoUrl = new URL(`https://liquipedia.net/${wiki}/api.php`);
        infoUrl.searchParams.set('action', 'query');
        infoUrl.searchParams.set(
          'titles',
          Array.from(uniqueFiles)
            .map((f) => `File:${f}`)
            .join('|'),
        );
        infoUrl.searchParams.set('prop', 'imageinfo');
        infoUrl.searchParams.set('iiprop', 'url');
        infoUrl.searchParams.set('iiurlwidth', '256');
        infoUrl.searchParams.set('format', 'json');

        return fetchJsonWithTimeout<{
          query?: {
            pages?: Record<
              string,
              { title?: string; imageinfo?: Array<{ thumburl?: string; url?: string }> }
            >;
          };
        }>(infoUrl.toString());
      });

      const urlByFileTitle = new Map<string, string>();
      for (const page of Object.values(infoData?.query?.pages ?? {})) {
        const candidate = page.imageinfo?.[0]?.thumburl ?? page.imageinfo?.[0]?.url;
        if (page.title && candidate && isAllowedMediaUrl(candidate)) {
          const cleanKey = page.title.replace(/^File:/i, '').replaceAll('_', ' ').toLowerCase();
          urlByFileTitle.set(cleanKey, candidate);
        }
      }

      for (const orig of chunk) {
        const finalTitle = aliasToFinal.get(orig.toLowerCase()) ?? orig.toLowerCase();
        const fileName = fileByFinalTitle.get(finalTitle);
        if (!fileName) continue;
        const normalizedFile = fileName.replaceAll('_', ' ').toLowerCase();
        const resolvedUrl = urlByFileTitle.get(normalizedFile);
        if (resolvedUrl) {
          result.set(orig.toLowerCase(), resolvedUrl);
        }
      }
    }

    return result;
  }
}

export const esportsMediaResolver = new EsportsMediaResolver();
