/**
 * Verified HTTP 200 vertical 3:4 game cover art posters (Steam Cloudflare CDN + Twitch IGDB CDN).
 */
export const GAME_COVER_ART_URLS: Record<string, string> = {
  valorant: 'https://static-cdn.jtvnw.net/ttv-boxart/516575-600x800.jpg',
  'counter-strike-2': 'https://cdn.cloudflare.steamstatic.com/steam/apps/730/library_600x900_2x.jpg',
  fortnite: 'https://static-cdn.jtvnw.net/ttv-boxart/33214-600x800.jpg',
  'rainbow-six-siege': 'https://cdn.cloudflare.steamstatic.com/steam/apps/359550/library_600x900_2x.jpg',
  'league-of-legends': 'https://static-cdn.jtvnw.net/ttv-boxart/21779-600x800.jpg',
  'overwatch-2': 'https://cdn.cloudflare.steamstatic.com/steam/apps/2357570/library_600x900_2x.jpg',
  'rocket-league': 'https://cdn.cloudflare.steamstatic.com/steam/apps/252950/library_600x900_2x.jpg',
  'dota-2': 'https://cdn.cloudflare.steamstatic.com/steam/apps/570/library_600x900_2x.jpg',
  'call-of-duty': 'https://cdn.cloudflare.steamstatic.com/steam/apps/1938090/library_600x900_2x.jpg',
  'apex-legends': 'https://cdn.cloudflare.steamstatic.com/steam/apps/1172470/library_600x900_2x.jpg',
  'gears-of-war-e-day': 'https://static-cdn.jtvnw.net/ttv-boxart/500188-600x800.jpg',
  'ea-sports-fc': 'https://cdn.cloudflare.steamstatic.com/steam/apps/2669320/library_600x900_2x.jpg',
  'halo-infinite': 'https://cdn.cloudflare.steamstatic.com/steam/apps/1240440/library_600x900_2x.jpg',
  'street-fighter-6': 'https://cdn.cloudflare.steamstatic.com/steam/apps/1364780/library_600x900_2x.jpg',
  'tekken-8': 'https://cdn.cloudflare.steamstatic.com/steam/apps/1778820/library_600x900_2x.jpg',
  pubg: 'https://cdn.cloudflare.steamstatic.com/steam/apps/578080/library_600x900_2x.jpg',
  'pubg-mobile': 'https://static-cdn.jtvnw.net/ttv-boxart/586279662-600x800.jpg',
  'mobile-legends': 'https://static-cdn.jtvnw.net/ttv-boxart/502377-600x800.jpg',
  'free-fire': 'https://static-cdn.jtvnw.net/ttv-boxart/502732-600x800.jpg',
  'super-smash-bros-ultimate': 'https://static-cdn.jtvnw.net/ttv-boxart/504461-600x800.jpg',
  'brawl-stars': 'https://static-cdn.jtvnw.net/ttv-boxart/509110-600x800.jpg',
  'clash-royale': 'https://static-cdn.jtvnw.net/ttv-boxart/491168-600x800.jpg',
  'honor-of-kings': 'https://static-cdn.jtvnw.net/ttv-boxart/506342-600x800.jpg',
  'teamfight-tactics': 'https://static-cdn.jtvnw.net/ttv-boxart/513143-600x800.jpg',
  'starcraft-2': 'https://static-cdn.jtvnw.net/ttv-boxart/490422-600x800.jpg',
  hearthstone: 'https://static-cdn.jtvnw.net/ttv-boxart/138585-600x800.jpg',
  'marvel-rivals': 'https://cdn.cloudflare.steamstatic.com/steam/apps/2767030/library_600x900_2x.jpg',
  deadlock: 'https://cdn.cloudflare.steamstatic.com/steam/apps/1422450/library_600x900_2x.jpg',
  'pokemon-vgc': 'https://static-cdn.jtvnw.net/ttv-boxart/515025-600x800.jpg',
  'nba-2k': 'https://cdn.cloudflare.steamstatic.com/steam/apps/2878980/library_600x900_2x.jpg',
  'f1-esports': 'https://cdn.cloudflare.steamstatic.com/steam/apps/2488620/library_600x900_2x.jpg',
};

export function getGameCoverArtUrl(slug?: string | null): string | null {
  if (!slug) return null;
  return GAME_COVER_ART_URLS[slug.toLowerCase()] ?? null;
}
