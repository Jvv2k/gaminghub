-- Seed the 6 initial competitive games
INSERT INTO public.games (
    slug,
    full_name,
    genre,
    publisher_name,
    supports_crosshair_codes,
    supports_controller_input,
    supports_camera_settings,
    available_roles,
    available_maps
) VALUES
(
    'valorant',
    'Valorant',
    'Tactical First-Person Shooter',
    'Riot Games',
    TRUE,
    FALSE,
    FALSE,
    '["Duelist", "Initiator", "Controller", "Sentinel", "Flex", "In-Game Leader"]'::JSONB,
    '["Ascent", "Bind", "Haven", "Split", "Lotus", "Sunset", "Abyss", "Icebox"]'::JSONB
),
(
    'counter-strike-2',
    'Counter-Strike 2',
    'Tactical First-Person Shooter',
    'Valve',
    TRUE,
    FALSE,
    FALSE,
    '["Entry Fragger", "AWPer", "Rifler", "Lurker", "Support", "In-Game Leader"]'::JSONB,
    '["Mirage", "Inferno", "Ancient", "Anubis", "Nuke", "Dust II", "Vertigo"]'::JSONB
),
(
    'rainbow-six-siege',
    'Rainbow Six Siege',
    'Tactical First-Person Shooter',
    'Ubisoft',
    FALSE,
    TRUE,
    FALSE,
    '["Entry Fragger", "Hard Breacher", "Flex", "Anchor", "Roamer", "In-Game Leader"]'::JSONB,
    '["Clubhouse", "Oregon", "Chalet", "Kafe Dostoyevsky", "Bank", "Border", "Lair"]'::JSONB
),
(
    'fortnite',
    'Fortnite',
    'Competitive Battle Royale',
    'Epic Games',
    FALSE,
    TRUE,
    FALSE,
    '["Fragger", "In-Game Leader", "Support", "Solo"]'::JSONB,
    '["Battle Royale Island", "Reload", "Zone Wars", "Box Fights"]'::JSONB
),
(
    'rocket-league',
    'Rocket League',
    'Vehicular Esports',
    'Psyonix',
    FALSE,
    TRUE,
    TRUE,
    '["Striker", "Midfield Playmaker", "Third Man Anchor", "Flex"]'::JSONB,
    '["DFH Stadium", "Mannfield", "Champions Field", "Utopia Coliseum", "Beckwith Park"]'::JSONB
),
(
    'gears-of-war-e-day',
    'Gears of War: E-Day',
    'Third-Person Tactical Shooter',
    'The Coalition',
    FALSE,
    TRUE,
    FALSE,
    '["Slayer", "Support Lancer", "Objective Anchor", "Flanker", "In-Game Leader"]'::JSONB,
    '["Gridlock", "Canals", "Clocktower", "Fuel Depot", "Mansion", "War Machine"]'::JSONB
)
ON CONFLICT (slug) DO NOTHING;

-- Seed sample esports organizations
INSERT INTO public.esports_organizations (external_provider_reference, full_name, short_tag, region_name, country_code) VALUES
('seed-org-sentinels', 'Sentinels', 'SEN', 'North America', 'US'),
('seed-org-navi', 'Natus Vincere', 'NAVI', 'Europe', 'UA'),
('seed-org-faze', 'FaZe Clan', 'FAZE', 'North America', 'US'),
('seed-org-vitality', 'Team Vitality', 'VIT', 'Europe', 'FR'),
('seed-org-g2', 'G2 Esports', 'G2', 'Europe', 'DE'),
('seed-org-optic', 'OpTic Gaming', 'OPTIC', 'North America', 'US')
ON CONFLICT (external_provider_reference) DO NOTHING;

-- Seed rosters across the 6 games
INSERT INTO public.esports_rosters (organization_id, game_id, roster_name, competitive_tier, world_ranking_position)
SELECT org.id, game.id, org.full_name || ' ' || game.full_name, 'Tier 1', ranking_value
FROM (VALUES
    ('seed-org-sentinels', 'valorant', 2),
    ('seed-org-g2', 'valorant', 4),
    ('seed-org-navi', 'counter-strike-2', 1),
    ('seed-org-vitality', 'counter-strike-2', 2),
    ('seed-org-faze', 'rainbow-six-siege', 1),
    ('seed-org-g2', 'rainbow-six-siege', 3),
    ('seed-org-vitality', 'rocket-league', 1),
    ('seed-org-g2', 'rocket-league', 2),
    ('seed-org-faze', 'fortnite', 3),
    ('seed-org-optic', 'gears-of-war-e-day', 1),
    ('seed-org-faze', 'gears-of-war-e-day', 2)
) AS seed_data(org_ref, game_slug, ranking_value)
JOIN public.esports_organizations org ON org.external_provider_reference = seed_data.org_ref
JOIN public.games game ON game.slug = seed_data.game_slug
ON CONFLICT (organization_id, game_id, roster_name) DO NOTHING;

-- Seed sample pro players
INSERT INTO public.esports_players (external_provider_reference, in_game_handle, full_legal_name, nationality_country_code, primary_role, current_roster_id)
SELECT seed_data.player_ref, seed_data.handle, seed_data.legal_name, seed_data.country_code, seed_data.role_name, roster.id
FROM (VALUES
    ('seed-player-zekken', 'zekken', 'Zachary Patrone', 'US', 'Duelist', 'seed-org-sentinels', 'valorant'),
    ('seed-player-zywoo', 'ZywOo', 'Mathieu Herbaut', 'FR', 'AWPer', 'seed-org-vitality', 'counter-strike-2'),
    ('seed-player-zen', 'zen', 'Alexis Bernier', 'FR', 'Striker', 'seed-org-vitality', 'rocket-league'),
    ('seed-player-cyber', 'Cyber', 'Jaime Ramos', 'BR', 'Entry Fragger', 'seed-org-faze', 'rainbow-six-siege'),
    ('seed-player-peterbot', 'Peterbot', 'Peter Kata', 'US', 'Fragger', 'seed-org-faze', 'fortnite'),
    ('seed-player-mental', 'MentaL', 'Billy Putnam', 'US', 'Slayer', 'seed-org-optic', 'gears-of-war-e-day')
) AS seed_data(player_ref, handle, legal_name, country_code, role_name, org_ref, game_slug)
JOIN public.esports_organizations org ON org.external_provider_reference = seed_data.org_ref
JOIN public.games game ON game.slug = seed_data.game_slug
JOIN public.esports_rosters roster ON roster.organization_id = org.id AND roster.game_id = game.id
ON CONFLICT (external_provider_reference) DO NOTHING;

-- Seed sample tournaments & matches (live + upcoming)
INSERT INTO public.esports_tournaments (external_provider_reference, game_id, tournament_name, tier_level, start_date, end_date, prize_pool_united_states_dollars)
SELECT seed_data.tournament_ref, game.id, seed_data.tournament_name, 'S-Tier', CURRENT_DATE - 2, CURRENT_DATE + 10, seed_data.prize_pool
FROM (VALUES
    ('seed-tourney-vct', 'valorant', 'VCT Americas Kickoff', 250000.00),
    ('seed-tourney-cs2-major', 'counter-strike-2', 'ESL Pro League Season Finals', 850000.00),
    ('seed-tourney-rlcs', 'rocket-league', 'RLCS Major Championship', 350000.00),
    ('seed-tourney-gears-eday', 'gears-of-war-e-day', 'Gears E-Day Launch Invitational', 150000.00)
) AS seed_data(tournament_ref, game_slug, tournament_name, prize_pool)
JOIN public.games game ON game.slug = seed_data.game_slug
ON CONFLICT (external_provider_reference) DO NOTHING;

INSERT INTO public.esports_matches (
    external_provider_reference,
    game_id,
    tournament_id,
    home_roster_id,
    away_roster_id,
    best_of_maps_count,
    match_status,
    home_roster_score,
    away_roster_score,
    scheduled_start_timestamp,
    actual_start_timestamp,
    stream_web_address
)
SELECT
    seed_data.match_ref,
    game.id,
    tourney.id,
    home_roster.id,
    away_roster.id,
    seed_data.best_of,
    seed_data.status_val,
    seed_data.home_score,
    seed_data.away_score,
    NOW() + (seed_data.hours_offset || ' hours')::INTERVAL,
    CASE WHEN seed_data.status_val = 'live' THEN NOW() - INTERVAL '35 minutes' ELSE NULL END,
    seed_data.stream_url
FROM (VALUES
    ('seed-match-val-1', 'valorant', 'seed-tourney-vct', 'seed-org-sentinels', 'seed-org-g2', 3, 'live', 1, 1, 0, 'https://twitch.tv/valorant'),
    ('seed-match-cs2-1', 'counter-strike-2', 'seed-tourney-cs2-major', 'seed-org-navi', 'seed-org-vitality', 3, 'scheduled', 0, 0, 3, 'https://twitch.tv/eslcs'),
    ('seed-match-rl-1', 'rocket-league', 'seed-tourney-rlcs', 'seed-org-vitality', 'seed-org-g2', 5, 'scheduled', 0, 0, 6, 'https://twitch.tv/rocketleague'),
    ('seed-match-gears-1', 'gears-of-war-e-day', 'seed-tourney-gears-eday', 'seed-org-optic', 'seed-org-faze', 3, 'scheduled', 0, 0, 12, 'https://twitch.tv/gearsofwar')
) AS seed_data(match_ref, game_slug, tourney_ref, home_org_ref, away_org_ref, best_of, status_val, home_score, away_score, hours_offset, stream_url)
JOIN public.games game ON game.slug = seed_data.game_slug
JOIN public.esports_tournaments tourney ON tourney.external_provider_reference = seed_data.tourney_ref
JOIN public.esports_organizations home_org ON home_org.external_provider_reference = seed_data.home_org_ref
JOIN public.esports_organizations away_org ON away_org.external_provider_reference = seed_data.away_org_ref
JOIN public.esports_rosters home_roster ON home_roster.organization_id = home_org.id AND home_roster.game_id = game.id
JOIN public.esports_rosters away_roster ON away_roster.organization_id = away_org.id AND away_roster.game_id = game.id
ON CONFLICT (external_provider_reference) DO NOTHING;

-- Seed sample pro competitive setting presets
INSERT INTO public.competitive_setting_presets (
    esports_player_id,
    game_id,
    preset_title,
    preset_description,
    visibility_scope,
    input_device_type,
    mouse_dots_per_inch,
    in_game_sensitivity,
    scoped_sensitivity_multiplier,
    polling_rate_hertz,
    resolution_width_pixels,
    resolution_height_pixels,
    aspect_ratio_label,
    display_refresh_rate_hertz,
    frames_per_second_limit,
    field_of_view_degrees,
    crosshair_share_code,
    controller_settings_configuration,
    camera_and_game_specific_configuration,
    video_settings_configuration,
    peripherals_configuration
)
SELECT
    player.id,
    game.id,
    'Pro Tournament Preset 2026',
    'Configuración competitiva de referencia utilizada en torneos LAN.',
    'public',
    'mouse_and_keyboard',
    1600,
    0.175,
    1.0,
    4000,
    1920,
    1080,
    '16:9',
    360,
    400,
    103.0,
    '0;P;c;5;h;0;f;0;0l;4;0o;2;0a;1;0f;0;1b;0',
    '{}'::JSONB,
    '{"raw_input_buffer": true}'::JSONB,
    '{"material_quality": "low", "texture_quality": "low", "nvidia_reflex": "on_plus_boost"}'::JSONB,
    '{"mouse": "Logitech G Pro X Superlight 2", "mousepad": "Artisan Zero Soft", "keyboard": "Wooting 60HE+", "monitor": "BenQ ZOWIE XL2566K"}'::JSONB
FROM public.esports_players player
JOIN public.games game ON game.slug = 'valorant'
WHERE player.external_provider_reference = 'seed-player-zekken'
  AND NOT EXISTS (SELECT 1 FROM public.competitive_setting_presets p WHERE p.esports_player_id = player.id);

INSERT INTO public.competitive_setting_presets (
    esports_player_id,
    game_id,
    preset_title,
    preset_description,
    visibility_scope,
    input_device_type,
    resolution_width_pixels,
    resolution_height_pixels,
    aspect_ratio_label,
    display_refresh_rate_hertz,
    frames_per_second_limit,
    field_of_view_degrees,
    controller_settings_configuration,
    camera_and_game_specific_configuration,
    video_settings_configuration,
    peripherals_configuration
)
SELECT
    player.id,
    game.id,
    'RLCS Pro Controller & Camera Setup',
    'Cámara competitiva balanceada con sensibilidad aérea responsiva y deadzone baja.',
    'public',
    'controller',
    1920,
    1080,
    '16:9',
    360,
    360,
    110.0,
    '{"steering_sensitivity": 1.4, "aerial_sensitivity": 1.4, "controller_deadzone": 0.05, "dodge_deadzone": 0.70, "directional_air_roll": "L2"}'::JSONB,
    '{"camera_distance": 270, "camera_height": 100, "camera_angle": -4, "camera_stiffness": 0.35, "swivel_speed": 5.0, "transition_speed": 1.2}'::JSONB,
    '{"render_quality": "high_quality", "world_detail": "performance", "weather_effects": false}'::JSONB,
    '{"controller": "Sony DualSense", "monitor": "BenQ ZOWIE XL2566K", "headset": "HyperX Cloud II"}'::JSONB
FROM public.esports_players player
JOIN public.games game ON game.slug = 'rocket-league'
WHERE player.external_provider_reference = 'seed-player-zen'
  AND NOT EXISTS (SELECT 1 FROM public.competitive_setting_presets p WHERE p.esports_player_id = player.id);

INSERT INTO public.competitive_setting_presets (
    esports_player_id,
    game_id,
    preset_title,
    preset_description,
    visibility_scope,
    input_device_type,
    resolution_width_pixels,
    resolution_height_pixels,
    aspect_ratio_label,
    display_refresh_rate_hertz,
    frames_per_second_limit,
    controller_settings_configuration,
    camera_and_game_specific_configuration,
    video_settings_configuration,
    peripherals_configuration
)
SELECT
    player.id,
    game.id,
    'Gears E-Day Tournament Controller Preset',
    'Control competitivo optimizado para wall-bouncing y precisión con Gnasher/Lancer.',
    'public',
    'controller',
    1920,
    1080,
    '16:9',
    240,
    240,
    '{"look_sensitivity": 28, "target_sensitivity": 24, "zoom_sensitivity": 22, "aim_acceleration": 10, "inner_deadzone": 3, "outer_deadzone": 1, "control_scheme": "Tournament"}'::JSONB,
    '{"omnidirectional_roll": false, "single_stick_movement": false}'::JSONB,
    '{"shadows": "low", "motion_blur": false, "field_of_view_mode": "competitive"}'::JSONB,
    '{"controller": "Xbox Elite Series 2", "headset": "Astro A40 TR"}'::JSONB
FROM public.esports_players player
JOIN public.games game ON game.slug = 'gears-of-war-e-day'
WHERE player.external_provider_reference = 'seed-player-mental'
  AND NOT EXISTS (SELECT 1 FROM public.competitive_setting_presets p WHERE p.esports_player_id = player.id);
