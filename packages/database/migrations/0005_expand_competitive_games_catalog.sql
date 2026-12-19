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
    'league-of-legends',
    'League of Legends',
    'Multiplayer Online Battle Arena',
    'Riot Games',
    FALSE,
    FALSE,
    FALSE,
    '["Top Laner", "Jungler", "Mid Laner", "Bot Laner", "Support", "In-Game Leader"]'::JSONB,
    '["Summoner''s Rift"]'::JSONB
),
(
    'dota-2',
    'Dota 2',
    'Multiplayer Online Battle Arena',
    'Valve',
    FALSE,
    FALSE,
    FALSE,
    '["Carry (Pos 1)", "Mid Laner (Pos 2)", "Offlaner (Pos 3)", "Soft Support (Pos 4)", "Hard Support (Pos 5)"]'::JSONB,
    '["Dota 2 Map"]'::JSONB
),
(
    'overwatch-2',
    'Overwatch 2',
    'Hero First-Person Shooter',
    'Blizzard Entertainment',
    FALSE,
    TRUE,
    FALSE,
    '["Tank", "Hitscan DPS", "Flex DPS", "Main Support", "Flex Support"]'::JSONB,
    '["King''s Row", "Lijiang Tower", "Ilios", "Circuit Royal", "Esperança", "Shambali Monastery"]'::JSONB
),
(
    'call-of-duty',
    'Call of Duty',
    'Arena First-Person Shooter',
    'Activision',
    FALSE,
    TRUE,
    FALSE,
    '["Main AR", "Flex", "Entry SMG", "Slayer SMG", "In-Game Leader"]'::JSONB,
    '["Hardpoint", "Search and Destroy", "Control"]'::JSONB
),
(
    'apex-legends',
    'Apex Legends',
    'Competitive Battle Royale',
    'Electronic Arts',
    FALSE,
    TRUE,
    FALSE,
    '["In-Game Leader", "Fragger", "Anchor", "Support"]'::JSONB,
    '["World''s Edge", "Storm Point", "E-District", "Broken Moon"]'::JSONB
),
(
    'ea-sports-fc',
    'EA Sports FC',
    'Sports Esports',
    'Electronic Arts',
    FALSE,
    TRUE,
    TRUE,
    '["Solo Competitor", "Co-Op Striker", "Co-Op Playmaker"]'::JSONB,
    '["Competitive Stadium"]'::JSONB
),
(
    'halo-infinite',
    'Halo Infinite',
    'Arena First-Person Shooter',
    'Halo Studios',
    FALSE,
    TRUE,
    FALSE,
    '["Slayer", "Objective", "Support", "In-Game Leader"]'::JSONB,
    '["Live Fire", "Recharge", "Streets", "Aquarius", "Solitude"]'::JSONB
),
(
    'street-fighter-6',
    'Street Fighter 6',
    'Fighting Game Esports',
    'Capcom',
    FALSE,
    TRUE,
    FALSE,
    '["Rushdown", "Zoner", "Grappler", "Shoto", "Mixup"]'::JSONB,
    '["Training Room", "Tournament Stage"]'::JSONB
),
(
    'mobile-legends',
    'Mobile Legends: Bang Bang',
    'Mobile MOBA',
    'Moonton',
    FALSE,
    FALSE,
    FALSE,
    '["EXP Laner", "Jungler", "Mid Laner", "Gold Laner", "Roamer"]'::JSONB,
    '["Land of Dawn"]'::JSONB
),
(
    'pubg',
    'PUBG: Battlegrounds',
    'Competitive Battle Royale',
    'Krafton',
    FALSE,
    TRUE,
    FALSE,
    '["In-Game Leader", "Fragger", "Scout", "Support"]'::JSONB,
    '["Erangel", "Miramar", "Taego", "Rondo"]'::JSONB
)
ON CONFLICT (slug) DO NOTHING;
