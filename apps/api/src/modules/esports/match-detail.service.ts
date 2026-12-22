import { esportsMediaResolver, toProxiedMediaPath } from './media-resolver.service.js';

export interface WatchLink {
  platform: 'Twitch' | 'YouTube' | 'Official';
  label: string;
  url: string;
}

export interface RosterLineupPlayer {
  handle: string;
  real_name: string;
  role: string;
  country_code: string;
  photo_image_address: string | null;
  mains: string[];
  season_rating: number;
}

export interface TeamRecentMatch {
  opponent_tag: string;
  score: string;
  outcome: 'W' | 'L';
  event: string;
}

export interface MapSeriesScore {
  map_number: number;
  map_name: string;
  home_score: number;
  away_score: number;
  status: 'completed' | 'live' | 'upcoming';
  picked_by: string;
}

export interface ScoreboardPlayerRow {
  handle: string;
  role: string;
  played_pick: string;
  photo_image_address: string | null;
  col1: string;
  col2: string;
  col3: string;
  rating: number;
}

export interface BattleRoyaleLobbyStanding {
  rank: number;
  team_or_duo_name: string;
  org_tag: string;
  points: number;
  wins: number;
  elims: number;
}

export interface BattleRoyaleLobbyState {
  format_label: string;
  current_game_number: number;
  total_games_count: number;
  map_or_stage_label: string;
  top_standings: BattleRoyaleLobbyStanding[];
}

export const BATTLE_ROYALE_GAME_SLUGS = new Set([
  'fortnite',
  'apex-legends',
  'pubg',
  'pubg-mobile',
  'free-fire',
]);

export function isBattleRoyaleGameSlug(slug?: string | null): boolean {
  if (!slug) return false;
  return BATTLE_ROYALE_GAME_SLUGS.has(slug.toLowerCase());
}

export function buildBattleRoyaleLobbyState(
  gameSlug?: string | null,
  matchStatus: string = 'live',
): BattleRoyaleLobbyState | null {
  if (!isBattleRoyaleGameSlug(gameSlug)) return null;
  const slug = gameSlug!.toLowerCase();
  const isCompleted = matchStatus === 'completed';
  const isScheduled = matchStatus === 'scheduled';

  const currentGame = isScheduled ? 0 : isCompleted ? 6 : 5;
  const totalGames = 6;
  const multiplier = isScheduled ? 0 : isCompleted ? 1.18 : 1;

  const scale = (rows: Array<{ name: string; tag: string; pts: number; wins: number; elims: number }>): BattleRoyaleLobbyStanding[] =>
    rows.map((r, idx) => ({
      rank: idx + 1,
      team_or_duo_name: r.name,
      org_tag: r.tag,
      points: Math.round(r.pts * multiplier),
      wins: isScheduled ? 0 : isCompleted ? r.wins + (idx === 0 ? 1 : 0) : r.wins,
      elims: Math.round(r.elims * multiplier),
    }));

  if (slug === 'fortnite') {
    return {
      format_label: '50 Dúos',
      current_game_number: currentGame,
      total_games_count: totalGames,
      map_or_stage_label: isScheduled
        ? 'Lobby Principal · 50 Dúos'
        : isCompleted
          ? 'Clasificación Final · 6 Partidas'
          : 'Isla Battle Royale · Zona 6',
      top_standings: scale([
        { name: 'Peterbot & Pollo', tag: 'FLCN', pts: 312, wins: 2, elims: 34 },
        { name: 'Bugha & Avivv', tag: 'DIG', pts: 289, wins: 1, elims: 26 },
        { name: 'Veno & Vico', tag: 'KC', pts: 271, wins: 1, elims: 24 },
        { name: 'Clix & Eomzo', tag: 'NRG', pts: 248, wins: 1, elims: 21 },
        { name: 'MrSavage & Mongraal', tag: 'HERO', pts: 231, wins: 0, elims: 19 },
        { name: 'Queasy & Th0masHD', tag: 'G2', pts: 218, wins: 0, elims: 17 },
        { name: 'Kami & Setty', tag: 'TL', pts: 204, wins: 0, elims: 15 },
        { name: 'Malibuca & Merstach', tag: 'M8', pts: 192, wins: 0, elims: 16 },
      ]),
    };
  }

  if (slug === 'apex-legends') {
    return {
      format_label: '20 Escuadras',
      current_game_number: currentGame,
      total_games_count: totalGames,
      map_or_stage_label: isScheduled
        ? "World's Edge · 20 Escuadras"
        : isCompleted
          ? 'Match Point Finalizado'
          : "World's Edge · Anillo 4",
      top_standings: scale([
        { name: 'Team Falcons', tag: 'FLCN', pts: 68, wins: 2, elims: 38 },
        { name: 'TSM', tag: 'TSM', pts: 59, wins: 1, elims: 31 },
        { name: 'DarkZero', tag: 'DZ', pts: 54, wins: 1, elims: 27 },
        { name: 'Fnatic', tag: 'FNC', pts: 47, wins: 1, elims: 25 },
        { name: 'Complexity', tag: 'COL', pts: 42, wins: 0, elims: 22 },
        { name: 'Team Liquid', tag: 'TL', pts: 38, wins: 0, elims: 19 },
      ]),
    };
  }

  if (slug === 'pubg' || slug === 'pubg-mobile') {
    return {
      format_label: '16 Escuadras',
      current_game_number: currentGame,
      total_games_count: totalGames,
      map_or_stage_label: isScheduled
        ? 'Erangel · 16 Escuadras'
        : isCompleted
          ? 'Clasificación Final · 6 Partidas'
          : 'Erangel · Fase 6',
      top_standings: scale([
        { name: 'Twisted Minds', tag: 'TWIS', pts: 64, wins: 2, elims: 41 },
        { name: 'Natus Vincere', tag: 'NAVI', pts: 57, wins: 1, elims: 35 },
        { name: 'FaZe Clan', tag: 'FAZE', pts: 51, wins: 1, elims: 30 },
        { name: 'Gen.G', tag: 'GEN', pts: 46, wins: 1, elims: 26 },
        { name: 'Team Falcons', tag: 'FLCN', pts: 41, wins: 0, elims: 24 },
        { name: 'FURIA', tag: 'FUR', pts: 36, wins: 0, elims: 20 },
      ]),
    };
  }

  return {
    format_label: '12 Escuadras',
    current_game_number: currentGame,
    total_games_count: totalGames,
    map_or_stage_label: isScheduled
      ? 'Bermuda · 12 Escuadras'
      : isCompleted
        ? 'Tabla Final · 6 Partidas'
        : 'Bermuda · Zona Final',
    top_standings: scale([
      { name: 'Team Falcons', tag: 'FLCN', pts: 88, wins: 2, elims: 46 },
      { name: 'LOUD', tag: 'LOUD', pts: 76, wins: 1, elims: 39 },
      { name: 'FURIA', tag: 'FUR', pts: 69, wins: 1, elims: 34 },
      { name: 'MIBR', tag: 'MIBR', pts: 61, wins: 1, elims: 29 },
      { name: 'KRÜ Esports', tag: 'KRU', pts: 54, wins: 0, elims: 25 },
    ]),
  };
}

export function attachBattleRoyaleLobbyToMatches<T extends Record<string, any>>(matches: T[]): T[] {
  return matches.map((m) => {
    const slug = m.game?.slug as string | undefined;
    const lobby = buildBattleRoyaleLobbyState(slug, m.match_status);
    return {
      ...m,
      match_format_kind: lobby ? 'battle_royale' : 'head_to_head',
      battle_royale_lobby: lobby,
    };
  });
}

export interface MatchDetailPayload {
  id: string;
  match_format_kind?: 'head_to_head' | 'battle_royale';
  battle_royale_lobby?: BattleRoyaleLobbyState | null;
  match_status: 'scheduled' | 'live' | 'completed' | 'postponed' | 'cancelled';
  best_of_maps_count: number;
  home_roster_score: number;
  away_roster_score: number;
  scheduled_start_timestamp: string;
  game: { id: string; slug: string; full_name: string };
  tournament: { id: string; tournament_name: string; tier_level: string | null };
  home_team: { id: string; full_name: string; short_tag: string; logo_image_address: string | null };
  away_team: { id: string; full_name: string; short_tag: string; logo_image_address: string | null };
  where_to_watch: WatchLink[];
  community_prediction: { home_pct: number; away_pct: number; total_votes: number };
  head_to_head: {
    home_wins: number;
    away_wins: number;
    last_meetings: Array<{ date: string; score: string; winner_tag: string; event: string }>;
  };
  recent_form: {
    home: Array<'W' | 'L'>;
    away: Array<'W' | 'L'>;
    home_matches: TeamRecentMatch[];
    away_matches: TeamRecentMatch[];
  };
  team_stats: {
    home: { win_rate_pct: number; best_map: string; world_rank: number; avg_diff: string };
    away: { win_rate_pct: number; best_map: string; world_rank: number; avg_diff: string };
  };
  lineups: {
    home: RosterLineupPlayer[];
    away: RosterLineupPlayer[];
  };
  live_or_final_stats: null | {
    maps: MapSeriesScore[];
    stat_columns: [string, string, string];
    scoreboard: {
      home: ScoreboardPlayerRow[];
      away: ScoreboardPlayerRow[];
    };
    mvp: null | {
      handle: string;
      team_tag: string;
      photo_image_address: string | null;
      rating: number;
      summary: string;
    };
  };
}

export interface TournamentStandingRow {
  rank: number;
  org_name: string;
  short_tag: string;
  logo_image_address: string | null;
  played: number;
  wins: number;
  losses: number;
  map_diff: string;
  points: number;
  zone: 'playoffs' | 'playin' | 'eliminated';
  form: Array<'W' | 'L'>;
}

export interface TournamentLeaderRow {
  rank: number;
  handle: string;
  team_tag: string;
  role: string;
  photo_image_address: string | null;
  rating: number;
  primary_stat_label: string;
  primary_stat_value: string;
  kda: string;
}

export interface BattleRoyaleTournamentStandingRow {
  rank: number;
  players_label: string;
  org_tag: string;
  org_name: string;
  logo_image_address: string | null;
  games_played: number;
  wins: number;
  elims: number;
  avg_placement: string;
  points: number;
}

export interface BattleRoyaleParticipatingTeam {
  org_name: string;
  short_tag: string;
  region: string;
  logo_image_address: string | null;
  players: string[];
}

export interface BattleRoyaleGameBreakdown {
  game_number: number;
  status: 'completed' | 'live' | 'upcoming';
  map_name: string;
  winner_label: string | null;
  winner_org_tag: string | null;
  winner_elims: number | null;
  top_fragger: string | null;
  live_note: string | null;
}

export interface BattleRoyaleTournamentPayload {
  squad_mode: 'Solo' | 'Dúos' | 'Tríos' | 'Escuadras';
  lobby_size_label: string;
  current_game_number: number;
  total_games_count: number;
  scoring_summary: string;
  where_to_watch: WatchLink[];
  player_standings: BattleRoyaleTournamentStandingRow[];
  participating_teams: BattleRoyaleParticipatingTeam[];
  games_breakdown: BattleRoyaleGameBreakdown[];
}

export interface TournamentDetailPayload {
  id: string;
  tournament_format_kind?: 'head_to_head' | 'battle_royale';
  battle_royale_tournament?: BattleRoyaleTournamentPayload | null;
  tournament_name: string;
  tier_level: string;
  prize_pool_usd: number;
  region: string;
  season_label: string;
  game: { id: string; slug: string; full_name: string };
  standings: TournamentStandingRow[];
  top_players: TournamentLeaderRow[];
}

interface RosterSeedEntry {
  handle: string;
  real_name: string;
  role: string;
  country_code: string;
  mains: string[];
  rating: number;
}

const TEAM_ROSTERS_BY_GAME: Record<string, RosterSeedEntry[]> = {
  'valorant:SEN': [
    { handle: 'zekken', real_name: 'Zachary Patrone', role: 'Duelist', country_code: 'US', mains: ['Jett', 'Raze', 'Neon'], rating: 1.24 },
    { handle: 'TenZ', real_name: 'Tyson Ngo', role: 'Controller', country_code: 'CA', mains: ['Omen', 'Clove', 'Jett'], rating: 1.15 },
    { handle: 'johnqt', real_name: 'Mohamed Ouarid', role: 'IGL / Sentinel', country_code: 'MA', mains: ['Cypher', 'Vyse', 'Fade'], rating: 1.09 },
    { handle: 'Zellsis', real_name: 'Jordan Montemurro', role: 'Flex', country_code: 'US', mains: ['KAY/O', 'Breach', 'Viper'], rating: 1.06 },
    { handle: 'bang', real_name: 'Sean Bezerra', role: 'Controller', country_code: 'US', mains: ['Omen', 'Astra', 'Brimstone'], rating: 1.08 },
  ],
  'valorant:G2': [
    { handle: 'jawgemo', real_name: 'Alexander Mor', role: 'Duelist', country_code: 'KH', mains: ['Raze', 'Yoru', 'Neon'], rating: 1.19 },
    { handle: 'trent', real_name: 'Trent Cairns', role: 'Initiator', country_code: 'US', mains: ['Sova', 'Tejo', 'Fade'], rating: 1.21 },
    { handle: 'valyn', real_name: 'Jacob Batio', role: 'IGL / Controller', country_code: 'US', mains: ['Omen', 'Astra', 'Viper'], rating: 1.12 },
    { handle: 'leaf', real_name: 'Nathan Orf', role: 'Sentinel', country_code: 'US', mains: ['Cypher', 'Chamber', 'Killjoy'], rating: 1.17 },
    { handle: 'JonahP', real_name: 'Jonah Pulice', role: 'Flex', country_code: 'CA', mains: ['Breach', 'KAY/O', 'Viper'], rating: 1.04 },
  ],
  'valorant:KRU': [
    { handle: 'keznit', real_name: 'Angelo Mori', role: 'Duelist', country_code: 'CL', mains: ['Raze', 'Jett', 'Reyna'], rating: 1.22 },
    { handle: 'Mazino', real_name: 'Roberto Rivas', role: 'Flex', country_code: 'CL', mains: ['Harbor', 'KAY/O', 'Breach'], rating: 1.09 },
    { handle: 'Melser', real_name: 'Marco Amaro', role: 'IGL / Controller', country_code: 'CL', mains: ['Omen', 'Astra', 'Viper'], rating: 1.05 },
    { handle: 'Shyy', real_name: 'Fabian Usnayo', role: 'Sentinel', country_code: 'CL', mains: ['Killjoy', 'Cypher', 'Vyse'], rating: 1.11 },
    { handle: 'adverso', real_name: 'Benjamín Poblete', role: 'Initiator', country_code: 'CL', mains: ['Sova', 'Fade', 'Gekko'], rating: 1.03 },
  ],
  'valorant:LEV': [
    { handle: 'aspas', real_name: 'Erick Santos', role: 'Duelist', country_code: 'BR', mains: ['Jett', 'Neon', 'Raze'], rating: 1.31 },
    { handle: 'kiNgg', real_name: 'Francisco Aravena', role: 'IGL / Controller', country_code: 'CL', mains: ['Viper', 'Omen', 'Harbor'], rating: 1.14 },
    { handle: 'tex', real_name: 'Ian Botsch', role: 'Sentinel', country_code: 'DE', mains: ['Cypher', 'Chamber', 'Killjoy'], rating: 1.10 },
    { handle: 'C0M', real_name: 'Corbin Lee', role: 'Initiator', country_code: 'US', mains: ['Sova', 'Fade', 'Viper'], rating: 1.04 },
    { handle: 'Demon1', real_name: 'Max Mazanov', role: 'Flex', country_code: 'US', mains: ['Jett', 'Brimstone', 'Astra'], rating: 1.13 },
  ],
  'counter-strike-2:NAVI': [
    { handle: 's1mple', real_name: 'Oleksandr Kostyliev', role: 'AWPer', country_code: 'UA', mains: ['AWP', 'AK-47', 'Deagle'], rating: 1.26 },
    { handle: 'b1t', real_name: 'Valerij Vakhovsjkyj', role: 'Rifler', country_code: 'UA', mains: ['AK-47', 'M4A1-S'], rating: 1.16 },
    { handle: 'jL', real_name: 'Justinas Lekavičius', role: 'Entry Fragger', country_code: 'LT', mains: ['AK-47', 'MP9'], rating: 1.14 },
    { handle: 'iM', real_name: 'Mihai Ivan', role: 'Rifler', country_code: 'RO', mains: ['AK-47', 'M4A4'], rating: 1.11 },
    { handle: 'Aleksib', real_name: 'Aleksi Virolainen', role: 'IGL', country_code: 'FI', mains: ['M4A1-S', 'Utility'], rating: 0.99 },
  ],
  'counter-strike-2:VIT': [
    { handle: 'ZywOo', real_name: 'Mathieu Herbaut', role: 'AWPer', country_code: 'FR', mains: ['AWP', 'AK-47', 'M4A1-S'], rating: 1.34 },
    { handle: 'ropz', real_name: 'Robin Kool', role: 'Lurker', country_code: 'EE', mains: ['AK-47', 'M4A1-S'], rating: 1.18 },
    { handle: 'flameZ', real_name: 'Shahar Shushan', role: 'Entry Fragger', country_code: 'IL', mains: ['AK-47', 'MAC-10'], rating: 1.15 },
    { handle: 'mezii', real_name: 'William Merriman', role: 'Support', country_code: 'GB', mains: ['M4A1-S', 'AK-47'], rating: 1.06 },
    { handle: 'apEX', real_name: 'Dan Madesclaire', role: 'IGL', country_code: 'FR', mains: ['AK-47', 'Utility'], rating: 0.98 },
  ],
  'league-of-legends:T1': [
    { handle: 'Faker', real_name: 'Lee Sang-hyeok', role: 'Mid Laner', country_code: 'KR', mains: ['Azir', 'Orianna', 'Ahri'], rating: 1.25 },
    { handle: 'Keria', real_name: 'Ryu Min-seok', role: 'Support', country_code: 'KR', mains: ['Thresh', 'Bard', 'Renata'], rating: 1.22 },
    { handle: 'Gumayusi', real_name: 'Lee Min-hyeong', role: 'Bot Laner', country_code: 'KR', mains: ['Caitlyn', 'Varus', 'Jinx'], rating: 1.18 },
    { handle: 'Oner', real_name: 'Mun Hyeon-jun', role: 'Jungler', country_code: 'KR', mains: ['Lee Sin', 'Vi', 'Sejuani'], rating: 1.16 },
    { handle: 'Doran', real_name: 'Choi Hyeon-joon', role: 'Top Laner', country_code: 'KR', mains: ['Jax', 'Gnar', 'K’Sante'], rating: 1.11 },
  ],
  'league-of-legends:G2': [
    { handle: 'Caps', real_name: 'Rasmus Winther', role: 'Mid Laner', country_code: 'DK', mains: ['Sylas', 'LeBlanc', 'Tristana'], rating: 1.21 },
    { handle: 'BrokenBlade', real_name: 'Sergen Çelik', role: 'Top Laner', country_code: 'DE', mains: ['K’Sante', 'Aatrox', 'Zac'], rating: 1.13 },
    { handle: 'Hans Sama', real_name: 'Steven Liv', role: 'Bot Laner', country_code: 'FR', mains: ['Draven', 'Kalista', 'Lucian'], rating: 1.14 },
    { handle: 'SkewMond', real_name: 'Rudy Semaan', role: 'Jungler', country_code: 'FR', mains: ['Viego', 'Maokai', 'Zyra'], rating: 1.09 },
    { handle: 'Labrov', real_name: 'Labros Papoutsakis', role: 'Support', country_code: 'GR', mains: ['Rell', 'Nautilus', 'Rakan'], rating: 1.07 },
  ],
  'rocket-league:VIT': [
    { handle: 'zen', real_name: 'Alexis Bernier', role: 'Striker', country_code: 'FR', mains: ['Fennec', 'Octane'], rating: 1.32 },
    { handle: 'M0nkey M00n', real_name: 'Evan Rogez', role: 'Third Man Anchor', country_code: 'FR', mains: ['Fennec', 'Octane'], rating: 1.23 },
    { handle: 'ExoTiiK', real_name: 'Brice Bigeard', role: 'Playmaker', country_code: 'FR', mains: ['Fennec'], rating: 1.16 },
  ],
  'rocket-league:G2': [
    { handle: 'BeastMode', real_name: 'Landon Konerman', role: 'Striker', country_code: 'US', mains: ['Fennec', 'Octane'], rating: 1.24 },
    { handle: 'Daniel', real_name: 'Daniel Piecenski', role: 'Third Man Anchor', country_code: 'US', mains: ['Fennec'], rating: 1.22 },
    { handle: 'Atomic', real_name: 'Massimo Franceschi', role: 'Playmaker', country_code: 'US', mains: ['Octane', 'Fennec'], rating: 1.18 },
  ],
  'call-of-duty:OPTIC': [
    { handle: 'Shotzzy', real_name: 'Anthony Cuevas-Castro', role: 'Entry SMG', country_code: 'US', mains: ['Jackal PDW', 'Rival-9'], rating: 1.22 },
    { handle: 'Dashy', real_name: 'Brandon Otell', role: 'Main AR', country_code: 'CA', mains: ['Ames 85', 'MCW'], rating: 1.20 },
    { handle: 'Pred', real_name: 'Amer Zulbeari', role: 'Slayer SMG', country_code: 'AU', mains: ['Jackal PDW'], rating: 1.14 },
    { handle: 'Kenny', real_name: 'Kenneth Williams', role: 'Flex / IGL', country_code: 'US', mains: ['Ames 85'], rating: 1.07 },
  ],
  'call-of-duty:FAZE': [
    { handle: 'Cellium', real_name: 'McArthur Jovel', role: 'Main AR', country_code: 'US', mains: ['Ames 85', 'MCW'], rating: 1.25 },
    { handle: 'Simp', real_name: 'Chris Lehr', role: 'Slayer SMG', country_code: 'US', mains: ['Jackal PDW'], rating: 1.23 },
    { handle: 'aBeZy', real_name: 'Tyler Pharris', role: 'Entry SMG', country_code: 'US', mains: ['Jackal PDW'], rating: 1.15 },
    { handle: 'Drazah', real_name: 'Zack Jordan', role: 'Flex', country_code: 'US', mains: ['Ames 85'], rating: 1.11 },
  ],
  'gears-of-war-e-day:OPTIC': [
    { handle: 'MentaL', real_name: 'Billy Putnam', role: 'Slayer', country_code: 'US', mains: ['Gnasher', 'Longshot'], rating: 1.29 },
    { handle: 'Xplosive', real_name: 'Gilbert Polo', role: 'IGL / Support', country_code: 'US', mains: ['Lancer', 'Gnasher'], rating: 1.17 },
    { handle: 'SuMuNs', real_name: 'Nicholas Ranish', role: 'Flanker', country_code: 'US', mains: ['Gnasher', 'Boomshot'], rating: 1.15 },
    { handle: 'Praized', real_name: 'Alex Escalante', role: 'Anchor', country_code: 'US', mains: ['Lancer', 'Gnasher'], rating: 1.12 },
  ],
  'dota-2:TS': [
    { handle: 'Yatoro', real_name: 'Illya Mulyarchuk', role: 'Carry (Pos 1)', country_code: 'UA', mains: ['Morphling', 'Faceless Void', 'TB'], rating: 1.29 },
    { handle: 'Collapse', real_name: 'Magomed Khalilov', role: 'Offlaner (Pos 3)', country_code: 'RU', mains: ['Magnus', 'Mars', 'Tidehunter'], rating: 1.24 },
    { handle: 'Larl', real_name: 'Denis Sigitov', role: 'Mid (Pos 2)', country_code: 'RU', mains: ['Ember Spirit', 'Puck'], rating: 1.12 },
    { handle: 'Rue', real_name: 'Alexander Filin', role: 'Soft Support (Pos 4)', country_code: 'RU', mains: ['Rubick', 'Tusk'], rating: 1.09 },
    { handle: 'Miposhka', real_name: 'Yaroslav Naidenov', role: 'Captain (Pos 5)', country_code: 'RU', mains: ['Enchantress', 'Bane'], rating: 1.14 },
  ],
  'dota-2:TL': [
    { handle: 'miCKe', real_name: 'Michael Vu', role: 'Carry (Pos 1)', country_code: 'SE', mains: ['Nature’s Prophet', 'Luna', 'Lina'], rating: 1.21 },
    { handle: 'Nisha', real_name: 'Michał Jankowski', role: 'Mid (Pos 2)', country_code: 'PL', mains: ['Puck', 'Storm Spirit', 'Leshrac'], rating: 1.26 },
    { handle: 'Boxi', real_name: 'Samuel Svahn', role: 'Soft Support (Pos 4)', country_code: 'SE', mains: ['Tusk', 'Clockwerk'], rating: 1.15 },
    { handle: 'Insania', real_name: 'Aydin Sarkohi', role: 'Captain (Pos 5)', country_code: 'SE', mains: ['Oracle', 'Phoenix'], rating: 1.10 },
  ],
  'rainbow-six-siege:FAZE': [
    { handle: 'Cyber', real_name: 'Jaime Ramos', role: 'Entry Fragger', country_code: 'BR', mains: ['Ash', 'Buck', 'Azami'], rating: 1.27 },
    { handle: 'KDS', real_name: 'Eduardo Chiste', role: 'Entry / Flex', country_code: 'BR', mains: ['Iana', 'Doc', 'Lesion'], rating: 1.18 },
    { handle: 'Handyy', real_name: 'Matheus Resende', role: 'Flex', country_code: 'BR', mains: ['Sledge', 'Smoke', 'Fenrir'], rating: 1.19 },
    { handle: 'soulz1', real_name: 'Lucas Schinke', role: 'Hard Support', country_code: 'BR', mains: ['Thermite', 'Ace', 'Mute'], rating: 1.14 },
    { handle: 'VITAKING', real_name: 'Victor Santos', role: 'IGL / Support', country_code: 'BR', mains: ['Hibana', 'Kaid', 'Valkyrie'], rating: 1.11 },
  ],
  'rainbow-six-siege:FLCN': [
    { handle: 'Shaiiko', real_name: 'Stéphane Lebleu', role: 'Entry Fragger', country_code: 'FR', mains: ['Ash', 'Iana', 'Jäger'], rating: 1.31 },
    { handle: 'LikEfac', real_name: 'Théo Mariano', role: 'IGL / Flex', country_code: 'FR', mains: ['Buck', 'Valkyrie', 'Azami'], rating: 1.23 },
    { handle: 'Solotov', real_name: 'Fatih Türker', role: 'Entry', country_code: 'TR', mains: ['Dokk', 'Lesion', 'Fenrir'], rating: 1.17 },
    { handle: 'Yuzus', real_name: 'Josh Pritchard', role: 'Flex', country_code: 'GB', mains: ['Ram', 'Smoke', 'Mira'], rating: 1.19 },
    { handle: 'BriD', real_name: 'Loïc Chongthep', role: 'Hard Support', country_code: 'FR', mains: ['Thermite', 'Mute', 'Wamai'], rating: 1.16 },
  ],
  'fortnite:FLCN': [
    { handle: 'Peterbot', real_name: 'Peter Kata', role: 'Fragger', country_code: 'US', mains: ['Pump Shotgun', 'AR', 'Shockwave'], rating: 1.36 },
    { handle: 'Pollo', real_name: 'Miguel Moreno', role: 'IGL / Support', country_code: 'US', mains: ['Tarp / IGL', 'Shotgun', 'Mobility'], rating: 1.29 },
  ],
  'fortnite:DIG': [
    { handle: 'Bugha', real_name: 'Kyle Giersdorf', role: 'IGL', country_code: 'US', mains: ['Tarp / IGL', 'Shotgun', 'Surge AR'], rating: 1.24 },
    { handle: 'Clix', real_name: 'Cody Conrod', role: 'Fragger', country_code: 'US', mains: ['Boxfight', 'Pump Shotgun', 'SMG'], rating: 1.21 },
  ],
};

function getGameMapPool(gameSlug: string): string[] {
  switch (gameSlug) {
    case 'valorant':
      return ['Ascent', 'Bind', 'Haven', 'Split', 'Lotus'];
    case 'counter-strike-2':
      return ['Mirage', 'Inferno', 'Ancient', 'Anubis', 'Nuke'];
    case 'league-of-legends':
      return ['Game 1 · Rift', 'Game 2 · Rift', 'Game 3 · Rift', 'Game 4 · Rift', 'Game 5 · Rift'];
    case 'dota-2':
      return ['Game 1', 'Game 2', 'Game 3'];
    case 'rocket-league':
      return ['DFH Stadium', 'Mannfield', 'Champions Field', 'Utopia', 'Beckwith Park'];
    case 'call-of-duty':
      return ['Hardpoint · Skyline', 'S&D · Protocol', 'Control · Vault', 'Hardpoint · Hacienda', 'S&D · Red Card'];
    case 'rainbow-six-siege':
      return ['Clubhouse', 'Oregon', 'Chalet', 'Bank', 'Border'];
    case 'fortnite':
      return ['Lobby 1 · Finals', 'Lobby 2 · Finals', 'Lobby 3 · Finals', 'Lobby 4 · Finals', 'Lobby 5 · Finals'];
    case 'gears-of-war-e-day':
      return ['Gridlock', 'Canals', 'Clocktower', 'Fuel Depot'];
    default:
      return ['Map 1', 'Map 2', 'Map 3'];
  }
}

function getGenreStatColumns(gameSlug: string): [string, string, string] {
  if (gameSlug === 'league-of-legends' || gameSlug === 'dota-2' || gameSlug === 'mobile-legends') {
    return ['K/D/A', 'CS', 'GOLD'];
  }
  if (gameSlug === 'rocket-league') {
    return ['G / A', 'SAVES', 'PTS'];
  }
  return ['K/D/A', 'ADR', 'HS%'];
}

function buildGenericRoster(teamTag: string, gameSlug: string): RosterSeedEntry[] {
  const defaultMains =
    gameSlug === 'valorant'
      ? [['Jett', 'Raze'], ['Sova', 'Fade'], ['Omen', 'Viper'], ['Cypher', 'Killjoy'], ['Breach', 'KAY/O']]
      : gameSlug === 'counter-strike-2'
        ? [['AWP', 'AK-47'], ['AK-47', 'M4A1-S'], ['AK-47'], ['M4A1-S'], ['Utility']]
        : gameSlug === 'league-of-legends'
          ? [['Jax', 'Gnar'], ['Lee Sin', 'Vi'], ['Azir', 'Ahri'], ['Jinx', 'Varus'], ['Nautilus', 'Thresh']]
          : gameSlug === 'rocket-league'
            ? [['Fennec'], ['Octane'], ['Fennec']]
            : [['Gnasher', 'Lancer'], ['Lancer'], ['Gnasher'], ['Support']];

  const roles =
    gameSlug === 'rocket-league'
      ? ['Striker', 'Playmaker', 'Anchor']
      : gameSlug === 'league-of-legends'
        ? ['Top', 'Jungle', 'Mid', 'ADC', 'Support']
        : ['Star', 'Entry', 'Flex', 'Anchor', 'IGL'].slice(0, defaultMains.length);

  return roles.map((role, idx) => ({
    handle: `${teamTag}_${idx + 1}`,
    real_name: `${teamTag} Roster`,
    role,
    country_code: 'INT',
    mains: defaultMains[idx] ?? ['Flex'],
    rating: Number((1.18 - idx * 0.04).toFixed(2)),
  }));
}

function resolveSeededRoster(gameSlug: string, teamTag: string): RosterSeedEntry[] {
  const key = `${gameSlug}:${teamTag.toUpperCase()}`;
  return TEAM_ROSTERS_BY_GAME[key] ?? buildGenericRoster(teamTag.toUpperCase(), gameSlug);
}

/**
 * Flagship Fortnite FNCS & Rainbow Six Siege Six Invitational matches for Today
 * so both flagship titles always have rich live/scheduled cards on Day = Today.
 */
export function buildTodayFlagshipMatches() {
  const now = Date.now();
  return [
    {
      id: 'cat-match-fn-today-1',
      best_of_maps_count: 5,
      match_status: 'scheduled' as const,
      home_roster_score: 0,
      away_roster_score: 0,
      scheduled_start_timestamp: new Date(now + 2 * 60 * 60_000).toISOString(),
      stream_web_address: 'https://twitch.tv/fortnite',
      game: { id: 'game-fortnite', slug: 'fortnite', full_name: 'Fortnite' },
      tournament: {
        id: 'tourney-fncs-global',
        tournament_name: 'FNCS Global Championship',
        tier_level: 'S-Tier',
      },
      home_roster: {
        id: 'r-flcn-fn',
        roster_name: 'Team Falcons FNCS',
        organization: {
          id: 'org-flcn',
          full_name: 'Team Falcons',
          short_tag: 'FLCN',
          logo_image_address: null as string | null,
        },
      },
      away_roster: {
        id: 'r-dig-fn',
        roster_name: 'Dignitas FNCS',
        organization: {
          id: 'org-dig',
          full_name: 'Dignitas',
          short_tag: 'DIG',
          logo_image_address: null as string | null,
        },
      },
    },
    {
      id: 'cat-match-r6-today-1',
      best_of_maps_count: 3,
      match_status: 'scheduled' as const,
      home_roster_score: 0,
      away_roster_score: 0,
      scheduled_start_timestamp: new Date(now + 4 * 60 * 60_000).toISOString(),
      stream_web_address: 'https://twitch.tv/rainbow6',
      game: { id: 'game-r6', slug: 'rainbow-six-siege', full_name: 'Rainbow Six Siege' },
      tournament: {
        id: 'tourney-six-invitational',
        tournament_name: 'Six Invitational 2026',
        tier_level: 'S-Tier',
      },
      home_roster: {
        id: 'r-faze-r6',
        roster_name: 'FaZe Clan R6',
        organization: {
          id: 'org-faze',
          full_name: 'FaZe Clan',
          short_tag: 'FAZE',
          logo_image_address: null as string | null,
        },
      },
      away_roster: {
        id: 'r-flcn-r6',
        roster_name: 'Team Falcons R6',
        organization: {
          id: 'org-flcn',
          full_name: 'Team Falcons',
          short_tag: 'FLCN',
          logo_image_address: null as string | null,
        },
      },
    },
  ];
}

/**
 * Supplemental Yesterday (completed) and Tomorrow (scheduled) flagship matches so
 * all 3 lifecycle views (Pre-match, Live, Final + MVP) work richly every day.
 */
export function buildSupplementalMatchesByDay(day: 'yesterday' | 'tomorrow') {
  const now = Date.now();
  const offsetHours = day === 'yesterday' ? -18 : 22;

  if (day === 'yesterday') {
    return [
      {
        id: 'cat-match-val-y1',
        best_of_maps_count: 3,
        match_status: 'completed' as const,
        home_roster_score: 2,
        away_roster_score: 0,
        scheduled_start_timestamp: new Date(now + offsetHours * 3600_000).toISOString(),
        stream_web_address: 'https://twitch.tv/valorant',
        game: { id: 'game-valorant', slug: 'valorant', full_name: 'Valorant' },
        tournament: {
          id: 'tourney-vct-americas',
          tournament_name: 'VCT Americas Kickoff',
          tier_level: 'S-Tier',
        },
        home_roster: {
          id: 'r-sen-val',
          roster_name: 'Sentinels Valorant',
          organization: { id: 'org-sen', full_name: 'Sentinels', short_tag: 'SEN', logo_image_address: null as string | null },
        },
        away_roster: {
          id: 'r-kru-val',
          roster_name: 'KRÜ Esports Valorant',
          organization: { id: 'org-kru', full_name: 'KRÜ Esports', short_tag: 'KRU', logo_image_address: null as string | null },
        },
      },
      {
        id: 'cat-match-cs2-y1',
        best_of_maps_count: 3,
        match_status: 'completed' as const,
        home_roster_score: 2,
        away_roster_score: 1,
        scheduled_start_timestamp: new Date(now + (offsetHours + 2) * 3600_000).toISOString(),
        stream_web_address: 'https://twitch.tv/eslcs',
        game: { id: 'game-cs2', slug: 'counter-strike-2', full_name: 'Counter-Strike 2' },
        tournament: {
          id: 'tourney-esl-pro',
          tournament_name: 'ESL Pro League Season Finals',
          tier_level: 'S-Tier',
        },
        home_roster: {
          id: 'r-vit-cs2',
          roster_name: 'Team Vitality CS2',
          organization: { id: 'org-vit', full_name: 'Team Vitality', short_tag: 'VIT', logo_image_address: null as string | null },
        },
        away_roster: {
          id: 'r-navi-cs2',
          roster_name: 'Natus Vincere CS2',
          organization: { id: 'org-navi', full_name: 'Natus Vincere', short_tag: 'NAVI', logo_image_address: null as string | null },
        },
      },
      {
        id: 'cat-match-lol-y1',
        best_of_maps_count: 5,
        match_status: 'completed' as const,
        home_roster_score: 3,
        away_roster_score: 1,
        scheduled_start_timestamp: new Date(now + (offsetHours + 4) * 3600_000).toISOString(),
        stream_web_address: 'https://twitch.tv/riotgames',
        game: { id: 'game-lol', slug: 'league-of-legends', full_name: 'League of Legends' },
        tournament: {
          id: 'tourney-ili-lol',
          tournament_name: 'International League Invitational',
          tier_level: 'S-Tier',
        },
        home_roster: {
          id: 'r-t1-lol',
          roster_name: 'T1 LoL',
          organization: { id: 'org-t1', full_name: 'T1', short_tag: 'T1', logo_image_address: null as string | null },
        },
        away_roster: {
          id: 'r-g2-lol',
          roster_name: 'G2 Esports LoL',
          organization: { id: 'org-g2', full_name: 'G2 Esports', short_tag: 'G2', logo_image_address: null as string | null },
        },
      },
      {
        id: 'cat-match-r6-y1',
        best_of_maps_count: 3,
        match_status: 'completed' as const,
        home_roster_score: 2,
        away_roster_score: 1,
        scheduled_start_timestamp: new Date(now + (offsetHours + 5) * 3600_000).toISOString(),
        stream_web_address: 'https://twitch.tv/rainbow6',
        game: { id: 'game-r6', slug: 'rainbow-six-siege', full_name: 'Rainbow Six Siege' },
        tournament: {
          id: 'tourney-six-invitational',
          tournament_name: 'Six Invitational 2026',
          tier_level: 'S-Tier',
        },
        home_roster: {
          id: 'r-faze-r6',
          roster_name: 'FaZe Clan R6',
          organization: { id: 'org-faze', full_name: 'FaZe Clan', short_tag: 'FAZE', logo_image_address: null as string | null },
        },
        away_roster: {
          id: 'r-flcn-r6',
          roster_name: 'Team Falcons R6',
          organization: { id: 'org-flcn', full_name: 'Team Falcons', short_tag: 'FLCN', logo_image_address: null as string | null },
        },
      },
      {
        id: 'cat-match-fn-y1',
        best_of_maps_count: 5,
        match_status: 'completed' as const,
        home_roster_score: 3,
        away_roster_score: 2,
        scheduled_start_timestamp: new Date(now + (offsetHours + 6) * 3600_000).toISOString(),
        stream_web_address: 'https://twitch.tv/fortnite',
        game: { id: 'game-fortnite', slug: 'fortnite', full_name: 'Fortnite' },
        tournament: {
          id: 'tourney-fncs-global',
          tournament_name: 'FNCS Global Championship',
          tier_level: 'S-Tier',
        },
        home_roster: {
          id: 'r-flcn-fn',
          roster_name: 'Team Falcons FNCS',
          organization: { id: 'org-flcn', full_name: 'Team Falcons', short_tag: 'FLCN', logo_image_address: null as string | null },
        },
        away_roster: {
          id: 'r-dig-fn',
          roster_name: 'Dignitas FNCS',
          organization: { id: 'org-dig', full_name: 'Dignitas', short_tag: 'DIG', logo_image_address: null as string | null },
        },
      },
    ];
  }

  return [
    {
      id: 'cat-match-val-t1',
      best_of_maps_count: 3,
      match_status: 'scheduled' as const,
      home_roster_score: 0,
      away_roster_score: 0,
      scheduled_start_timestamp: new Date(now + offsetHours * 3600_000).toISOString(),
      stream_web_address: 'https://twitch.tv/valorant',
      game: { id: 'game-valorant', slug: 'valorant', full_name: 'Valorant' },
      tournament: {
        id: 'tourney-vct-americas',
        tournament_name: 'VCT Americas Kickoff',
        tier_level: 'S-Tier',
      },
      home_roster: {
        id: 'r-lev-val',
        roster_name: 'Leviatán Valorant',
        organization: { id: 'org-lev', full_name: 'Leviatán', short_tag: 'LEV', logo_image_address: null as string | null },
      },
      away_roster: {
        id: 'r-sen-val',
        roster_name: 'Sentinels Valorant',
        organization: { id: 'org-sen', full_name: 'Sentinels', short_tag: 'SEN', logo_image_address: null as string | null },
      },
    },
    {
      id: 'cat-match-cs2-t1',
      best_of_maps_count: 3,
      match_status: 'scheduled' as const,
      home_roster_score: 0,
      away_roster_score: 0,
      scheduled_start_timestamp: new Date(now + (offsetHours + 3) * 3600_000).toISOString(),
      stream_web_address: 'https://twitch.tv/eslcs',
      game: { id: 'game-cs2', slug: 'counter-strike-2', full_name: 'Counter-Strike 2' },
      tournament: {
        id: 'tourney-esl-pro',
        tournament_name: 'ESL Pro League Season Finals',
        tier_level: 'S-Tier',
      },
      home_roster: {
        id: 'r-flcn-cs2',
        roster_name: 'Team Falcons CS2',
        organization: { id: 'org-flcn', full_name: 'Team Falcons', short_tag: 'FLCN', logo_image_address: null as string | null },
      },
      away_roster: {
        id: 'r-navi-cs2',
        roster_name: 'Natus Vincere CS2',
        organization: { id: 'org-navi', full_name: 'Natus Vincere', short_tag: 'NAVI', logo_image_address: null as string | null },
      },
    },
    {
      id: 'cat-match-rl-t1',
      best_of_maps_count: 5,
      match_status: 'scheduled' as const,
      home_roster_score: 0,
      away_roster_score: 0,
      scheduled_start_timestamp: new Date(now + (offsetHours + 5) * 3600_000).toISOString(),
      stream_web_address: 'https://twitch.tv/rocketleague',
      game: { id: 'game-rl', slug: 'rocket-league', full_name: 'Rocket League' },
      tournament: {
        id: 'tourney-rlcs-major',
        tournament_name: 'RLCS Major Championship',
        tier_level: 'S-Tier',
      },
      home_roster: {
        id: 'r-kc-rl',
        roster_name: 'Karmine Corp RL',
        organization: { id: 'org-kc', full_name: 'Karmine Corp', short_tag: 'KC', logo_image_address: null as string | null },
      },
      away_roster: {
        id: 'r-vit-rl',
        roster_name: 'Team Vitality RL',
        organization: { id: 'org-vit', full_name: 'Team Vitality', short_tag: 'VIT', logo_image_address: null as string | null },
      },
    },
    {
      id: 'cat-match-r6-t1',
      best_of_maps_count: 3,
      match_status: 'scheduled' as const,
      home_roster_score: 0,
      away_roster_score: 0,
      scheduled_start_timestamp: new Date(now + (offsetHours + 2) * 3600_000).toISOString(),
      stream_web_address: 'https://twitch.tv/rainbow6',
      game: { id: 'game-r6', slug: 'rainbow-six-siege', full_name: 'Rainbow Six Siege' },
      tournament: {
        id: 'tourney-six-invitational',
        tournament_name: 'Six Invitational 2026',
        tier_level: 'S-Tier',
      },
      home_roster: {
        id: 'r-faze-r6',
        roster_name: 'FaZe Clan R6',
        organization: { id: 'org-faze', full_name: 'FaZe Clan', short_tag: 'FAZE', logo_image_address: null as string | null },
      },
      away_roster: {
        id: 'r-flcn-r6',
        roster_name: 'Team Falcons R6',
        organization: { id: 'org-flcn', full_name: 'Team Falcons', short_tag: 'FLCN', logo_image_address: null as string | null },
      },
    },
    {
      id: 'cat-match-fn-t1',
      best_of_maps_count: 5,
      match_status: 'scheduled' as const,
      home_roster_score: 0,
      away_roster_score: 0,
      scheduled_start_timestamp: new Date(now + (offsetHours + 4) * 3600_000).toISOString(),
      stream_web_address: 'https://twitch.tv/fortnite',
      game: { id: 'game-fortnite', slug: 'fortnite', full_name: 'Fortnite' },
      tournament: {
        id: 'tourney-fncs-global',
        tournament_name: 'FNCS Global Championship',
        tier_level: 'S-Tier',
      },
      home_roster: {
        id: 'r-flcn-fn',
        roster_name: 'Team Falcons FNCS',
        organization: { id: 'org-flcn', full_name: 'Team Falcons', short_tag: 'FLCN', logo_image_address: null as string | null },
      },
      away_roster: {
        id: 'r-dig-fn',
        roster_name: 'Dignitas FNCS',
        organization: { id: 'org-dig', full_name: 'Dignitas', short_tag: 'DIG', logo_image_address: null as string | null },
      },
    },
  ];
}

export function buildRichMatchDetail(
  match: {
    id: string;
    match_status: 'scheduled' | 'live' | 'completed' | 'postponed' | 'cancelled';
    best_of_maps_count: number;
    home_roster_score: number;
    away_roster_score: number;
    scheduled_start_timestamp: string;
    stream_web_address: string | null;
    game: { id: string; slug: string; full_name: string } | null;
    tournament: { id: string; tournament_name: string; tier_level: string | null } | null;
    home_roster: {
      id: string;
      roster_name: string;
      organization: {
        id: string;
        full_name: string;
        short_tag: string;
        logo_image_address?: string | null;
      } | null;
    } | null;
    away_roster: {
      id: string;
      roster_name: string;
      organization: {
        id: string;
        full_name: string;
        short_tag: string;
        logo_image_address?: string | null;
      } | null;
    } | null;
  },
  skipExternalMedia = false,
): MatchDetailPayload {
  const game = match.game ?? { id: 'game-valorant', slug: 'valorant', full_name: 'Valorant' };
  const tournament = match.tournament ?? {
    id: `tourney-${game.slug}`,
    tournament_name: `${game.full_name} Championship`,
    tier_level: 'S-Tier',
  };

  const homeOrg = match.home_roster?.organization ?? {
    id: 'home-org',
    full_name: 'Home Squad',
    short_tag: 'HOM',
    logo_image_address: null,
  };
  const awayOrg = match.away_roster?.organization ?? {
    id: 'away-org',
    full_name: 'Away Squad',
    short_tag: 'AWY',
    logo_image_address: null,
  };

  const homeSeed = resolveSeededRoster(game.slug, homeOrg.short_tag);
  const awaySeed = resolveSeededRoster(game.slug, awayOrg.short_tag);

  const logoMap = skipExternalMedia
    ? new Map<string, string | null>()
    : esportsMediaResolver.getCachedOrganizationsAndWarm([homeOrg, awayOrg]);

  const photoMap = skipExternalMedia
    ? new Map<string, string | null>()
    : esportsMediaResolver.getCachedPlayersAndWarm(
        [...homeSeed, ...awaySeed].map((p) => ({
          in_game_handle: p.handle,
          game_slug: game.slug,
        })),
      );

  const homeLineup: RosterLineupPlayer[] = homeSeed.map((p) => ({
    handle: p.handle,
    real_name: p.real_name,
    role: p.role,
    country_code: p.country_code,
    mains: p.mains,
    season_rating: p.rating,
    photo_image_address: photoMap.get(p.handle.toLowerCase()) ?? null,
  }));

  const awayLineup: RosterLineupPlayer[] = awaySeed.map((p) => ({
    handle: p.handle,
    real_name: p.real_name,
    role: p.role,
    country_code: p.country_code,
    mains: p.mains,
    season_rating: p.rating,
    photo_image_address: photoMap.get(p.handle.toLowerCase()) ?? null,
  }));

  const whereToWatch: WatchLink[] = [];
  if (match.stream_web_address) {
    whereToWatch.push({
      platform: match.stream_web_address.includes('youtube') ? 'YouTube' : 'Twitch',
      label: match.stream_web_address.includes('youtube') ? 'YouTube Esports' : 'Twitch Oficial',
      url: match.stream_web_address,
    });
  }
  whereToWatch.push({
    platform: 'YouTube',
    label: `${game.full_name} Esports VOD`,
    url: `https://youtube.com/results?search_query=${encodeURIComponent(`${homeOrg.short_tag} vs ${awayOrg.short_tag} ${game.full_name}`)}`,
  });

  const mapPool = getGameMapPool(game.slug);
  const statColumns = getGenreStatColumns(game.slug);

  let liveOrFinal: MatchDetailPayload['live_or_final_stats'] = null;
  if (match.match_status === 'live' || match.match_status === 'completed') {
    const totalDecided = match.home_roster_score + match.away_roster_score;
    const maps: MapSeriesScore[] = [];
    for (let i = 0; i < match.best_of_maps_count; i += 1) {
      const mapName = mapPool[i % mapPool.length] ?? `Map ${i + 1}`;
      if (i < totalDecided) {
        const homeWonMap = i < match.home_roster_score;
        const winScore = game.slug === 'rocket-league' ? 3 : game.slug === 'league-of-legends' || game.slug === 'dota-2' ? 1 : 13;
        const loseScore = game.slug === 'rocket-league' ? 1 : game.slug === 'league-of-legends' || game.slug === 'dota-2' ? 0 : 8 + (i % 4);
        maps.push({
          map_number: i + 1,
          map_name: mapName,
          home_score: homeWonMap ? winScore : loseScore,
          away_score: homeWonMap ? loseScore : winScore,
          status: 'completed',
          picked_by: i % 2 === 0 ? homeOrg.short_tag : awayOrg.short_tag,
        });
      } else if (match.match_status === 'live' && i === totalDecided) {
        maps.push({
          map_number: i + 1,
          map_name: mapName,
          home_score: game.slug === 'rocket-league' ? 2 : game.slug === 'league-of-legends' ? 14 : 9,
          away_score: game.slug === 'rocket-league' ? 1 : game.slug === 'league-of-legends' ? 11 : 7,
          status: 'live',
          picked_by: 'Decider',
        });
      } else if (match.match_status === 'live') {
        maps.push({
          map_number: i + 1,
          map_name: mapName,
          home_score: 0,
          away_score: 0,
          status: 'upcoming',
          picked_by: 'Decider',
        });
      }
    }

    const buildScoreRow = (p: RosterLineupPlayer, idx: number, boost: number): ScoreboardPlayerRow => {
      const kills = Math.max(4, Math.round(16 + boost - idx * 2));
      const deaths = Math.max(3, Math.round(11 + idx * 1.5 - boost * 0.4));
      const assists = Math.max(2, Math.round(6 + idx));
      if (game.slug === 'league-of-legends' || game.slug === 'dota-2') {
        return {
          handle: p.handle,
          role: p.role,
          played_pick: p.mains[0] ?? 'Flex',
          photo_image_address: p.photo_image_address,
          col1: `${Math.max(1, kills - 10)}/${Math.max(1, Math.round(deaths / 3))}/${assists + 3}`,
          col2: `${285 - idx * 35}`,
          col3: `${(14.8 - idx * 1.4).toFixed(1)}k`,
          rating: p.season_rating,
        };
      }
      if (game.slug === 'rocket-league') {
        return {
          handle: p.handle,
          role: p.role,
          played_pick: p.mains[0] ?? 'Fennec',
          photo_image_address: p.photo_image_address,
          col1: `${Math.max(1, 3 - idx)} / ${idx + 1}`,
          col2: `${3 + idx}`,
          col3: `${540 - idx * 65}`,
          rating: p.season_rating,
        };
      }
      return {
        handle: p.handle,
        role: p.role,
        played_pick: p.mains[0] ?? 'Flex',
        photo_image_address: p.photo_image_address,
        col1: `${kills}/${deaths}/${assists}`,
        col2: `${Math.round(168 + boost * 5 - idx * 11)}`,
        col3: `${Math.round(29 + (idx % 3) * 4)}%`,
        rating: p.season_rating,
      };
    };

    const homeWon = match.home_roster_score >= match.away_roster_score;
    const mvpSource = homeWon ? homeLineup[0] : awayLineup[0];
    const mvpTeamTag = homeWon ? homeOrg.short_tag : awayOrg.short_tag;

    liveOrFinal = {
      maps,
      stat_columns: statColumns,
      scoreboard: {
        home: homeLineup.map((p, i) => buildScoreRow(p, i, homeWon ? 4 : 1)),
        away: awayLineup.map((p, i) => buildScoreRow(p, i, homeWon ? 1 : 4)),
      },
      mvp:
        match.match_status === 'completed' && mvpSource
          ? {
              handle: mvpSource.handle,
              team_tag: mvpTeamTag,
              photo_image_address: mvpSource.photo_image_address,
              rating: mvpSource.season_rating,
              summary: `${mvpSource.mains[0] ?? mvpSource.role} · Rating ${mvpSource.season_rating}`,
            }
          : null,
    };
  }

  const brLobby = buildBattleRoyaleLobbyState(game.slug, match.match_status);

  return {
    id: match.id,
    match_format_kind: brLobby ? 'battle_royale' : 'head_to_head',
    battle_royale_lobby: brLobby,
    match_status: match.match_status,
    best_of_maps_count: match.best_of_maps_count,
    home_roster_score: match.home_roster_score,
    away_roster_score: match.away_roster_score,
    scheduled_start_timestamp: match.scheduled_start_timestamp,
    game,
    tournament,
    home_team: {
      id: homeOrg.id,
      full_name: homeOrg.full_name,
      short_tag: homeOrg.short_tag,
      logo_image_address:
        toProxiedMediaPath(homeOrg.logo_image_address) ??
        logoMap.get(homeOrg.short_tag.toUpperCase()) ??
        null,
    },
    away_team: {
      id: awayOrg.id,
      full_name: awayOrg.full_name,
      short_tag: awayOrg.short_tag,
      logo_image_address:
        toProxiedMediaPath(awayOrg.logo_image_address) ??
        logoMap.get(awayOrg.short_tag.toUpperCase()) ??
        null,
    },
    where_to_watch: whereToWatch,
    community_prediction: {
      home_pct: 58,
      away_pct: 42,
      total_votes: 1428,
    },
    head_to_head: {
      home_wins: 3,
      away_wins: 2,
      last_meetings: [
        { date: 'Nov 2026', score: '2 – 1', winner_tag: homeOrg.short_tag, event: tournament.tournament_name },
        { date: 'Aug 2026', score: '1 – 2', winner_tag: awayOrg.short_tag, event: `${game.full_name} Masters` },
        { date: 'May 2026', score: '2 – 0', winner_tag: homeOrg.short_tag, event: `${game.full_name} Stage 1` },
      ],
    },
    recent_form: {
      home: ['W', 'W', 'L', 'W', 'W'],
      away: ['W', 'L', 'W', 'W', 'L'],
      home_matches: [
        { opponent_tag: 'FNC', score: '2 – 0', outcome: 'W', event: tournament.tournament_name },
        { opponent_tag: 'C9', score: '2 – 1', outcome: 'W', event: tournament.tournament_name },
        { opponent_tag: 'TH', score: '1 – 2', outcome: 'L', event: 'International Qualifier' },
      ],
      away_matches: [
        { opponent_tag: 'NRG', score: '2 – 1', outcome: 'W', event: tournament.tournament_name },
        { opponent_tag: 'LOUD', score: '0 – 2', outcome: 'L', event: tournament.tournament_name },
        { opponent_tag: '100T', score: '2 – 0', outcome: 'W', event: 'International Qualifier' },
      ],
    },
    team_stats: {
      home: { win_rate_pct: 72, best_map: mapPool[0] ?? 'Map 1', world_rank: 2, avg_diff: '+3.8' },
      away: { win_rate_pct: 64, best_map: mapPool[1] ?? 'Map 2', world_rank: 4, avg_diff: '+2.1' },
    },
    lineups: {
      home: homeLineup,
      away: awayLineup,
    },
    live_or_final_stats: liveOrFinal,
  };
}

export function buildTournamentDetail(
  tournament: {
    id: string;
    tournament_name: string;
    tier_level?: string | null;
    prize_pool_united_states_dollars?: number | null;
    game: { id: string; slug: string; full_name: string } | null;
  },
  skipExternalMedia = false,
): TournamentDetailPayload {
  const game = tournament.game ?? { id: 'game-valorant', slug: 'valorant', full_name: 'Valorant' };

  const standingsSeedByGame: Record<
    string,
    Array<{ name: string; tag: string; w: number; l: number; diff: string; form: Array<'W' | 'L'> }>
  > = {
    valorant: [
      { name: 'Sentinels', tag: 'SEN', w: 5, l: 1, diff: '+7', form: ['W', 'W', 'W', 'L', 'W'] },
      { name: 'G2 Esports', tag: 'G2', w: 5, l: 1, diff: '+6', form: ['W', 'W', 'L', 'W', 'W'] },
      { name: 'Leviatán', tag: 'LEV', w: 4, l: 2, diff: '+4', form: ['W', 'L', 'W', 'W', 'W'] },
      { name: 'KRÜ Esports', tag: 'KRU', w: 4, l: 2, diff: '+2', form: ['W', 'W', 'L', 'W', 'L'] },
      { name: 'NRG', tag: 'NRG', w: 3, l: 3, diff: '0', form: ['L', 'W', 'W', 'L', 'W'] },
      { name: 'MIBR', tag: 'MIBR', w: 2, l: 4, diff: '-3', form: ['W', 'L', 'L', 'W', 'L'] },
      { name: 'LOUD', tag: 'LOUD', w: 2, l: 4, diff: '-5', form: ['L', 'L', 'W', 'L', 'W'] },
      { name: 'Cloud9', tag: 'C9', w: 1, l: 5, diff: '-7', form: ['L', 'L', 'L', 'W', 'L'] },
    ],
    'counter-strike-2': [
      { name: 'Team Vitality', tag: 'VIT', w: 5, l: 0, diff: '+9', form: ['W', 'W', 'W', 'W', 'W'] },
      { name: 'Natus Vincere', tag: 'NAVI', w: 4, l: 1, diff: '+6', form: ['W', 'W', 'L', 'W', 'W'] },
      { name: 'Team Spirit', tag: 'TS', w: 4, l: 1, diff: '+5', form: ['W', 'W', 'W', 'L', 'W'] },
      { name: 'Team Falcons', tag: 'FLCN', w: 3, l: 2, diff: '+2', form: ['W', 'L', 'W', 'W', 'L'] },
      { name: 'MOUZ', tag: 'MOUZ', w: 3, l: 2, diff: '+1', form: ['L', 'W', 'W', 'L', 'W'] },
      { name: 'FaZe Clan', tag: 'FAZE', w: 2, l: 3, diff: '-2', form: ['L', 'W', 'L', 'W', 'L'] },
      { name: 'FURIA', tag: 'FUR', w: 1, l: 4, diff: '-6', form: ['L', 'L', 'W', 'L', 'L'] },
      { name: 'Astralis', tag: 'AST', w: 0, l: 5, diff: '-9', form: ['L', 'L', 'L', 'L', 'L'] },
    ],
    'league-of-legends': [
      { name: 'Gen.G', tag: 'GEN', w: 6, l: 0, diff: '+10', form: ['W', 'W', 'W', 'W', 'W'] },
      { name: 'T1', tag: 'T1', w: 5, l: 1, diff: '+7', form: ['W', 'W', 'W', 'L', 'W'] },
      { name: 'Bilibili Gaming', tag: 'BLG', w: 4, l: 2, diff: '+4', form: ['W', 'L', 'W', 'W', 'W'] },
      { name: 'G2 Esports', tag: 'G2', w: 4, l: 2, diff: '+3', form: ['W', 'W', 'L', 'W', 'L'] },
      { name: 'Team Liquid', tag: 'TL', w: 2, l: 4, diff: '-3', form: ['L', 'W', 'L', 'W', 'L'] },
      { name: 'Fnatic', tag: 'FNC', w: 2, l: 4, diff: '-4', form: ['L', 'L', 'W', 'L', 'W'] },
    ],
    'rocket-league': [
      { name: 'Team Vitality', tag: 'VIT', w: 5, l: 1, diff: '+8', form: ['W', 'W', 'W', 'L', 'W'] },
      { name: 'Karmine Corp', tag: 'KC', w: 5, l: 1, diff: '+7', form: ['W', 'W', 'L', 'W', 'W'] },
      { name: 'G2 Esports', tag: 'G2', w: 4, l: 2, diff: '+4', form: ['W', 'L', 'W', 'W', 'W'] },
      { name: 'Team Falcons', tag: 'FLCN', w: 3, l: 3, diff: '+1', form: ['W', 'L', 'W', 'L', 'W'] },
      { name: 'Team BDS', tag: 'BDS', w: 2, l: 4, diff: '-3', form: ['L', 'W', 'L', 'W', 'L'] },
      { name: 'Gentle Mates', tag: 'M8', w: 1, l: 5, diff: '-8', form: ['L', 'L', 'W', 'L', 'L'] },
    ],
    'rainbow-six-siege': [
      { name: 'FaZe Clan', tag: 'FAZE', w: 6, l: 0, diff: '+11', form: ['W', 'W', 'W', 'W', 'W'] },
      { name: 'Team Falcons', tag: 'FLCN', w: 5, l: 1, diff: '+8', form: ['W', 'W', 'L', 'W', 'W'] },
      { name: 'FURIA', tag: 'FUR', w: 4, l: 2, diff: '+5', form: ['W', 'L', 'W', 'W', 'W'] },
      { name: 'w7m esports', tag: 'W7M', w: 4, l: 2, diff: '+3', form: ['W', 'W', 'L', 'W', 'L'] },
      { name: 'M80', tag: 'M80', w: 3, l: 3, diff: '0', form: ['L', 'W', 'W', 'L', 'W'] },
      { name: 'DarkZero Esports', tag: 'DZ', w: 2, l: 4, diff: '-4', form: ['L', 'W', 'L', 'L', 'W'] },
      { name: 'Spacestation Gaming', tag: 'SSG', w: 1, l: 5, diff: '-7', form: ['L', 'L', 'W', 'L', 'L'] },
      { name: 'G2 Esports', tag: 'G2', w: 1, l: 5, diff: '-8', form: ['L', 'L', 'L', 'W', 'L'] },
    ],
    fortnite: [
      { name: 'Team Falcons', tag: 'FLCN', w: 6, l: 0, diff: '+14', form: ['W', 'W', 'W', 'W', 'W'] },
      { name: 'Dignitas', tag: 'DIG', w: 5, l: 1, diff: '+9', form: ['W', 'W', 'L', 'W', 'W'] },
      { name: 'Karmine Corp', tag: 'KC', w: 4, l: 2, diff: '+6', form: ['W', 'L', 'W', 'W', 'W'] },
      { name: 'Gentle Mates', tag: 'M8', w: 4, l: 2, diff: '+4', form: ['W', 'W', 'L', 'W', 'L'] },
      { name: 'NRG', tag: 'NRG', w: 3, l: 3, diff: '+1', form: ['L', 'W', 'W', 'L', 'W'] },
      { name: 'HEROIC', tag: 'HERO', w: 2, l: 4, diff: '-3', form: ['L', 'W', 'L', 'L', 'W'] },
    ],
  };

  const leadersSeedByGame: Record<
    string,
    Array<{ handle: string; tag: string; role: string; rating: number; label: string; val: string; kda: string }>
  > = {
    valorant: [
      { handle: 'aspas', tag: 'LEV', role: 'Duelist', rating: 1.31, label: 'ACS', val: '264', kda: '1.48' },
      { handle: 'zekken', tag: 'SEN', role: 'Duelist', rating: 1.24, label: 'ACS', val: '252', kda: '1.39' },
      { handle: 'keznit', tag: 'KRU', role: 'Duelist', rating: 1.22, label: 'ACS', val: '248', kda: '1.34' },
      { handle: 'TenZ', tag: 'SEN', role: 'Controller', rating: 1.15, label: 'ACS', val: '221', kda: '1.31' },
      { handle: 'Derke', tag: 'VIT', role: 'Duelist', rating: 1.19, label: 'ACS', val: '241', kda: '1.29' },
    ],
    'counter-strike-2': [
      { handle: 'ZywOo', tag: 'VIT', role: 'AWPer', rating: 1.34, label: 'ADR', val: '91.4', kda: '1.52' },
      { handle: 'donk', tag: 'TS', role: 'Entry', rating: 1.32, label: 'ADR', val: '96.1', kda: '1.44' },
      { handle: 'm0NESY', tag: 'FLCN', role: 'AWPer', rating: 1.28, label: 'ADR', val: '84.7', kda: '1.47' },
      { handle: 's1mple', tag: 'NAVI', role: 'AWPer', rating: 1.26, label: 'ADR', val: '86.2', kda: '1.41' },
      { handle: 'NiKo', tag: 'FLCN', role: 'Rifler', rating: 1.21, label: 'ADR', val: '85.0', kda: '1.33' },
    ],
    'league-of-legends': [
      { handle: 'Chovy', tag: 'GEN', role: 'Mid', rating: 1.31, label: 'CS/m', val: '10.4', kda: '6.8' },
      { handle: 'Faker', tag: 'T1', role: 'Mid', rating: 1.25, label: 'CS/m', val: '9.6', kda: '5.4' },
      { handle: 'Keria', tag: 'T1', role: 'Support', rating: 1.22, label: 'KP%', val: '78%', kda: '5.9' },
      { handle: 'Caps', tag: 'G2', role: 'Mid', rating: 1.21, label: 'CS/m', val: '9.5', kda: '4.9' },
      { handle: 'Bin', tag: 'BLG', role: 'Top', rating: 1.19, label: 'DMG%', val: '27%', kda: '4.2' },
    ],
    'rocket-league': [
      { handle: 'zen', tag: 'VIT', role: 'Striker', rating: 1.32, label: 'G/G', val: '1.14', kda: '542 PTS' },
      { handle: 'Vatira', tag: 'KC', role: 'Striker', rating: 1.27, label: 'G/G', val: '1.06', kda: '518 PTS' },
      { handle: 'M0nkey M00n', tag: 'VIT', role: 'Anchor', rating: 1.23, label: 'SV/G', val: '2.31', kda: '496 PTS' },
      { handle: 'Rw9', tag: 'FLCN', role: 'Playmaker', rating: 1.21, label: 'SV/G', val: '2.45', kda: '488 PTS' },
    ],
    'rainbow-six-siege': [
      { handle: 'Shaiiko', tag: 'FLCN', role: 'Entry', rating: 1.31, label: 'KOST', val: '74%', kda: '1.46' },
      { handle: 'Cyber', tag: 'FAZE', role: 'Entry', rating: 1.27, label: 'KOST', val: '72%', kda: '1.39' },
      { handle: 'Spoit', tag: 'M80', role: 'Entry', rating: 1.24, label: 'KOST', val: '70%', kda: '1.34' },
      { handle: 'Kheyze', tag: 'FUR', role: 'Entry', rating: 1.22, label: 'KOST', val: '71%', kda: '1.31' },
      { handle: 'Beaulo', tag: 'DZ', role: 'Flex', rating: 1.19, label: 'KOST', val: '69%', kda: '1.26' },
    ],
    fortnite: [
      { handle: 'Peterbot', tag: 'FLCN', role: 'Fragger', rating: 1.36, label: 'ELIMS', val: '4.8/g', kda: '612 PTS' },
      { handle: 'Pollo', tag: 'FLCN', role: 'IGL', rating: 1.29, label: 'ELIMS', val: '3.9/g', kda: '584 PTS' },
      { handle: 'Bugha', tag: 'DIG', role: 'IGL', rating: 1.24, label: 'AVG PL', val: '#4.2', kda: '520 PTS' },
      { handle: 'Clix', tag: 'NRG', role: 'Fragger', rating: 1.21, label: 'ELIMS', val: '3.4/g', kda: '498 PTS' },
      { handle: 'MrSavage', tag: 'HERO', role: 'IGL', rating: 1.18, label: 'AVG PL', val: '#5.1', kda: '475 PTS' },
    ],
  };

  const standingsSeed = standingsSeedByGame[game.slug] ?? standingsSeedByGame.valorant!;
  const leadersSeed = [...(leadersSeedByGame[game.slug] ?? leadersSeedByGame.valorant!)].sort(
    (a, b) => b.rating - a.rating,
  );

  const logoMap = skipExternalMedia
    ? new Map<string, string | null>()
    : esportsMediaResolver.getCachedOrganizationsAndWarm(
        standingsSeed.map((row) => ({ short_tag: row.tag, full_name: row.name })),
      );

  const photoMap = skipExternalMedia
    ? new Map<string, string | null>()
    : esportsMediaResolver.getCachedPlayersAndWarm(
        leadersSeed.map((row) => ({ in_game_handle: row.handle, game_slug: game.slug })),
      );

  const isBrTournament = isBattleRoyaleGameSlug(game.slug);

  let brTournamentPayload: BattleRoyaleTournamentPayload | null = null;
  if (isBrTournament) {
    const slug = game.slug.toLowerCase();
    const isFortnite = slug === 'fortnite';
    const isApex = slug === 'apex-legends';
    const isPubg = slug === 'pubg' || slug === 'pubg-mobile';

    const squadMode: BattleRoyaleTournamentPayload['squad_mode'] = isFortnite
      ? 'Dúos'
      : isApex
        ? 'Tríos'
        : 'Escuadras';

    const lobbySizeLabel = isFortnite
      ? '50 Dúos'
      : isApex
        ? '20 Tríos'
        : isPubg
          ? '16 Escuadras'
          : '12 Escuadras';

    const scoringSummary = isFortnite
      ? 'Victory Royale: +65 pts · Eliminación: +4 pts'
      : isApex
        ? '1er lugar: +12 pts · Eliminación: +1 pt · Match Point 50'
        : isPubg
          ? 'WWCD: +10 pts · Eliminación: +1 pt'
          : 'Booyah: +12 pts · Eliminación: +1 pt';

    const brEntries = isFortnite
      ? [
          { players: ['Peterbot', 'Pollo'], org: 'Team Falcons', tag: 'FLCN', region: 'NA / MENA', wins: 2, elims: 34, avg: '#2.8', pts: 312 },
          { players: ['Bugha', 'Avivv'], org: 'Dignitas', tag: 'DIG', region: 'North America', wins: 1, elims: 26, avg: '#4.1', pts: 289 },
          { players: ['Veno', 'Vico'], org: 'Karmine Corp', tag: 'KC', region: 'Europe', wins: 1, elims: 24, avg: '#4.6', pts: 271 },
          { players: ['Clix', 'Eomzo'], org: 'NRG', tag: 'NRG', region: 'North America', wins: 1, elims: 21, avg: '#5.3', pts: 248 },
          { players: ['MrSavage', 'Mongraal'], org: 'HEROIC', tag: 'HERO', region: 'Europe', wins: 0, elims: 19, avg: '#6.2', pts: 231 },
          { players: ['Queasy', 'Th0masHD'], org: 'G2 Esports', tag: 'G2', region: 'Europe', wins: 0, elims: 17, avg: '#7.0', pts: 218 },
          { players: ['Kami', 'Setty'], org: 'Team Liquid', tag: 'TL', region: 'Europe', wins: 0, elims: 15, avg: '#7.8', pts: 204 },
          { players: ['Malibuca', 'Merstach'], org: 'Gentle Mates', tag: 'M8', region: 'Europe', wins: 0, elims: 16, avg: '#8.4', pts: 192 },
        ]
      : isApex
        ? [
            { players: ['ImperialHal', 'Zer0', 'Wxltzy'], org: 'Team Falcons', tag: 'FLCN', region: 'North America', wins: 2, elims: 38, avg: '#2.6', pts: 68 },
            { players: ['Reps', 'Verhulst', 'Zap'], org: 'TSM', tag: 'TSM', region: 'North America', wins: 1, elims: 31, avg: '#4.0', pts: 59 },
            { players: ['Sikezz', 'Genburten', 'Xynew'], org: 'DarkZero', tag: 'DZ', region: 'North America', wins: 1, elims: 27, avg: '#4.9', pts: 54 },
            { players: ['YukaF', 'Lykq', 'Satuki'], org: 'Fnatic', tag: 'FNC', region: 'APAC North', wins: 1, elims: 25, avg: '#5.4', pts: 47 },
            { players: ['Monsoon', 'Kimchi', 'Enemy'], org: 'Complexity', tag: 'COL', region: 'North America', wins: 0, elims: 22, avg: '#6.8', pts: 42 },
            { players: ['Yanya', 'Neazul', 'Jaguares'], org: 'Team Liquid', tag: 'TL', region: 'LATAM', wins: 0, elims: 19, avg: '#7.5', pts: 38 },
          ]
        : [
            { players: ['BatulinS', 'xmpl', 'Lu', 'Perfect1ks'], org: 'Twisted Minds', tag: 'TWIS', region: 'EMEA', wins: 2, elims: 41, avg: '#3.1', pts: 64 },
            { players: ['Hakatory', 'SoseD', 'Feyerist', 'DIFX'], org: 'Natus Vincere', tag: 'NAVI', region: 'EMEA', wins: 1, elims: 35, avg: '#4.2', pts: 57 },
            { players: ['Fexx', 'Gustav', 'jeemzz', 'curexi'], org: 'FaZe Clan', tag: 'FAZE', region: 'EMEA', wins: 1, elims: 30, avg: '#5.0', pts: 51 },
            { players: ['Pio', 'Esther', 'Adder', 'Rex'], org: 'Gen.G', tag: 'GEN', region: 'Korea', wins: 1, elims: 26, avg: '#5.9', pts: 46 },
            { players: ['hwinn', 'TGLTN', 'Shrimzy', 'Kickstart'], org: 'Team Falcons', tag: 'FLCN', region: 'Americas', wins: 0, elims: 24, avg: '#6.6', pts: 41 },
            { players: ['Sparkingg', 'Haven', 'zkrakeN', 'guizeraa'], org: 'FURIA', tag: 'FUR', region: 'Brazil', wins: 0, elims: 20, avg: '#7.8', pts: 36 },
          ];

    const brLogoMap = skipExternalMedia
      ? new Map<string, string | null>()
      : esportsMediaResolver.getCachedOrganizationsAndWarm(
          brEntries.map((row) => ({ short_tag: row.tag, full_name: row.org })),
        );

    const mapNames = isFortnite
      ? ['Isla Battle Royale', 'Isla Battle Royale', 'Isla Battle Royale', 'Isla Battle Royale', 'Isla Battle Royale', 'Isla Battle Royale']
      : isApex
        ? ["World's Edge", "World's Edge", 'Storm Point', 'Storm Point', "World's Edge", 'Storm Point']
        : isPubg
          ? ['Erangel', 'Erangel', 'Miramar', 'Miramar', 'Taego', 'Erangel']
          : ['Bermuda', 'Purgatorio', 'Alpine', 'Kalahari', 'Nexterra', 'Bermuda'];

    const watchUrl = isFortnite
      ? 'https://twitch.tv/fortnite'
      : isApex
        ? 'https://twitch.tv/playapex'
        : isPubg
          ? 'https://twitch.tv/pubg_battlegrounds'
          : 'https://youtube.com/@FreeFireEsports';

    brTournamentPayload = {
      squad_mode: squadMode,
      lobby_size_label: lobbySizeLabel,
      current_game_number: 5,
      total_games_count: 6,
      scoring_summary: scoringSummary,
      where_to_watch: [
        { platform: 'Twitch', label: `Twitch · ${game.full_name} Oficial`, url: watchUrl },
        {
          platform: 'YouTube',
          label: `YouTube · ${tournament.tournament_name}`,
          url: `https://www.youtube.com/results?search_query=${encodeURIComponent(tournament.tournament_name)}`,
        },
      ],
      player_standings: brEntries.map((entry, idx) => ({
        rank: idx + 1,
        players_label: entry.players.join(' & '),
        org_tag: entry.tag,
        org_name: entry.org,
        logo_image_address: brLogoMap.get(entry.tag.toUpperCase()) ?? null,
        games_played: 5,
        wins: entry.wins,
        elims: entry.elims,
        avg_placement: entry.avg,
        points: entry.pts,
      })),
      participating_teams: brEntries.map((entry) => ({
        org_name: entry.org,
        short_tag: entry.tag,
        region: entry.region,
        logo_image_address: brLogoMap.get(entry.tag.toUpperCase()) ?? null,
        players: entry.players,
      })),
      games_breakdown: [
        {
          game_number: 1,
          status: 'completed',
          map_name: mapNames[0]!,
          winner_label: brEntries[0]!.players.join(' & '),
          winner_org_tag: brEntries[0]!.tag,
          winner_elims: 9,
          top_fragger: `${brEntries[0]!.players[0]} (6 elims)`,
          live_note: null,
        },
        {
          game_number: 2,
          status: 'completed',
          map_name: mapNames[1]!,
          winner_label: brEntries[1]!.players.join(' & '),
          winner_org_tag: brEntries[1]!.tag,
          winner_elims: 7,
          top_fragger: `${brEntries[3]!.players[0]} (5 elims)`,
          live_note: null,
        },
        {
          game_number: 3,
          status: 'completed',
          map_name: mapNames[2]!,
          winner_label: brEntries[2]!.players.join(' & '),
          winner_org_tag: brEntries[2]!.tag,
          winner_elims: 11,
          top_fragger: `${brEntries[2]!.players[0]} (7 elims)`,
          live_note: null,
        },
        {
          game_number: 4,
          status: 'completed',
          map_name: mapNames[3]!,
          winner_label: brEntries[0]!.players.join(' & '),
          winner_org_tag: brEntries[0]!.tag,
          winner_elims: 8,
          top_fragger: `${brEntries[0]!.players[1] ?? brEntries[0]!.players[0]} (5 elims)`,
          live_note: null,
        },
        {
          game_number: 5,
          status: 'live',
          map_name: mapNames[4]!,
          winner_label: null,
          winner_org_tag: null,
          winner_elims: null,
          top_fragger: `${brEntries[3]!.players[0]} (6 elims en vivo)`,
          live_note: isFortnite ? 'Zona 6 · 14 dúos vivos' : 'Anillo 4 · 9 escuadras vivas',
        },
        {
          game_number: 6,
          status: 'upcoming',
          map_name: mapNames[5]!,
          winner_label: null,
          winner_org_tag: null,
          winner_elims: null,
          top_fragger: null,
          live_note: 'Última partida del lobby · Próximamente',
        },
      ],
    };
  }

  return {
    id: tournament.id,
    tournament_format_kind: isBrTournament ? 'battle_royale' : 'head_to_head',
    battle_royale_tournament: brTournamentPayload,
    tournament_name: tournament.tournament_name,
    tier_level: tournament.tier_level ?? 'S-Tier',
    prize_pool_usd: Number(tournament.prize_pool_united_states_dollars ?? 250000),
    region: 'International',
    season_label: '2026 Split 1',
    game,
    standings: standingsSeed.map((row, idx) => ({
      rank: idx + 1,
      org_name: row.name,
      short_tag: row.tag,
      logo_image_address: logoMap.get(row.tag.toUpperCase()) ?? null,
      played: row.w + row.l,
      wins: row.w,
      losses: row.l,
      map_diff: row.diff,
      points: row.w * 3,
      zone: idx < 4 ? 'playoffs' : idx < 6 ? 'playin' : 'eliminated',
      form: row.form,
    })),
    top_players: leadersSeed.map((row, idx) => ({
      rank: idx + 1,
      handle: row.handle,
      team_tag: row.tag,
      role: row.role,
      photo_image_address: photoMap.get(row.handle.toLowerCase()) ?? null,
      rating: row.rating,
      primary_stat_label: row.label,
      primary_stat_value: row.val,
      kda: row.kda,
    })),
  };
}
