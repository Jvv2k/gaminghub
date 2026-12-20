/**
 * Global competitive esports catalog baseline.
 * Merges cleanly with live Supabase DB rows (always preferring real DB UUID rows)
 * so the app immediately offers 34+ competitive games (Top 16 featured),
 * 42 global organizations, and 44+ pro players with Liquipedia darkmode logos & portraits.
 */

export interface CatalogGameEntry {
  id: string;
  slug: string;
  full_name: string;
  genre: string;
  publisher_name: string;
  supports_crosshair_codes: boolean;
  supports_controller_input: boolean;
  supports_camera_settings: boolean;
  available_roles: string[];
  available_maps: string[];
  is_featured: boolean;
  popularity_rank: number;
}

export interface CatalogOrgEntry {
  id: string;
  full_name: string;
  short_tag: string;
  region_name: string;
  country_code: string;
  game_slugs: string[];
  wiki: string;
  wiki_title: string;
  wikipedia?: string;
}

export interface CatalogPlayerEntry {
  id: string;
  in_game_handle: string;
  full_legal_name: string;
  nationality_country_code: string;
  primary_role: string;
  game_slug: string;
  game_name: string;
  org_tag: string;
  org_name: string;
  wiki: string;
  wiki_title: string;
  wikipedia?: string;
}

export const FEATURED_RANK_BY_SLUG: Record<string, number> = {
  valorant: 1,
  'counter-strike-2': 2,
  fortnite: 3,
  'rainbow-six-siege': 4,
  'league-of-legends': 5,
  'rocket-league': 6,
  'dota-2': 7,
  'call-of-duty': 8,
  'apex-legends': 9,
  'mobile-legends': 10,
  'overwatch-2': 11,
  pubg: 12,
  'ea-sports-fc': 13,
  'street-fighter-6': 14,
  'halo-infinite': 15,
  'gears-of-war-e-day': 16,
};

export const EXTRA_COMPETITIVE_GAMES: CatalogGameEntry[] = [
  {
    id: 'cat-game-ssbu',
    slug: 'super-smash-bros-ultimate',
    full_name: 'Super Smash Bros. Ultimate',
    genre: 'Platform Fighter',
    publisher_name: 'Nintendo',
    supports_crosshair_codes: false,
    supports_controller_input: true,
    supports_camera_settings: false,
    available_roles: ['Main', 'Secondary', 'Counterpick'],
    available_maps: ['Battlefield', 'Final Destination', 'Pokemon Stadium 2', 'Smashville'],
    is_featured: false,
    popularity_rank: 17,
  },
  {
    id: 'cat-game-tekken8',
    slug: 'tekken-8',
    full_name: 'Tekken 8',
    genre: 'Fighting Game Esports',
    publisher_name: 'Bandai Namco',
    supports_crosshair_codes: false,
    supports_controller_input: true,
    supports_camera_settings: false,
    available_roles: ['Rushdown', 'Mishima', 'Grappler', 'Defensive', 'Mixup'],
    available_maps: ['Arena', 'Yakushima', 'Sanctum', 'Urban Square'],
    is_featured: false,
    popularity_rank: 18,
  },
  {
    id: 'cat-game-pubgm',
    slug: 'pubg-mobile',
    full_name: 'PUBG Mobile',
    genre: 'Mobile Battle Royale',
    publisher_name: 'Krafton / Level Infinite',
    supports_crosshair_codes: false,
    supports_controller_input: false,
    supports_camera_settings: false,
    available_roles: ['In-Game Leader', 'Fragger', 'Scout', 'Support'],
    available_maps: ['Erangel', 'Miramar', 'Sanhok', 'Vikendi'],
    is_featured: false,
    popularity_rank: 19,
  },
  {
    id: 'cat-game-freefire',
    slug: 'free-fire',
    full_name: 'Free Fire',
    genre: 'Mobile Battle Royale',
    publisher_name: 'Garena',
    supports_crosshair_codes: false,
    supports_controller_input: false,
    supports_camera_settings: false,
    available_roles: ['Rusher', 'In-Game Leader', 'Sniper', 'Support'],
    available_maps: ['Bermuda', 'Purgatory', 'Alpine', 'Nexterra'],
    is_featured: false,
    popularity_rank: 20,
  },
  {
    id: 'cat-game-hok',
    slug: 'honor-of-kings',
    full_name: 'Honor of Kings',
    genre: 'Mobile MOBA',
    publisher_name: 'TiMi Studio Group',
    supports_crosshair_codes: false,
    supports_controller_input: false,
    supports_camera_settings: false,
    available_roles: ['Clash Lane', 'Jungle', 'Mid Lane', 'Farm Lane', 'Roamer'],
    available_maps: ["King's Rift"],
    is_featured: false,
    popularity_rank: 21,
  },
  {
    id: 'cat-game-brawlstars',
    slug: 'brawl-stars',
    full_name: 'Brawl Stars',
    genre: 'Mobile Arena Brawler',
    publisher_name: 'Supercell',
    supports_crosshair_codes: false,
    supports_controller_input: false,
    supports_camera_settings: false,
    available_roles: ['Lane', 'Mid', 'Carry', 'Support'],
    available_maps: ['Gem Grab', 'Brawl Ball', 'Heist', 'Knockout', 'Hot Zone'],
    is_featured: false,
    popularity_rank: 22,
  },
  {
    id: 'cat-game-clashroyale',
    slug: 'clash-royale',
    full_name: 'Clash Royale',
    genre: 'Mobile Strategy Esports',
    publisher_name: 'Supercell',
    supports_crosshair_codes: false,
    supports_controller_input: false,
    supports_camera_settings: false,
    available_roles: ['Cycle', 'Beatdown', 'Control', 'Siege'],
    available_maps: ['Legendary Arena'],
    is_featured: false,
    popularity_rank: 23,
  },
  {
    id: 'cat-game-tft',
    slug: 'teamfight-tactics',
    full_name: 'Teamfight Tactics',
    genre: 'Auto Battler',
    publisher_name: 'Riot Games',
    supports_crosshair_codes: false,
    supports_controller_input: false,
    supports_camera_settings: false,
    available_roles: ['Flex', 'Reroll', 'Fast 8', 'Econ'],
    available_maps: ['Convergence'],
    is_featured: false,
    popularity_rank: 24,
  },
  {
    id: 'cat-game-marvelrivals',
    slug: 'marvel-rivals',
    full_name: 'Marvel Rivals',
    genre: 'Hero Shooter',
    publisher_name: 'NetEase Games',
    supports_crosshair_codes: true,
    supports_controller_input: true,
    supports_camera_settings: false,
    available_roles: ['Vanguard', 'Duelist', 'Strategist', 'Flex'],
    available_maps: ['Yggsgard', 'Tokyo 2099', 'Shin-Shibuya', 'Wakanda'],
    is_featured: false,
    popularity_rank: 25,
  },
  {
    id: 'cat-game-deadlock',
    slug: 'deadlock',
    full_name: 'Deadlock',
    genre: 'MOBA Shooter',
    publisher_name: 'Valve',
    supports_crosshair_codes: true,
    supports_controller_input: false,
    supports_camera_settings: false,
    available_roles: ['Carry', 'Solo Lane', 'Initiator', 'Support', 'Roamer'],
    available_maps: ['Cursed Apple'],
    is_featured: false,
    popularity_rank: 26,
  },
  {
    id: 'cat-game-sc2',
    slug: 'starcraft-2',
    full_name: 'StarCraft II',
    genre: 'Real-Time Strategy',
    publisher_name: 'Blizzard Entertainment',
    supports_crosshair_codes: false,
    supports_controller_input: false,
    supports_camera_settings: false,
    available_roles: ['Terran', 'Zerg', 'Protoss'],
    available_maps: ['Ladder Pool'],
    is_featured: false,
    popularity_rank: 27,
  },
  {
    id: 'cat-game-hearthstone',
    slug: 'hearthstone',
    full_name: 'Hearthstone',
    genre: 'Card Esports',
    publisher_name: 'Blizzard Entertainment',
    supports_crosshair_codes: false,
    supports_controller_input: false,
    supports_camera_settings: false,
    available_roles: ['Aggro', 'Control', 'Combo', 'Midrange'],
    available_maps: ['Standard Ladder'],
    is_featured: false,
    popularity_rank: 28,
  },
  {
    id: 'cat-game-vgc',
    slug: 'pokemon-vgc',
    full_name: 'Pokémon VGC',
    genre: 'Turn-Based Strategy',
    publisher_name: 'The Pokémon Company',
    supports_crosshair_codes: false,
    supports_controller_input: true,
    supports_camera_settings: false,
    available_roles: ['Hyper Offense', 'Balance', 'Trick Room', 'Weather'],
    available_maps: ['Regulation Arena'],
    is_featured: false,
    popularity_rank: 29,
  },
  {
    id: 'cat-game-nba2k',
    slug: 'nba-2k',
    full_name: 'NBA 2K',
    genre: 'Sports Esports',
    publisher_name: '2K Sports',
    supports_crosshair_codes: false,
    supports_controller_input: true,
    supports_camera_settings: true,
    available_roles: ['Point Guard', 'Shooting Guard', 'Lockdown', 'Power Forward', 'Center'],
    available_maps: ['2K League Arena'],
    is_featured: false,
    popularity_rank: 30,
  },
  {
    id: 'cat-game-f1',
    slug: 'f1-esports',
    full_name: 'F1 Sim Racing',
    genre: 'Sim Racing',
    publisher_name: 'EA Sports',
    supports_crosshair_codes: false,
    supports_controller_input: true,
    supports_camera_settings: true,
    available_roles: ['Lead Driver', 'Reserve Driver'],
    available_maps: ['Silverstone', 'Spa', 'Monza', 'Interlagos', 'Suzuka'],
    is_featured: false,
    popularity_rank: 31,
  },
  {
    id: 'cat-game-gt',
    slug: 'gran-turismo',
    full_name: 'Gran Turismo',
    genre: 'Sim Racing',
    publisher_name: 'Polyphony Digital',
    supports_crosshair_codes: false,
    supports_controller_input: true,
    supports_camera_settings: true,
    available_roles: ['GT3 Driver', 'Endurance'],
    available_maps: ['Nurburgring', 'Spa', 'Suzuka', 'Le Mans'],
    is_featured: false,
    popularity_rank: 32,
  },
  {
    id: 'cat-game-splatoon3',
    slug: 'splatoon-3',
    full_name: 'Splatoon 3',
    genre: 'Third-Person Shooter',
    publisher_name: 'Nintendo',
    supports_crosshair_codes: false,
    supports_controller_input: true,
    supports_camera_settings: false,
    available_roles: ['Slayer', 'Skirmisher', 'Support', 'Anchor'],
    available_maps: ['Splat Zones', 'Tower Control', 'Rainmaker', 'Clam Blitz'],
    is_featured: false,
    popularity_rank: 33,
  },
  {
    id: 'cat-game-chess',
    slug: 'chess',
    full_name: 'Competitive Chess',
    genre: 'Strategy Esports',
    publisher_name: 'Chess.com / FIDE',
    supports_crosshair_codes: false,
    supports_controller_input: false,
    supports_camera_settings: false,
    available_roles: ['Blitz', 'Rapid', 'Bullet', 'Classical'],
    available_maps: ['Online Arena'],
    is_featured: false,
    popularity_rank: 34,
  },
];

export const GLOBAL_ESPORTS_ORGS: CatalogOrgEntry[] = [
  { id: 'cat-org-geng', full_name: 'Gen.G', short_tag: 'GEN', region_name: 'South Korea', country_code: 'KR', game_slugs: ['league-of-legends', 'valorant', 'rocket-league', 'pubg'], wiki: 'leagueoflegends', wiki_title: 'Gen.G', wikipedia: 'Gen.G' },
  { id: 'cat-org-blg', full_name: 'Bilibili Gaming', short_tag: 'BLG', region_name: 'China', country_code: 'CN', game_slugs: ['league-of-legends', 'valorant'], wiki: 'leagueoflegends', wiki_title: 'Bilibili Gaming', wikipedia: 'Bilibili_Gaming' },
  { id: 'cat-org-c9', full_name: 'Cloud9', short_tag: 'C9', region_name: 'North America', country_code: 'US', game_slugs: ['valorant', 'league-of-legends', 'counter-strike-2', 'call-of-duty'], wiki: 'valorant', wiki_title: 'Cloud9', wikipedia: 'Cloud9' },
  { id: 'cat-org-100t', full_name: '100 Thieves', short_tag: '100T', region_name: 'North America', country_code: 'US', game_slugs: ['valorant', 'league-of-legends', 'call-of-duty', 'apex-legends'], wiki: 'valorant', wiki_title: '100 Thieves', wikipedia: '100_Thieves' },
  { id: 'cat-org-nrg', full_name: 'NRG', short_tag: 'NRG', region_name: 'North America', country_code: 'US', game_slugs: ['valorant', 'rocket-league', 'counter-strike-2'], wiki: 'valorant', wiki_title: 'NRG', wikipedia: 'NRG_Esports' },
  { id: 'cat-org-loud', full_name: 'LOUD', short_tag: 'LOUD', region_name: 'Brazil', country_code: 'BR', game_slugs: ['valorant', 'league-of-legends', 'free-fire', 'brawl-stars'], wiki: 'valorant', wiki_title: 'LOUD', wikipedia: 'LOUD_(esports)' },
  { id: 'cat-org-furia', full_name: 'FURIA', short_tag: 'FUR', region_name: 'Brazil', country_code: 'BR', game_slugs: ['counter-strike-2', 'valorant', 'rocket-league', 'rainbow-six-siege'], wiki: 'counterstrike', wiki_title: 'FURIA', wikipedia: 'Furia_Esports' },
  { id: 'cat-org-mibr', full_name: 'MIBR', short_tag: 'MIBR', region_name: 'Brazil', country_code: 'BR', game_slugs: ['valorant', 'counter-strike-2'], wiki: 'valorant', wiki_title: 'MIBR', wikipedia: 'MIBR' },
  { id: 'cat-org-prx', full_name: 'Paper Rex', short_tag: 'PRX', region_name: 'APAC', country_code: 'SG', game_slugs: ['valorant'], wiki: 'valorant', wiki_title: 'Paper Rex', wikipedia: 'Paper_Rex' },
  { id: 'cat-org-drx', full_name: 'DRX', short_tag: 'DRX', region_name: 'South Korea', country_code: 'KR', game_slugs: ['valorant', 'league-of-legends', 'tekken-8'], wiki: 'valorant', wiki_title: 'DRX', wikipedia: 'DRX_(esports)' },
  { id: 'cat-org-edg', full_name: 'EDward Gaming', short_tag: 'EDG', region_name: 'China', country_code: 'CN', game_slugs: ['valorant', 'league-of-legends'], wiki: 'valorant', wiki_title: 'EDward Gaming', wikipedia: 'Edward_Gaming' },
  { id: 'cat-org-kc', full_name: 'Karmine Corp', short_tag: 'KC', region_name: 'Europe', country_code: 'FR', game_slugs: ['valorant', 'rocket-league', 'league-of-legends', 'fortnite'], wiki: 'valorant', wiki_title: 'Karmine Corp', wikipedia: 'Karmine_Corp' },
  { id: 'cat-org-falcons', full_name: 'Team Falcons', short_tag: 'FLCN', region_name: 'MENA', country_code: 'SA', game_slugs: ['counter-strike-2', 'dota-2', 'rocket-league', 'apex-legends', 'call-of-duty'], wiki: 'counterstrike', wiki_title: 'Team Falcons', wikipedia: 'Team_Falcons' },
  { id: 'cat-org-mouz', full_name: 'MOUZ', short_tag: 'MOUZ', region_name: 'Europe', country_code: 'DE', game_slugs: ['counter-strike-2', 'dota-2', 'valorant'], wiki: 'counterstrike', wiki_title: 'MOUZ', wikipedia: 'Mouz' },
  { id: 'cat-org-astralis', full_name: 'Astralis', short_tag: 'AST', region_name: 'Europe', country_code: 'DK', game_slugs: ['counter-strike-2'], wiki: 'counterstrike', wiki_title: 'Astralis', wikipedia: 'Astralis' },
  { id: 'cat-org-heroic', full_name: 'HEROIC', short_tag: 'HERO', region_name: 'Europe', country_code: 'NO', game_slugs: ['counter-strike-2', 'dota-2', 'fortnite'], wiki: 'counterstrike', wiki_title: 'HEROIC', wikipedia: 'Heroic_(esports)' },
  { id: 'cat-org-vp', full_name: 'Virtus.pro', short_tag: 'VP', region_name: 'Europe', country_code: 'AM', game_slugs: ['counter-strike-2', 'dota-2', 'rainbow-six-siege', 'pubg-mobile'], wiki: 'counterstrike', wiki_title: 'Virtus.pro', wikipedia: 'Virtus.pro' },
  { id: 'cat-org-bds', full_name: 'Team BDS', short_tag: 'BDS', region_name: 'Europe', country_code: 'CH', game_slugs: ['rocket-league', 'league-of-legends', 'rainbow-six-siege'], wiki: 'rocketleague', wiki_title: 'Team BDS', wikipedia: 'Team_BDS' },
  { id: 'cat-org-m8', full_name: 'Gentle Mates', short_tag: 'M8', region_name: 'Europe', country_code: 'FR', game_slugs: ['valorant', 'rocket-league', 'fortnite', 'call-of-duty'], wiki: 'valorant', wiki_title: 'Gentle Mates', wikipedia: 'Gentle_Mates' },
  { id: 'cat-org-ssg', full_name: 'Spacestation Gaming', short_tag: 'SSG', region_name: 'North America', country_code: 'US', game_slugs: ['rocket-league', 'rainbow-six-siege', 'halo-infinite', 'apex-legends'], wiki: 'rocketleague', wiki_title: 'Spacestation Gaming', wikipedia: 'Spacestation_Gaming' },
  { id: 'cat-org-twis', full_name: 'Twisted Minds', short_tag: 'TWIS', region_name: 'MENA', country_code: 'SA', game_slugs: ['overwatch-2', 'pubg', 'rocket-league', 'tekken-8'], wiki: 'overwatch', wiki_title: 'Twisted Minds' },
  { id: 'cat-org-zeta', full_name: 'ZETA DIVISION', short_tag: 'ZETA', region_name: 'Japan', country_code: 'JP', game_slugs: ['valorant', 'brawl-stars', 'super-smash-bros-ultimate', 'street-fighter-6'], wiki: 'valorant', wiki_title: 'ZETA DIVISION', wikipedia: 'ZETA_DIVISION' },
  { id: 'cat-org-th', full_name: 'Team Heretics', short_tag: 'TH', region_name: 'Europe', country_code: 'ES', game_slugs: ['valorant', 'league-of-legends', 'call-of-duty'], wiki: 'valorant', wiki_title: 'Team Heretics', wikipedia: 'Team_Heretics' },
  { id: 'cat-org-koi', full_name: 'Movistar KOI', short_tag: 'KOI', region_name: 'Europe', country_code: 'ES', game_slugs: ['league-of-legends', 'valorant', 'call-of-duty'], wiki: 'valorant', wiki_title: 'KOI' },
  { id: 'cat-org-nip', full_name: 'Ninjas in Pyjamas', short_tag: 'NIP', region_name: 'Europe', country_code: 'SE', game_slugs: ['counter-strike-2', 'rainbow-six-siege', 'league-of-legends'], wiki: 'counterstrike', wiki_title: 'Ninjas in Pyjamas', wikipedia: 'Ninjas_in_Pyjamas' },
  { id: 'cat-org-eg', full_name: 'Evil Geniuses', short_tag: 'EG', region_name: 'North America', country_code: 'US', game_slugs: ['valorant', 'street-fighter-6'], wiki: 'valorant', wiki_title: 'Evil Geniuses', wikipedia: 'Evil_Geniuses' },
  { id: 'cat-org-talon', full_name: 'Talon Esports', short_tag: 'TLN', region_name: 'APAC', country_code: 'HK', game_slugs: ['valorant', 'dota-2', 'league-of-legends'], wiki: 'valorant', wiki_title: 'TALON' },
  { id: 'cat-org-wolves', full_name: 'Wolves Esports', short_tag: 'WOL', region_name: 'China', country_code: 'CN', game_slugs: ['valorant', 'honor-of-kings', 'rocket-league'], wiki: 'valorant', wiki_title: 'Wolves Esports' },
  { id: 'cat-org-sr', full_name: 'Shopify Rebellion', short_tag: 'SR', region_name: 'North America', country_code: 'CA', game_slugs: ['league-of-legends', 'halo-infinite', 'rocket-league', 'starcraft-2'], wiki: 'leagueoflegends', wiki_title: 'Shopify Rebellion' },
  { id: 'cat-org-col', full_name: 'Complexity Gaming', short_tag: 'COL', region_name: 'North America', country_code: 'US', game_slugs: ['counter-strike-2', 'rocket-league', 'apex-legends', 'halo-infinite'], wiki: 'counterstrike', wiki_title: 'Complexity Gaming', wikipedia: 'Complexity_Gaming' },
  { id: 'cat-org-w7m', full_name: 'w7m esports', short_tag: 'W7M', region_name: 'Brazil', country_code: 'BR', game_slugs: ['rainbow-six-siege'], wiki: 'rainbowsix', wiki_title: 'W7m esports' },
  { id: 'cat-org-dz', full_name: 'DarkZero Esports', short_tag: 'DZ', region_name: 'North America', country_code: 'US', game_slugs: ['rainbow-six-siege', 'apex-legends'], wiki: 'rainbowsix', wiki_title: 'DarkZero Esports' },
  { id: 'cat-org-m80', full_name: 'M80', short_tag: 'M80', region_name: 'North America', country_code: 'US', game_slugs: ['rainbow-six-siege', 'valorant', 'counter-strike-2'], wiki: 'rainbowsix', wiki_title: 'M80' },
  { id: 'cat-org-dig', full_name: 'Dignitas', short_tag: 'DIG', region_name: 'North America', country_code: 'US', game_slugs: ['fortnite', 'rocket-league', 'league-of-legends'], wiki: 'fortnite', wiki_title: 'Dignitas', wikipedia: 'Dignitas_(esports)' },
];

export const GLOBAL_PRO_PLAYERS: CatalogPlayerEntry[] = [
  // Valorant
  { id: 'cat-p-tenz', in_game_handle: 'TenZ', full_legal_name: 'Tyson Ngo', nationality_country_code: 'CA', primary_role: 'Controller', game_slug: 'valorant', game_name: 'Valorant', org_tag: 'SEN', org_name: 'Sentinels', wiki: 'valorant', wiki_title: 'TenZ', wikipedia: 'TenZ' },
  { id: 'cat-p-aspas', in_game_handle: 'aspas', full_legal_name: 'Erick Santos', nationality_country_code: 'BR', primary_role: 'Duelist', game_slug: 'valorant', game_name: 'Valorant', org_tag: 'MIBR', org_name: 'MIBR', wiki: 'valorant', wiki_title: 'Aspas' },
  { id: 'cat-p-zmjjkk', in_game_handle: 'ZmjjKK', full_legal_name: 'Zheng Yongkang', nationality_country_code: 'CN', primary_role: 'Duelist', game_slug: 'valorant', game_name: 'Valorant', org_tag: 'EDG', org_name: 'EDward Gaming', wiki: 'valorant', wiki_title: 'ZmjjKK' },
  { id: 'cat-p-f0rsaken', in_game_handle: 'f0rsakeN', full_legal_name: 'Jason Susanto', nationality_country_code: 'ID', primary_role: 'Flex', game_slug: 'valorant', game_name: 'Valorant', org_tag: 'PRX', org_name: 'Paper Rex', wiki: 'valorant', wiki_title: 'F0rsakeN' },
  { id: 'cat-p-jinggg', in_game_handle: 'Jinggg', full_legal_name: 'Wang Jing Jie', nationality_country_code: 'SG', primary_role: 'Duelist', game_slug: 'valorant', game_name: 'Valorant', org_tag: 'PRX', org_name: 'Paper Rex', wiki: 'valorant', wiki_title: 'Jinggg' },
  { id: 'cat-p-derke', in_game_handle: 'Derke', full_legal_name: 'Nikita Sirmitev', nationality_country_code: 'FI', primary_role: 'Duelist', game_slug: 'valorant', game_name: 'Valorant', org_tag: 'VIT', org_name: 'Team Vitality', wiki: 'valorant', wiki_title: 'Derke' },
  { id: 'cat-p-boaster', in_game_handle: 'Boaster', full_legal_name: 'Jake Howlett', nationality_country_code: 'GB', primary_role: 'In-Game Leader', game_slug: 'valorant', game_name: 'Valorant', org_tag: 'FNC', org_name: 'Fnatic', wiki: 'valorant', wiki_title: 'Boaster' },
  { id: 'cat-p-keznit', in_game_handle: 'keznit', full_legal_name: 'Angelo Mori', nationality_country_code: 'CL', primary_role: 'Duelist', game_slug: 'valorant', game_name: 'Valorant', org_tag: 'KRU', org_name: 'KRÜ Esports', wiki: 'valorant', wiki_title: 'Keznit' },
  { id: 'cat-p-miniboo', in_game_handle: 'MiniBoo', full_legal_name: 'Dominykas Lukaševičius', nationality_country_code: 'LT', primary_role: 'Duelist', game_slug: 'valorant', game_name: 'Valorant', org_tag: 'TH', org_name: 'Team Heretics', wiki: 'valorant', wiki_title: 'MiniBoo' },

  // Counter-Strike 2
  { id: 'cat-p-s1mple', in_game_handle: 's1mple', full_legal_name: 'Oleksandr Kostyliev', nationality_country_code: 'UA', primary_role: 'AWPer', game_slug: 'counter-strike-2', game_name: 'Counter-Strike 2', org_tag: 'NAVI', org_name: 'Natus Vincere', wiki: 'counterstrike', wiki_title: 'S1mple', wikipedia: 'S1mple' },
  { id: 'cat-p-donk', in_game_handle: 'donk', full_legal_name: 'Danil Kryshkovets', nationality_country_code: 'RU', primary_role: 'Entry Fragger', game_slug: 'counter-strike-2', game_name: 'Counter-Strike 2', org_tag: 'TS', org_name: 'Team Spirit', wiki: 'counterstrike', wiki_title: 'Donk' },
  { id: 'cat-p-m0nesy', in_game_handle: 'm0NESY', full_legal_name: 'Ilya Osipov', nationality_country_code: 'RU', primary_role: 'AWPer', game_slug: 'counter-strike-2', game_name: 'Counter-Strike 2', org_tag: 'FLCN', org_name: 'Team Falcons', wiki: 'counterstrike', wiki_title: 'M0NESY' },
  { id: 'cat-p-niko', in_game_handle: 'NiKo', full_legal_name: 'Nikola Kovač', nationality_country_code: 'BA', primary_role: 'Rifler', game_slug: 'counter-strike-2', game_name: 'Counter-Strike 2', org_tag: 'FLCN', org_name: 'Team Falcons', wiki: 'counterstrike', wiki_title: 'NiKo', wikipedia: 'NiKo' },
  { id: 'cat-p-ropz', in_game_handle: 'ropz', full_legal_name: 'Robin Kool', nationality_country_code: 'EE', primary_role: 'Lurker', game_slug: 'counter-strike-2', game_name: 'Counter-Strike 2', org_tag: 'VIT', org_name: 'Team Vitality', wiki: 'counterstrike', wiki_title: 'Ropz' },
  { id: 'cat-p-kscerato', in_game_handle: 'KSCERATO', full_legal_name: 'Kaike Cerato', nationality_country_code: 'BR', primary_role: 'Lurker', game_slug: 'counter-strike-2', game_name: 'Counter-Strike 2', org_tag: 'FUR', org_name: 'FURIA', wiki: 'counterstrike', wiki_title: 'KSCERATO' },
  { id: 'cat-p-fallen', in_game_handle: 'FalleN', full_legal_name: 'Gabriel Toledo', nationality_country_code: 'BR', primary_role: 'In-Game Leader', game_slug: 'counter-strike-2', game_name: 'Counter-Strike 2', org_tag: 'FUR', org_name: 'FURIA', wiki: 'counterstrike', wiki_title: 'FalleN', wikipedia: 'FalleN' },

  // League of Legends
  { id: 'cat-p-faker', in_game_handle: 'Faker', full_legal_name: 'Lee Sang-hyeok', nationality_country_code: 'KR', primary_role: 'Mid Laner', game_slug: 'league-of-legends', game_name: 'League of Legends', org_tag: 'T1', org_name: 'T1', wiki: 'leagueoflegends', wiki_title: 'Faker', wikipedia: 'Faker_(gamer)' },
  { id: 'cat-p-chovy', in_game_handle: 'Chovy', full_legal_name: 'Jeong Ji-hoon', nationality_country_code: 'KR', primary_role: 'Mid Laner', game_slug: 'league-of-legends', game_name: 'League of Legends', org_tag: 'GEN', org_name: 'Gen.G', wiki: 'leagueoflegends', wiki_title: 'Chovy', wikipedia: 'Chovy' },
  { id: 'cat-p-keria', in_game_handle: 'Keria', full_legal_name: 'Ryu Min-seok', nationality_country_code: 'KR', primary_role: 'Support', game_slug: 'league-of-legends', game_name: 'League of Legends', org_tag: 'T1', org_name: 'T1', wiki: 'leagueoflegends', wiki_title: 'Keria' },
  { id: 'cat-p-caps', in_game_handle: 'Caps', full_legal_name: 'Rasmus Winther', nationality_country_code: 'DK', primary_role: 'Mid Laner', game_slug: 'league-of-legends', game_name: 'League of Legends', org_tag: 'G2', org_name: 'G2 Esports', wiki: 'leagueoflegends', wiki_title: 'Caps', wikipedia: 'Caps_(gamer)' },
  { id: 'cat-p-bin', in_game_handle: 'Bin', full_legal_name: 'Chen Zebin', nationality_country_code: 'CN', primary_role: 'Top Laner', game_slug: 'league-of-legends', game_name: 'League of Legends', org_tag: 'BLG', org_name: 'Bilibili Gaming', wiki: 'leagueoflegends', wiki_title: 'Bin' },

  // Dota 2
  { id: 'cat-p-yatoro', in_game_handle: 'Yatoro', full_legal_name: 'Illya Mulyarchuk', nationality_country_code: 'UA', primary_role: 'Carry (Pos 1)', game_slug: 'dota-2', game_name: 'Dota 2', org_tag: 'TS', org_name: 'Team Spirit', wiki: 'dota2', wiki_title: 'Yatoro' },
  { id: 'cat-p-collapse', in_game_handle: 'Collapse', full_legal_name: 'Magomed Khalilov', nationality_country_code: 'RU', primary_role: 'Offlaner (Pos 3)', game_slug: 'dota-2', game_name: 'Dota 2', org_tag: 'TS', org_name: 'Team Spirit', wiki: 'dota2', wiki_title: 'Collapse' },
  { id: 'cat-p-miracle', in_game_handle: 'Miracle-', full_legal_name: 'Amer Al-Barkawi', nationality_country_code: 'JO', primary_role: 'Carry (Pos 1)', game_slug: 'dota-2', game_name: 'Dota 2', org_tag: 'TL', org_name: 'Team Liquid', wiki: 'dota2', wiki_title: 'Miracle-' },

  // Rocket League
  { id: 'cat-p-vatira', in_game_handle: 'Vatira', full_legal_name: 'Axel Touret', nationality_country_code: 'FR', primary_role: 'Striker', game_slug: 'rocket-league', game_name: 'Rocket League', org_tag: 'KC', org_name: 'Karmine Corp', wiki: 'rocketleague', wiki_title: 'Vatira' },
  { id: 'cat-p-monkeymoon', in_game_handle: 'M0nkey M00n', full_legal_name: 'Evan Rogez', nationality_country_code: 'FR', primary_role: 'Third Man Anchor', game_slug: 'rocket-league', game_name: 'Rocket League', org_tag: 'BDS', org_name: 'Team BDS', wiki: 'rocketleague', wiki_title: 'M0nkey M00n' },
  { id: 'cat-p-rw9', in_game_handle: 'Rw9', full_legal_name: 'Saleh Abdullah', nationality_country_code: 'SA', primary_role: 'Midfield Playmaker', game_slug: 'rocket-league', game_name: 'Rocket League', org_tag: 'FLCN', org_name: 'Team Falcons', wiki: 'rocketleague', wiki_title: 'Rw9' },
  { id: 'cat-p-firstkiller', in_game_handle: 'Firstkiller', full_legal_name: 'Jason Corral', nationality_country_code: 'US', primary_role: 'Striker', game_slug: 'rocket-league', game_name: 'Rocket League', org_tag: 'COL', org_name: 'Complexity Gaming', wiki: 'rocketleague', wiki_title: 'Firstkiller' },

  // Fortnite
  { id: 'cat-p-bugha', in_game_handle: 'Bugha', full_legal_name: 'Kyle Giersdorf', nationality_country_code: 'US', primary_role: 'In-Game Leader', game_slug: 'fortnite', game_name: 'Fortnite', org_tag: 'DIG', org_name: 'Dignitas', wiki: 'fortnite', wiki_title: 'Bugha', wikipedia: 'Bugha' },
  { id: 'cat-p-clix', in_game_handle: 'Clix', full_legal_name: 'Cody Conrod', nationality_country_code: 'US', primary_role: 'Fragger', game_slug: 'fortnite', game_name: 'Fortnite', org_tag: 'NRG', org_name: 'NRG', wiki: 'fortnite', wiki_title: 'Clix' },
  { id: 'cat-p-mrsavage', in_game_handle: 'MrSavage', full_legal_name: 'Martin Foss Andersen', nationality_country_code: 'NO', primary_role: 'In-Game Leader', game_slug: 'fortnite', game_name: 'Fortnite', org_tag: 'HERO', org_name: 'HEROIC', wiki: 'fortnite', wiki_title: 'MrSavage' },
  { id: 'cat-p-pollo', in_game_handle: 'Pollo', full_legal_name: 'Miguel Moreno', nationality_country_code: 'US', primary_role: 'Fragger', game_slug: 'fortnite', game_name: 'Fortnite', org_tag: 'FLCN', org_name: 'Team Falcons', wiki: 'fortnite', wiki_title: 'Pollo' },

  // Call of Duty
  { id: 'cat-p-shotzzy', in_game_handle: 'Shotzzy', full_legal_name: 'Anthony Cuevas-Castro', nationality_country_code: 'US', primary_role: 'Entry SMG', game_slug: 'call-of-duty', game_name: 'Call of Duty', org_tag: 'OPTIC', org_name: 'OpTic Gaming', wiki: 'callofduty', wiki_title: 'Shotzzy' },
  { id: 'cat-p-dashy', in_game_handle: 'Dashy', full_legal_name: 'Brandon Otell', nationality_country_code: 'CA', primary_role: 'Main AR', game_slug: 'call-of-duty', game_name: 'Call of Duty', org_tag: 'OPTIC', org_name: 'OpTic Gaming', wiki: 'callofduty', wiki_title: 'Dashy' },
  { id: 'cat-p-cellium', in_game_handle: 'Cellium', full_legal_name: 'McArthur Jovel', nationality_country_code: 'US', primary_role: 'Main AR', game_slug: 'call-of-duty', game_name: 'Call of Duty', org_tag: 'FAZE', org_name: 'FaZe Clan', wiki: 'callofduty', wiki_title: 'Cellium' },
  { id: 'cat-p-hydra', in_game_handle: 'HyDra', full_legal_name: 'Paco Rusiewiez', nationality_country_code: 'FR', primary_role: 'Slayer SMG', game_slug: 'call-of-duty', game_name: 'Call of Duty', org_tag: '100T', org_name: '100 Thieves', wiki: 'callofduty', wiki_title: 'HyDra' },

  // Apex Legends
  { id: 'cat-p-imperialhal', in_game_handle: 'ImperialHal', full_legal_name: 'Phillip Dosen', nationality_country_code: 'US', primary_role: 'In-Game Leader', game_slug: 'apex-legends', game_name: 'Apex Legends', org_tag: 'FLCN', org_name: 'Team Falcons', wiki: 'apexlegends', wiki_title: 'ImperialHal' },
  { id: 'cat-p-zer0', in_game_handle: 'Zer0', full_legal_name: 'Rhys Perry', nationality_country_code: 'AU', primary_role: 'In-Game Leader', game_slug: 'apex-legends', game_name: 'Apex Legends', org_tag: 'FLCN', org_name: 'Team Falcons', wiki: 'apexlegends', wiki_title: 'Zer0' },

  // Rainbow Six Siege
  { id: 'cat-p-spoit', in_game_handle: 'Spoit', full_legal_name: 'William Löfstedt', nationality_country_code: 'SE', primary_role: 'Entry Fragger', game_slug: 'rainbow-six-siege', game_name: 'Rainbow Six Siege', org_tag: 'M80', org_name: 'M80', wiki: 'rainbowsix', wiki_title: 'Spoit' },
  { id: 'cat-p-shaiiko', in_game_handle: 'Shaiiko', full_legal_name: 'Stéphane Lebleu', nationality_country_code: 'FR', primary_role: 'Entry Fragger', game_slug: 'rainbow-six-siege', game_name: 'Rainbow Six Siege', org_tag: 'FLCN', org_name: 'Team Falcons', wiki: 'rainbowsix', wiki_title: 'Shaiiko' },
  { id: 'cat-p-beaulo', in_game_handle: 'Beaulo', full_legal_name: 'Jason Doty', nationality_country_code: 'US', primary_role: 'Flex / Entry', game_slug: 'rainbow-six-siege', game_name: 'Rainbow Six Siege', org_tag: 'DZ', org_name: 'DarkZero Esports', wiki: 'rainbowsix', wiki_title: 'Beaulo' },
  { id: 'cat-p-kheyze', in_game_handle: 'Kheyze', full_legal_name: 'Diego Zanello', nationality_country_code: 'BR', primary_role: 'Entry Fragger', game_slug: 'rainbow-six-siege', game_name: 'Rainbow Six Siege', org_tag: 'FUR', org_name: 'FURIA', wiki: 'rainbowsix', wiki_title: 'Kheyze' },
  { id: 'cat-p-herdsz', in_game_handle: 'HerdsZ', full_legal_name: 'Gustavo Herdina', nationality_country_code: 'BR', primary_role: 'IGL / Flex', game_slug: 'rainbow-six-siege', game_name: 'Rainbow Six Siege', org_tag: 'FUR', org_name: 'FURIA', wiki: 'rainbowsix', wiki_title: 'HerdsZ' },

  // Fighting Games & Smash
  { id: 'cat-p-menard', in_game_handle: 'MenaRD', full_legal_name: 'Saul Leonardo Mena II', nationality_country_code: 'DO', primary_role: 'Rushdown', game_slug: 'street-fighter-6', game_name: 'Street Fighter 6', org_tag: 'FLCN', org_name: 'Team Falcons', wiki: 'fighters', wiki_title: 'MenaRD', wikipedia: 'MenaRD' },
  { id: 'cat-p-punk', in_game_handle: 'Punk', full_legal_name: 'Victor Woodley', nationality_country_code: 'US', primary_role: 'Rushdown', game_slug: 'street-fighter-6', game_name: 'Street Fighter 6', org_tag: 'FLCN', org_name: 'Team Falcons', wiki: 'fighters', wiki_title: 'Punk' },
  { id: 'cat-p-arslanash', in_game_handle: 'Arslan Ash', full_legal_name: 'Arslan Siddique', nationality_country_code: 'PK', primary_role: 'Rushdown', game_slug: 'tekken-8', game_name: 'Tekken 8', org_tag: 'TWIS', org_name: 'Twisted Minds', wiki: 'fighters', wiki_title: 'Arslan Ash', wikipedia: 'Arslan_Ash' },
  { id: 'cat-p-mkleo', in_game_handle: 'MkLeo', full_legal_name: 'Leonardo López Pérez', nationality_country_code: 'MX', primary_role: 'Main', game_slug: 'super-smash-bros-ultimate', game_name: 'Super Smash Bros. Ultimate', org_tag: 'LG', org_name: 'Luminosity', wiki: 'smash', wiki_title: 'MkLeo', wikipedia: 'MkLeo' },
];
