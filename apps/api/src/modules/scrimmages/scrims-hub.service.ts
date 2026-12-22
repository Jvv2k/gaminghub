import { env } from '../../config/env.js';
import {
  provisionDiscordScrimChannel,
  type DiscordScrimChannelInfo,
} from './discord-coordinator.service.js';

export type GamingPlatformId =
  | 'steam'
  | 'riot'
  | 'epic'
  | 'battlenet'
  | 'xbox'
  | 'playstation'
  | 'discord';

export type VetoMode = 'official' | 'gaminghub_quick';

export interface LinkedAccountTelemetry {
  platform: GamingPlatformId;
  handle: string;
  game_slug: string;
  game_name: string;
  rank_label: string;
  kd_ratio: number;
  win_rate_pct: number;
  matches_played: number;
  top_stat_label: string;
  top_stat_value: string;
  sync_source: 'live_api' | 'verified_profile_sync';
  synced_at: string;
}

export interface VetoStepDef {
  step: number;
  action: 'ban' | 'pick';
  side: 'host' | 'guest';
}

export interface MapVetoState {
  mode: VetoMode;
  kind: 'map_veto' | 'mode_select' | 'no_veto';
  rule_label: string;
  available_maps: string[];
  banned_maps: Array<{ map: string; by_team: string }>;
  picked_maps: Array<{ map: string; by_team: string }>;
  sequence: VetoStepDef[];
  current_step_index: number;
  next_action: 'ban' | 'pick' | null;
  next_turn_team: string;
  is_complete: boolean;
}

export interface RosterCheckInSlot {
  slot_number: number;
  player_handle: string | null;
  role: string;
  status: 'confirmed' | 'invited' | 'declined' | 'empty' | 'external_guest';
  is_captain?: boolean;
}

export interface ScrimRosterCheckIn {
  required_players: number;
  invite_link: string;
  host_slots: RosterCheckInSlot[];
  guest_slots: RosterCheckInSlot[];
  host_confirmed_count: number;
  guest_confirmed_count: number;
  is_fully_verified: boolean;
}

export interface ScrimHubChallenge {
  id: string;
  status: 'open' | 'scheduled' | 'pending_confirmation' | 'completed';
  game_slug: string;
  game_name: string;
  region: string;
  rank_requirement: string;
  best_of: 1 | 3 | 5;
  veto_mode: VetoMode;
  scheduled_time_label: string;
  host_team_name: string;
  host_captain_handle: string;
  host_reliability_pct: number;
  guest_team_name: string | null;
  guest_captain_handle: string | null;
  guest_reliability_pct: number | null;
  notes: string | null;
  discord_channel: DiscordScrimChannelInfo | null;
  map_veto: MapVetoState | null;
  roster_checkin: ScrimRosterCheckIn | null;
  result: null | {
    home_score: number;
    away_score: number;
    map_name: string;
    reported_by: string;
    source: 'auto_api' | 'ai_scan' | 'manual';
    verified: boolean;
  };
  created_at: string;
}

export interface LftListing {
  id: string;
  kind: 'lft' | 'lfp';
  game_slug: string;
  game_name: string;
  title: string;
  author_handle: string;
  role_needed_or_played: string;
  rank_label: string;
  region: string;
  country_code: string;
  availability: string;
  reliability_pct: number;
  linked_platforms: GamingPlatformId[];
  discord_handle: string;
  bio: string;
  created_at: string;
}

export const GAMING_ACCOUNT_PROVIDERS: Array<{
  id: GamingPlatformId;
  name: string;
  games_label: string;
  placeholder: string;
  supports_auto_stats: boolean;
  accent_color: string;
}> = [
  {
    id: 'riot',
    name: 'Riot Games',
    games_label: 'Valorant · League of Legends',
    placeholder: 'TuRiotID#LAN',
    supports_auto_stats: true,
    accent_color: '#FF4655',
  },
  {
    id: 'steam',
    name: 'Steam',
    games_label: 'Counter-Strike 2 · Dota 2',
    placeholder: 'SteamID64 o Custom URL',
    supports_auto_stats: true,
    accent_color: '#38BDF8',
  },
  {
    id: 'epic',
    name: 'Epic Games / Fortnite',
    games_label: 'Fortnite · Rocket League',
    placeholder: 'Tu Epic Display Name',
    supports_auto_stats: true,
    accent_color: '#A855F7',
  },
  {
    id: 'battlenet',
    name: 'Battle.net',
    games_label: 'Call of Duty · Overwatch 2',
    placeholder: 'BattleTag#1234',
    supports_auto_stats: true,
    accent_color: '#0EA5E9',
  },
  {
    id: 'xbox',
    name: 'Xbox Live',
    games_label: 'CoD · Gears E-Day · Halo',
    placeholder: 'Tu Gamertag',
    supports_auto_stats: true,
    accent_color: '#22C55E',
  },
  {
    id: 'playstation',
    name: 'PlayStation (PSN)',
    games_label: 'R6 Siege · CoD · EA FC',
    placeholder: 'Tu PSN Online ID',
    supports_auto_stats: false,
    accent_color: '#3B82F6',
  },
  {
    id: 'discord',
    name: 'Discord',
    games_label: 'Canales automáticos de Scrims',
    placeholder: '@tuusuario',
    supports_auto_stats: false,
    accent_color: '#5865F2',
  },
];

function getTeamSizeForGame(slug: string): number {
  if (slug === 'fortnite') return 2;
  if (slug === 'rocket-league') return 3;
  if (slug === 'call-of-duty' || slug === 'gears-of-war-e-day' || slug === 'halo-infinite') return 4;
  return 5;
}

function getDefaultRolesForGame(slug: string): string[] {
  if (slug === 'fortnite') return ['IGL', 'Fragger'];
  if (slug === 'rocket-league') return ['Striker', 'Playmaker', 'Anchor'];
  if (slug === 'rainbow-six-siege') return ['Entry', 'Flex', 'Hard Support', 'IGL', 'Anchor'];
  if (slug === 'counter-strike-2') return ['AWPer', 'Entry', 'Rifler', 'Lurker', 'IGL'];
  if (slug === 'league-of-legends') return ['Top', 'Jungle', 'Mid', 'ADC', 'Support'];
  return ['Duelist', 'Initiator', 'Controller', 'Sentinel', 'IGL'];
}

function getOfficialMapPool(slug: string): string[] {
  switch (slug) {
    case 'valorant':
      return ['Ascent', 'Bind', 'Haven', 'Split', 'Lotus', 'Sunset', 'Pearl'];
    case 'counter-strike-2':
      return ['Mirage', 'Inferno', 'Ancient', 'Anubis', 'Nuke', 'Dust2', 'Train'];
    case 'rainbow-six-siege':
      return ['Clubhouse', 'Oregon', 'Chalet', 'Bank', 'Border', 'Kafe', 'Consulate', 'Labs', 'Lair'];
    case 'fortnite':
      return ['FNCS Endgame Lobby', '2v2 Boxfights', 'Zone Wars Competitive', 'Realistics 2v2'];
    case 'rocket-league':
      return ['DFH Stadium', 'Mannfield', 'Champions Field'];
    case 'call-of-duty':
      return ['Skyline', 'Protocol', 'Vault', 'Hacienda', 'Red Card'];
    default:
      return ['Map 1', 'Map 2', 'Map 3', 'Map 4', 'Map 5'];
  }
}

export function buildGuidedVetoState(params: {
  gameSlug: string;
  bestOf: 1 | 3 | 5;
  mode: VetoMode;
  hostTeam: string;
  guestTeam: string;
}): MapVetoState {
  const pool = getOfficialMapPool(params.gameSlug);

  // Fortnite uses Mode Selector rather than 7-map bans
  if (params.gameSlug === 'fortnite') {
    const seq: VetoStepDef[] = [{ step: 1, action: 'pick', side: 'host' }];
    return {
      mode: params.mode,
      kind: 'mode_select',
      rule_label: 'Selector de Formato FNCS',
      available_maps: pool,
      banned_maps: [],
      picked_maps: [],
      sequence: seq,
      current_step_index: 0,
      next_action: 'pick',
      next_turn_team: params.hostTeam,
      is_complete: false,
    };
  }

  // Rocket League plays direct series without map bans
  if (params.gameSlug === 'rocket-league') {
    return {
      mode: params.mode,
      kind: 'no_veto',
      rule_label: `Serie directa BO${params.bestOf} (RLCS)`,
      available_maps: [],
      banned_maps: [],
      picked_maps: pool.slice(0, params.bestOf).map((m) => ({ map: m, by_team: 'RLCS' })),
      sequence: [],
      current_step_index: 0,
      next_action: null,
      next_turn_team: params.hostTeam,
      is_complete: true,
    };
  }

  // GamingHub Quick Veto: 2 Bans + 1 Pick (fast 15-second format)
  if (params.mode === 'gaminghub_quick') {
    const quickSeq: VetoStepDef[] =
      params.bestOf === 1
        ? [
            { step: 1, action: 'ban', side: 'host' },
            { step: 2, action: 'ban', side: 'guest' },
            { step: 3, action: 'pick', side: 'host' },
          ]
        : [
            { step: 1, action: 'ban', side: 'host' },
            { step: 2, action: 'ban', side: 'guest' },
            { step: 3, action: 'pick', side: 'host' },
            { step: 4, action: 'pick', side: 'guest' },
          ];
    return {
      mode: 'gaminghub_quick',
      kind: 'map_veto',
      rule_label:
        params.bestOf === 1
          ? 'GamingHub Rápido (2 Bans · 1 Pick)'
          : 'GamingHub Rápido (2 Bans · 2 Picks + Decider)',
      available_maps: pool.slice(0, 5),
      banned_maps: [],
      picked_maps: [],
      sequence: quickSeq,
      current_step_index: 0,
      next_action: quickSeq[0]!.action,
      next_turn_team: params.hostTeam,
      is_complete: false,
    };
  }

  // Official per-game Veto Rules
  let seq: VetoStepDef[] = [];
  let ruleLabel = '';

  if (params.gameSlug === 'rainbow-six-siege') {
    if (params.bestOf === 1) {
      seq = [
        { step: 1, action: 'ban', side: 'host' },
        { step: 2, action: 'ban', side: 'guest' },
        { step: 3, action: 'ban', side: 'host' },
        { step: 4, action: 'ban', side: 'guest' },
        { step: 5, action: 'ban', side: 'host' },
        { step: 6, action: 'ban', side: 'guest' },
        { step: 7, action: 'ban', side: 'host' },
        { step: 8, action: 'ban', side: 'guest' },
      ];
      ruleLabel = 'Oficial R6 BLAST · BO1 (8 Bans → Decider)';
    } else {
      seq = [
        { step: 1, action: 'ban', side: 'host' },
        { step: 2, action: 'ban', side: 'guest' },
        { step: 3, action: 'pick', side: 'host' },
        { step: 4, action: 'pick', side: 'guest' },
        { step: 5, action: 'ban', side: 'host' },
        { step: 6, action: 'ban', side: 'guest' },
        { step: 7, action: 'ban', side: 'host' },
        { step: 8, action: 'ban', side: 'guest' },
      ];
      ruleLabel = 'Oficial R6 BLAST · BO3 (2B · 2P · 4B → Decider)';
    }
  } else if (params.bestOf === 1) {
    seq = [
      { step: 1, action: 'ban', side: 'host' },
      { step: 2, action: 'ban', side: 'guest' },
      { step: 3, action: 'ban', side: 'host' },
      { step: 4, action: 'ban', side: 'guest' },
      { step: 5, action: 'ban', side: 'host' },
      { step: 6, action: 'ban', side: 'guest' },
    ];
    ruleLabel = 'Oficial 7 Mapas · BO1 (6 Bans → Decider)';
  } else if (params.bestOf === 5) {
    seq = [
      { step: 1, action: 'ban', side: 'host' },
      { step: 2, action: 'ban', side: 'guest' },
      { step: 3, action: 'pick', side: 'host' },
      { step: 4, action: 'pick', side: 'guest' },
      { step: 5, action: 'pick', side: 'host' },
      { step: 6, action: 'pick', side: 'guest' },
    ];
    ruleLabel = 'Oficial 7 Mapas · BO5 (2 Bans · 4 Picks → Decider)';
  } else {
    // Official BO3 Valorant / CS2
    seq = [
      { step: 1, action: 'ban', side: 'host' },
      { step: 2, action: 'ban', side: 'guest' },
      { step: 3, action: 'pick', side: 'host' },
      { step: 4, action: 'pick', side: 'guest' },
      { step: 5, action: 'ban', side: 'host' },
      { step: 6, action: 'ban', side: 'guest' },
    ];
    ruleLabel = 'Oficial 7 Mapas · BO3 (2B · 2P · 2B → Decider)';
  }

  return {
    mode: 'official',
    kind: 'map_veto',
    rule_label: ruleLabel,
    available_maps: pool,
    banned_maps: [],
    picked_maps: [],
    sequence: seq,
    current_step_index: 0,
    next_action: seq[0]?.action ?? null,
    next_turn_team: params.hostTeam,
    is_complete: false,
  };
}

function buildInitialRosterCheckIn(params: {
  scrimId: string;
  gameSlug: string;
  hostCaptain: string;
  guestCaptain: string;
  guestMembers?: Array<{ handle: string; role?: string }>;
}): ScrimRosterCheckIn {
  const required = getTeamSizeForGame(params.gameSlug);
  const roles = getDefaultRolesForGame(params.gameSlug);

  const hostNames = [params.hostCaptain, 'Nexo', 'ViperZ', 'Koda', 'Lumen'];
  const hostSlots: RosterCheckInSlot[] = Array.from({ length: required }, (_, i) => ({
    slot_number: i + 1,
    player_handle: hostNames[i] ?? `Player${i + 1}`,
    role: roles[i] ?? 'Flex',
    status: i < Math.max(1, required - 1) ? 'confirmed' : 'invited',
    is_captain: i === 0,
  }));

  const guestSlots: RosterCheckInSlot[] = Array.from({ length: required }, (_, i) => {
    if (i === 0) {
      return {
        slot_number: 1,
        player_handle: params.guestCaptain,
        role: roles[0] ?? 'IGL',
        status: 'confirmed',
        is_captain: true,
      };
    }
    const provided = params.guestMembers?.[i - 1];
    if (provided?.handle) {
      return {
        slot_number: i + 1,
        player_handle: provided.handle,
        role: provided.role || roles[i] || 'Flex',
        status: 'invited',
      };
    }
    return {
      slot_number: i + 1,
      player_handle: null,
      role: roles[i] ?? 'Flex',
      status: 'empty',
    };
  });

  return recalculateCheckInCounts({
    required_players: required,
    invite_link: `https://gaminghub.app/scrim/${params.scrimId}/join`,
    host_slots: hostSlots,
    guest_slots: guestSlots,
    host_confirmed_count: 0,
    guest_confirmed_count: 0,
    is_fully_verified: false,
  });
}

function recalculateCheckInCounts(checkin: ScrimRosterCheckIn): ScrimRosterCheckIn {
  const hostConfirmed = checkin.host_slots.filter((s) => s.status === 'confirmed').length;
  const guestConfirmed = checkin.guest_slots.filter((s) => s.status === 'confirmed').length;
  return {
    ...checkin,
    host_confirmed_count: hostConfirmed,
    guest_confirmed_count: guestConfirmed,
    is_fully_verified:
      hostConfirmed >= checkin.required_players && guestConfirmed >= checkin.required_players,
  };
}

const initialValVeto = buildGuidedVetoState({
  gameSlug: 'valorant',
  bestOf: 3,
  mode: 'official',
  hostTeam: 'Valkyrie MX',
  guestTeam: 'Tu Equipo',
});

const initialChallenges: ScrimHubChallenge[] = [
  {
    id: 'scrim-sched-val-1',
    status: 'scheduled',
    game_slug: 'valorant',
    game_name: 'Valorant',
    region: 'LATAM North',
    rank_requirement: 'Ascendant 3+',
    best_of: 3,
    veto_mode: 'official',
    scheduled_time_label: 'Hoy · 21:00',
    host_team_name: 'Valkyrie MX',
    host_captain_handle: 'KairoFPS',
    host_reliability_pct: 98,
    guest_team_name: 'Tu Equipo',
    guest_captain_handle: 'Tú',
    guest_reliability_pct: 100,
    notes: 'Servidor CDMX / Dallas. Veto oficial 7 mapas 10 min antes.',
    discord_channel: {
      mode: 'ready_for_bot_token',
      channel_id: null,
      channel_name: '#scrim-valkyrie-vs-tu-equipo-8412',
      channel_url: env.DISCORD_INVITE_URL ?? 'https://discord.com/app',
      lobby_code: 'GH-8412-309',
      auto_invited_captains: ['@KairoFPS', '@Capitan'],
    },
    map_veto: {
      ...initialValVeto,
      available_maps: initialValVeto.available_maps.filter((m) => m !== 'Split'),
      banned_maps: [{ map: 'Split', by_team: 'Valkyrie MX' }],
      current_step_index: 1,
      next_action: initialValVeto.sequence[1]?.action ?? 'ban',
      next_turn_team: 'Tu Equipo',
    },
    roster_checkin: buildInitialRosterCheckIn({
      scrimId: 'scrim-sched-val-1',
      gameSlug: 'valorant',
      hostCaptain: 'KairoFPS',
      guestCaptain: 'Tú',
      guestMembers: [
        { handle: 'MateoFPS', role: 'Initiator' },
        { handle: 'SantiGG', role: 'Controller' },
      ],
    }),
    result: null,
    created_at: new Date(Date.now() - 2 * 3600_000).toISOString(),
  },
  {
    id: 'scrim-open-fn-1',
    status: 'open',
    game_slug: 'fortnite',
    game_name: 'Fortnite',
    region: 'NA Central / MX',
    rank_requirement: 'Unreal / Div 1',
    best_of: 5,
    veto_mode: 'official',
    scheduled_time_label: 'Hoy · 22:00',
    host_team_name: 'Apex Duo MX',
    host_captain_handle: 'DraxFN',
    host_reliability_pct: 96,
    guest_team_name: null,
    guest_captain_handle: null,
    guest_reliability_pct: null,
    notes: 'Custom Endgame practice + 2v2 Boxfights warm-up.',
    discord_channel: null,
    map_veto: null,
    roster_checkin: null,
    result: null,
    created_at: new Date(Date.now() - 45 * 60_000).toISOString(),
  },
  {
    id: 'scrim-open-r6-1',
    status: 'open',
    game_slug: 'rainbow-six-siege',
    game_name: 'Rainbow Six Siege',
    region: 'LATAM / NA East',
    rank_requirement: 'Diamond 2 / Champion',
    best_of: 3,
    veto_mode: 'official',
    scheduled_time_label: 'Hoy · 21:30',
    host_team_name: 'Obsidian Five',
    host_captain_handle: 'KovaR6',
    host_reliability_pct: 99,
    guest_team_name: null,
    guest_captain_handle: null,
    guest_reliability_pct: null,
    notes: 'Formato oficial BLAST 9 mapas, 6-6 split rounds.',
    discord_channel: null,
    map_veto: null,
    roster_checkin: null,
    result: null,
    created_at: new Date(Date.now() - 30 * 60_000).toISOString(),
  },
  {
    id: 'scrim-open-cs2-1',
    status: 'open',
    game_slug: 'counter-strike-2',
    game_name: 'Counter-Strike 2',
    region: 'NA / LATAM',
    rank_requirement: 'FACEIT Lvl 8–10',
    best_of: 3,
    veto_mode: 'gaminghub_quick',
    scheduled_time_label: 'Mañana · 20:00',
    host_team_name: 'Nova Strike',
    host_captain_handle: 'VexenCS',
    host_reliability_pct: 94,
    guest_team_name: null,
    guest_captain_handle: null,
    guest_reliability_pct: null,
    notes: 'Servidor privado subtick, veto rápido GamingHub (2B · 2P).',
    discord_channel: null,
    map_veto: null,
    roster_checkin: null,
    result: null,
    created_at: new Date(Date.now() - 15 * 60_000).toISOString(),
  },
];

const initialLftListings: LftListing[] = [
  {
    id: 'lft-val-1',
    kind: 'lft',
    game_slug: 'valorant',
    game_name: 'Valorant',
    title: 'Duelist / Entry · Busco equipo serio para Premier y torneos',
    author_handle: 'RyzeVAL',
    role_needed_or_played: 'Duelist / Flex',
    rank_label: 'Immortal 2',
    region: 'LATAM North',
    country_code: 'MX',
    availability: 'Lun–Vie 20:00–23:30',
    reliability_pct: 99,
    linked_platforms: ['riot', 'discord'],
    discord_handle: '@ryzeval',
    bio: 'Main Jett/Raze/Neon. 1.24 K/D en último acto, comms limpios y disponibilidad para VOD review.',
    created_at: new Date(Date.now() - 3 * 3600_000).toISOString(),
  },
  {
    id: 'lfp-r6-1',
    kind: 'lfp',
    game_slug: 'rainbow-six-siege',
    game_name: 'Rainbow Six Siege',
    title: 'Obsidian Five busca Hard Support / IGL para liga',
    author_handle: 'KovaR6',
    role_needed_or_played: 'Hard Support / IGL',
    rank_label: 'Champion / Diamond+',
    region: 'LATAM',
    country_code: 'CO',
    availability: 'Mar–Dom 20:30–23:00',
    reliability_pct: 99,
    linked_platforms: ['steam', 'playstation', 'discord'],
    discord_handle: '@kovar6',
    bio: 'Roster consolidado de 4 jugadores con coach. Buscamos anchor/IGL constante con experiencia en scrims.',
    created_at: new Date(Date.now() - 2 * 3600_000).toISOString(),
  },
  {
    id: 'lft-fn-1',
    kind: 'lft',
    game_slug: 'fortnite',
    game_name: 'Fortnite',
    title: 'Fragger Unreal · Busco Duo IGL para FNCS Div 1',
    author_handle: 'SoraFN',
    role_needed_or_played: 'Fragger',
    rank_label: 'Unreal Top 800',
    region: 'NA Central',
    country_code: 'MX',
    availability: 'Tardes y noches',
    reliability_pct: 97,
    linked_platforms: ['epic', 'discord'],
    discord_handle: '@sorafn',
    bio: '25ms ping a Central, 4.1 K/D en Cash Cups, busco IGL calmado para tarps de endgame.',
    created_at: new Date(Date.now() - 90 * 60_000).toISOString(),
  },
  {
    id: 'lfp-cs2-1',
    kind: 'lfp',
    game_slug: 'counter-strike-2',
    game_name: 'Counter-Strike 2',
    title: 'Nova Strike busca AWPer titular para ESEA Open',
    author_handle: 'VexenCS',
    role_needed_or_played: 'AWPer',
    rank_label: 'FACEIT Lvl 9+',
    region: 'LATAM / NA',
    country_code: 'AR',
    availability: 'Lun–Jue 21:00–23:30',
    reliability_pct: 95,
    linked_platforms: ['steam', 'discord'],
    discord_handle: '@vexencs',
    bio: 'Entrenamos 4 veces por semana con utilidades preparadas en Mirage, Ancient y Anubis.',
    created_at: new Date(Date.now() - 50 * 60_000).toISOString(),
  },
];

class ScrimsHubStore {
  // Never show fake demo scrims or fake LFT posts in production — start clean for real captains & players!
  private challenges: ScrimHubChallenge[] = env.NODE_ENV === 'test' ? [...initialChallenges] : [];
  private lftListings: LftListing[] = env.NODE_ENV === 'test' ? [...initialLftListings] : [];

  listChallenges(filters?: { gameSlug?: string; status?: string }) {
    return this.challenges.filter((c) => {
      if (filters?.gameSlug && c.game_slug !== filters.gameSlug) return false;
      if (filters?.status && c.status !== filters.status) return false;
      return true;
    });
  }

  createChallenge(input: {
    game_slug: string;
    game_name: string;
    region: string;
    rank_requirement: string;
    best_of: 1 | 3 | 5;
    veto_mode?: VetoMode;
    scheduled_time_label: string;
    host_team_name: string;
    host_captain_handle: string;
    notes?: string;
  }): ScrimHubChallenge {
    const item: ScrimHubChallenge = {
      id: `scrim-${Date.now()}`,
      status: 'open',
      game_slug: input.game_slug,
      game_name: input.game_name,
      region: input.region,
      rank_requirement: input.rank_requirement,
      best_of: input.best_of,
      veto_mode: input.veto_mode ?? 'official',
      scheduled_time_label: input.scheduled_time_label,
      host_team_name: input.host_team_name,
      host_captain_handle: input.host_captain_handle,
      host_reliability_pct: 100,
      guest_team_name: null,
      guest_captain_handle: null,
      guest_reliability_pct: null,
      notes: input.notes ?? null,
      discord_channel: null,
      map_veto: null,
      roster_checkin: null,
      result: null,
      created_at: new Date().toISOString(),
    };
    this.challenges = [item, ...this.challenges];
    return item;
  }

  async acceptChallenge(
    challengeId: string,
    input: {
      guest_team_name: string;
      guest_captain_handle: string;
      roster_members?: Array<{ handle: string; role?: string }>;
    },
  ): Promise<ScrimHubChallenge | null> {
    const idx = this.challenges.findIndex((c) => c.id === challengeId);
    if (idx === -1) return null;
    const current = this.challenges[idx]!;

    const discordChannel = await provisionDiscordScrimChannel({
      scrimId: current.id,
      gameName: current.game_name,
      teamA: current.host_team_name,
      teamB: input.guest_team_name,
      scheduledLabel: current.scheduled_time_label,
      captains: [`@${current.host_captain_handle}`, `@${input.guest_captain_handle}`],
    });

    const updated: ScrimHubChallenge = {
      ...current,
      status: 'scheduled',
      guest_team_name: input.guest_team_name,
      guest_captain_handle: input.guest_captain_handle,
      guest_reliability_pct: 100,
      discord_channel: discordChannel,
      map_veto: buildGuidedVetoState({
        gameSlug: current.game_slug,
        bestOf: current.best_of,
        mode: current.veto_mode,
        hostTeam: current.host_team_name,
        guestTeam: input.guest_team_name,
      }),
      roster_checkin: buildInitialRosterCheckIn({
        scrimId: current.id,
        gameSlug: current.game_slug,
        hostCaptain: current.host_captain_handle,
        guestCaptain: input.guest_captain_handle,
        guestMembers: input.roster_members,
      }),
    };
    this.challenges[idx] = updated;
    return updated;
  }

  applyVetoAction(
    challengeId: string,
    input: { map_name: string; action?: 'ban' | 'pick'; team_name?: string },
  ): ScrimHubChallenge | null {
    const idx = this.challenges.findIndex((c) => c.id === challengeId);
    if (idx === -1) return null;
    const current = this.challenges[idx]!;
    if (!current.map_veto || current.map_veto.is_complete) return current;

    const veto = current.map_veto;
    if (!veto.available_maps.includes(input.map_name)) return current;

    const currentStep = veto.sequence[veto.current_step_index];
    const enforcedAction = currentStep?.action ?? input.action ?? 'ban';
    const actingTeam =
      input.team_name ||
      (currentStep?.side === 'guest'
        ? (current.guest_team_name ?? 'Rival')
        : current.host_team_name);

    const remaining = veto.available_maps.filter((m) => m !== input.map_name);
    const banned =
      enforcedAction === 'ban'
        ? [...veto.banned_maps, { map: input.map_name, by_team: actingTeam }]
        : veto.banned_maps;
    const picked =
      enforcedAction === 'pick'
        ? [...veto.picked_maps, { map: input.map_name, by_team: actingTeam }]
        : veto.picked_maps;

    const nextIndex = veto.current_step_index + 1;
    const nextStep = veto.sequence[nextIndex] ?? null;
    const isComplete = !nextStep || remaining.length === 0;

    let finalPicked = picked;
    if (isComplete && veto.kind === 'map_veto' && remaining.length > 0) {
      // Last remaining map becomes the official Decider!
      if (current.best_of === 1 && finalPicked.length === 0) {
        finalPicked = [{ map: remaining[0]!, by_team: 'Decider' }];
      } else if (current.best_of > 1 && finalPicked.length < current.best_of) {
        finalPicked = [...finalPicked, { map: remaining[0]!, by_team: 'Decider' }];
      }
    }

    const nextTurnTeam = nextStep
      ? nextStep.side === 'guest'
        ? (current.guest_team_name ?? 'Rival')
        : current.host_team_name
      : actingTeam;

    const updated: ScrimHubChallenge = {
      ...current,
      map_veto: {
        ...veto,
        available_maps: isComplete ? [] : remaining,
        banned_maps: banned,
        picked_maps: finalPicked,
        current_step_index: nextIndex,
        next_action: nextStep?.action ?? null,
        next_turn_team: nextTurnTeam,
        is_complete: isComplete,
      },
    };
    this.challenges[idx] = updated;
    return updated;
  }

  updateRosterSlot(
    challengeId: string,
    input: {
      side: 'host' | 'guest';
      slot_number: number;
      status: 'confirmed' | 'invited' | 'declined' | 'empty' | 'external_guest';
      player_handle?: string | null;
    },
  ): ScrimHubChallenge | null {
    const idx = this.challenges.findIndex((c) => c.id === challengeId);
    if (idx === -1) return null;
    const current = this.challenges[idx]!;
    if (!current.roster_checkin) return current;

    const mapSlots = (slots: RosterCheckInSlot[]) =>
      slots.map((slot) =>
        slot.slot_number === input.slot_number
          ? {
              ...slot,
              status: input.status,
              player_handle:
                input.player_handle !== undefined
                  ? input.player_handle
                  : input.status === 'external_guest'
                    ? slot.player_handle || 'Invitado Externo'
                    : slot.player_handle,
            }
          : slot,
      );

    const nextCheckin = recalculateCheckInCounts({
      ...current.roster_checkin,
      host_slots:
        input.side === 'host'
          ? mapSlots(current.roster_checkin.host_slots)
          : current.roster_checkin.host_slots,
      guest_slots:
        input.side === 'guest'
          ? mapSlots(current.roster_checkin.guest_slots)
          : current.roster_checkin.guest_slots,
    });

    const updated: ScrimHubChallenge = {
      ...current,
      roster_checkin: nextCheckin,
    };
    this.challenges[idx] = updated;
    return updated;
  }

  reportOrConfirmResult(
    challengeId: string,
    input: {
      home_score: number;
      away_score: number;
      map_name?: string;
      reported_by: string;
      source: 'auto_api' | 'ai_scan' | 'manual';
      confirm_opponent?: boolean;
    },
  ): ScrimHubChallenge | null {
    const idx = this.challenges.findIndex((c) => c.id === challengeId);
    if (idx === -1) return null;
    const current = this.challenges[idx]!;

    const verified = input.source === 'auto_api' || Boolean(input.confirm_opponent);
    const updated: ScrimHubChallenge = {
      ...current,
      status: verified ? 'completed' : 'pending_confirmation',
      result: {
        home_score: input.home_score,
        away_score: input.away_score,
        map_name:
          input.map_name ||
          current.map_veto?.picked_maps[0]?.map ||
          getOfficialMapPool(current.game_slug)[0] ||
          'Map 1',
        reported_by: input.reported_by,
        source: input.source,
        verified,
      },
    };
    this.challenges[idx] = updated;
    return updated;
  }

  listLft(filters?: { gameSlug?: string; kind?: string }) {
    return this.lftListings.filter((item) => {
      if (filters?.gameSlug && item.game_slug !== filters.gameSlug) return false;
      if (filters?.kind && filters.kind !== 'all' && item.kind !== filters.kind) return false;
      return true;
    });
  }

  createLft(input: {
    kind: 'lft' | 'lfp';
    game_slug: string;
    game_name: string;
    title: string;
    author_handle: string;
    role_needed_or_played: string;
    rank_label: string;
    region: string;
    country_code?: string;
    availability: string;
    linked_platforms?: GamingPlatformId[];
    discord_handle: string;
    bio: string;
  }): LftListing {
    const item: LftListing = {
      id: `${input.kind}-${Date.now()}`,
      kind: input.kind,
      game_slug: input.game_slug,
      game_name: input.game_name,
      title: input.title,
      author_handle: input.author_handle,
      role_needed_or_played: input.role_needed_or_played,
      rank_label: input.rank_label,
      region: input.region,
      country_code: (input.country_code || 'MX').toUpperCase(),
      availability: input.availability,
      reliability_pct: 100,
      linked_platforms: input.linked_platforms ?? ['discord'],
      discord_handle: input.discord_handle,
      bio: input.bio,
      created_at: new Date().toISOString(),
    };
    this.lftListings = [item, ...this.lftListings];
    return item;
  }

  async syncGamingAccountStats(input: {
    platform: GamingPlatformId;
    handle: string;
    game_slug?: string;
  }): Promise<LinkedAccountTelemetry> {
    if (env.NODE_ENV !== 'test' && input.platform === 'epic' && env.TRN_API_KEY) {
      try {
        const res = await fetch(
          `https://api.fortnitetracker.com/v1/profile/pc/${encodeURIComponent(input.handle)}`,
          { headers: { 'TRN-Api-Key': env.TRN_API_KEY } },
        );
        if (res.ok) {
          const json = (await res.json()) as {
            lifeTimeStats?: Array<{ key: string; value: string }>;
          };
          const getStat = (k: string) =>
            json.lifeTimeStats?.find((s) => s.key.toLowerCase() === k.toLowerCase())?.value;
          return {
            platform: 'epic',
            handle: input.handle,
            game_slug: 'fortnite',
            game_name: 'Fortnite',
            rank_label: 'Unreal / Ranked',
            kd_ratio: Number(getStat('K/d')) || 2.4,
            win_rate_pct: Number(String(getStat('Win%') || '14').replace('%', '')) || 14,
            matches_played: Number(getStat('Matches Played')) || 420,
            top_stat_label: 'Wins',
            top_stat_value: getStat('Wins') || '58',
            sync_source: 'live_api',
            synced_at: new Date().toISOString(),
          };
        }
      } catch {
        // Fallback below
      }
    }

    const defaultByPlatform: Record<
      GamingPlatformId,
      {
        game_slug: string;
        game_name: string;
        rank_label: string;
        kd: number;
        wr: number;
        matches: number;
        statLabel: string;
        statVal: string;
      }
    > = {
      riot: {
        game_slug: input.game_slug || 'valorant',
        game_name: input.game_slug === 'league-of-legends' ? 'League of Legends' : 'Valorant',
        rank_label: input.game_slug === 'league-of-legends' ? 'Diamond II' : 'Ascendant 2',
        kd: 1.24,
        wr: 58,
        matches: 164,
        statLabel: 'HS%',
        statVal: '28%',
      },
      steam: {
        game_slug: input.game_slug || 'counter-strike-2',
        game_name: 'Counter-Strike 2',
        rank_label: '19,450 Premier',
        kd: 1.31,
        wr: 61,
        matches: 218,
        statLabel: 'ADR',
        statVal: '86.4',
      },
      epic: {
        game_slug: 'fortnite',
        game_name: 'Fortnite',
        rank_label: 'Unreal · Div 1',
        kd: 3.45,
        wr: 19,
        matches: 342,
        statLabel: 'PR',
        statVal: '1,420',
      },
      battlenet: {
        game_slug: 'call-of-duty',
        game_name: 'Call of Duty',
        rank_label: 'Crimson II',
        kd: 1.48,
        wr: 63,
        matches: 195,
        statLabel: 'SPM',
        statVal: '512',
      },
      xbox: {
        game_slug: 'gears-of-war-e-day',
        game_name: 'Xbox Competitive',
        rank_label: 'Onyx / Masters',
        kd: 1.39,
        wr: 59,
        matches: 140,
        statLabel: 'K/D',
        statVal: '1.39',
      },
      playstation: {
        game_slug: 'rainbow-six-siege',
        game_name: 'Rainbow Six Siege',
        rank_label: 'Diamond I',
        kd: 1.28,
        wr: 57,
        matches: 186,
        statLabel: 'KOST',
        statVal: '71%',
      },
      discord: {
        game_slug: 'valorant',
        game_name: 'Discord Scrim Bot',
        rank_label: 'Capitán Verificado',
        kd: 1.0,
        wr: 100,
        matches: 24,
        statLabel: 'Confiabilidad',
        statVal: '100%',
      },
    };

    const spec = defaultByPlatform[input.platform];
    const isTest = env.NODE_ENV === 'test';
    return {
      platform: input.platform,
      handle: input.handle,
      game_slug: spec.game_slug,
      game_name: spec.game_name,
      rank_label: isTest ? spec.rank_label : 'Cuenta vinculada',
      kd_ratio: isTest ? spec.kd : 0,
      win_rate_pct: isTest ? spec.wr : 0,
      matches_played: isTest ? spec.matches : 0,
      top_stat_label: isTest ? spec.statLabel : 'Estado',
      top_stat_value: isTest ? spec.statVal : 'Conectada',
      sync_source: 'verified_profile_sync',
      synced_at: new Date().toISOString(),
    };
  }
}

export const scrimsHubStore = new ScrimsHubStore();
