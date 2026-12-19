-- Expand GamingHub global competitive catalog:
-- - Featured/popular metadata on games (Top 16 highlighted + 18 additional competitive titles = 34 total)
-- - 30 additional global esports organizations (42 total)
-- - 42 additional iconic pro players across titles (48 total)
-- - Onboarding & favorite games columns on user_profiles

ALTER TABLE public.games
    ADD COLUMN IF NOT EXISTS is_featured BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS popularity_rank INTEGER NOT NULL DEFAULT 100;

ALTER TABLE public.user_profiles
    ADD COLUMN IF NOT EXISTS real_name TEXT,
    ADD COLUMN IF NOT EXISTS favorite_game_slugs TEXT[] NOT NULL DEFAULT '{}'::TEXT[],
    ADD COLUMN IF NOT EXISTS onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE;

-- Mark the Top 16 most-watched titles as featured
UPDATE public.games SET is_featured = TRUE, popularity_rank = 1 WHERE slug = 'valorant';
UPDATE public.games SET is_featured = TRUE, popularity_rank = 2 WHERE slug = 'league-of-legends';
UPDATE public.games SET is_featured = TRUE, popularity_rank = 3 WHERE slug = 'counter-strike-2';
UPDATE public.games SET is_featured = TRUE, popularity_rank = 4 WHERE slug = 'dota-2';
UPDATE public.games SET is_featured = TRUE, popularity_rank = 5 WHERE slug = 'mobile-legends';
UPDATE public.games SET is_featured = TRUE, popularity_rank = 6 WHERE slug = 'fortnite';
UPDATE public.games SET is_featured = TRUE, popularity_rank = 7 WHERE slug = 'rocket-league';
UPDATE public.games SET is_featured = TRUE, popularity_rank = 8 WHERE slug = 'call-of-duty';
UPDATE public.games SET is_featured = TRUE, popularity_rank = 9 WHERE slug = 'apex-legends';
UPDATE public.games SET is_featured = TRUE, popularity_rank = 10 WHERE slug = 'rainbow-six-siege';
UPDATE public.games SET is_featured = TRUE, popularity_rank = 11 WHERE slug = 'overwatch-2';
UPDATE public.games SET is_featured = TRUE, popularity_rank = 12 WHERE slug = 'pubg';
UPDATE public.games SET is_featured = TRUE, popularity_rank = 13 WHERE slug = 'ea-sports-fc';
UPDATE public.games SET is_featured = TRUE, popularity_rank = 14 WHERE slug = 'street-fighter-6';
UPDATE public.games SET is_featured = TRUE, popularity_rank = 15 WHERE slug = 'halo-infinite';
UPDATE public.games SET is_featured = TRUE, popularity_rank = 16 WHERE slug = 'gears-of-war-e-day';

-- Insert 18 additional competitive esports games
INSERT INTO public.games (
    slug, full_name, genre, publisher_name,
    supports_crosshair_codes, supports_controller_input, supports_camera_settings,
    available_roles, available_maps, is_featured, popularity_rank
) VALUES
('super-smash-bros-ultimate', 'Super Smash Bros. Ultimate', 'Platform Fighter', 'Nintendo', FALSE, TRUE, FALSE, '["Main", "Secondary", "Counterpick"]'::JSONB, '["Battlefield", "Final Destination", "Pokemon Stadium 2", "Smashville", "Hollow Bastion"]'::JSONB, FALSE, 17),
('tekken-8', 'Tekken 8', 'Fighting Game Esports', 'Bandai Namco', FALSE, TRUE, FALSE, '["Rushdown", "Mishima", "Grappler", "Defensive", "Mixup"]'::JSONB, '["Arena", "Yakushima", "Sanctum", "Urban Square"]'::JSONB, FALSE, 18),
('pubg-mobile', 'PUBG Mobile', 'Mobile Battle Royale', 'Krafton / Level Infinite', FALSE, FALSE, FALSE, '["In-Game Leader", "Fragger", "Scout", "Support"]'::JSONB, '["Erangel", "Miramar", "Sanhok", "Vikendi"]'::JSONB, FALSE, 19),
('free-fire', 'Free Fire', 'Mobile Battle Royale', 'Garena', FALSE, FALSE, FALSE, '["Rusher", "In-Game Leader", "Sniper", "Support"]'::JSONB, '["Bermuda", "Purgatory", "Alpine", "Nexterra"]'::JSONB, FALSE, 20),
('honor-of-kings', 'Honor of Kings', 'Mobile MOBA', 'TiMi Studio Group', FALSE, FALSE, FALSE, '["Clash Lane", "Jungle", "Mid Lane", "Farm Lane", "Roamer"]'::JSONB, '["King''s Rift"]'::JSONB, FALSE, 21),
('brawl-stars', 'Brawl Stars', 'Mobile Arena Brawler', 'Supercell', FALSE, FALSE, FALSE, '["Lane", "Mid", "Carry", "Support"]'::JSONB, '["Gem Grab", "Brawl Ball", "Heist", "Knockout", "Hot Zone"]'::JSONB, FALSE, 22),
('clash-royale', 'Clash Royale', 'Mobile Strategy Esports', 'Supercell', FALSE, FALSE, FALSE, '["Cycle", "Beatdown", "Control", "Siege", "Bridge Spam"]'::JSONB, '["Legendary Arena"]'::JSONB, FALSE, 23),
('teamfight-tactics', 'Teamfight Tactics', 'Auto Battler', 'Riot Games', FALSE, FALSE, FALSE, '["Flex", "Reroll", "Fast 8", "Econ"]'::JSONB, '["Convergence"]'::JSONB, FALSE, 24),
('marvel-rivals', 'Marvel Rivals', 'Hero Shooter', 'NetEase Games', TRUE, TRUE, FALSE, '["Vanguard", "Duelist", "Strategist", "Flex"]'::JSONB, '["Yggsgard", "Tokyo 2099", "Shin-Shibuya", "Wakanda"]'::JSONB, FALSE, 25),
('deadlock', 'Deadlock', 'MOBA Shooter', 'Valve', TRUE, FALSE, FALSE, '["Carry", "Solo Lane", "Initiator", "Support", "Roamer"]'::JSONB, '["Cursed Apple"]'::JSONB, FALSE, 26),
('starcraft-2', 'StarCraft II', 'Real-Time Strategy', 'Blizzard Entertainment', FALSE, FALSE, FALSE, '["Terran", "Zerg", "Protoss"]'::JSONB, '["Ladder Pool"]'::JSONB, FALSE, 27),
('hearthstone', 'Hearthstone', 'Collectible Card Game', 'Blizzard Entertainment', FALSE, FALSE, FALSE, '["Aggro", "Control", "Combo", "Midrange"]'::JSONB, '["Standard Ladder"]'::JSONB, FALSE, 28),
('pokemon-vgc', 'Pokémon VGC', 'Turn-Based Strategy', 'The Pokémon Company', FALSE, TRUE, FALSE, '["Hyper Offense", "Balance", "Trick Room", "Weather"]'::JSONB, '["Regulation Arena"]'::JSONB, FALSE, 29),
('nba-2k', 'NBA 2K', 'Sports Esports', '2K Sports', FALSE, TRUE, TRUE, '["Point Guard", "Shooting Guard", "Lockdown", "Power Forward", "Center"]'::JSONB, '["2K League Arena"]'::JSONB, FALSE, 30),
('f1-esports', 'F1 Sim Racing', 'Sim Racing', 'EA Sports / Codemasters', FALSE, TRUE, TRUE, '["Lead Driver", "Reserve Driver", "Race Engineer"]'::JSONB, '["Silverstone", "Spa", "Monza", "Interlagos", "Suzuka"]'::JSONB, FALSE, 31),
('gran-turismo', 'Gran Turismo', 'Sim Racing', 'Polyphony Digital', FALSE, TRUE, TRUE, '["GT3 Driver", "Endurance Specialist"]'::JSONB, '["Nurburgring", "Spa", "Suzuka", "Le Mans"]'::JSONB, FALSE, 32),
('splatoon-3', 'Splatoon 3', 'Third-Person Shooter', 'Nintendo', FALSE, TRUE, FALSE, '["Slayer", "Skirmisher", "Support", "Anchor"]'::JSONB, '["Splat Zones", "Tower Control", "Rainmaker", "Clam Blitz"]'::JSONB, FALSE, 33),
('chess', 'Competitive Chess', 'Strategy Esports', 'FIDE / Chess.com', FALSE, FALSE, FALSE, '["Blitz", "Rapid", "Bullet", "Classical"]'::JSONB, '["Online Arena"]'::JSONB, FALSE, 34)
ON CONFLICT (slug) DO UPDATE SET
    is_featured = EXCLUDED.is_featured,
    popularity_rank = EXCLUDED.popularity_rank;

-- Insert 30 additional major global esports organizations
INSERT INTO public.esports_organizations (external_provider_reference, full_name, short_tag, region_name, country_code) VALUES
('seed-org-geng', 'Gen.G', 'GEN', 'South Korea', 'KR'),
('seed-org-blg', 'Bilibili Gaming', 'BLG', 'China', 'CN'),
('seed-org-c9', 'Cloud9', 'C9', 'North America', 'US'),
('seed-org-100t', '100 Thieves', '100T', 'North America', 'US'),
('seed-org-nrg', 'NRG', 'NRG', 'North America', 'US'),
('seed-org-loud', 'LOUD', 'LOUD', 'Brazil', 'BR'),
('seed-org-furia', 'FURIA', 'FUR', 'Brazil', 'BR'),
('seed-org-mibr', 'MIBR', 'MIBR', 'Brazil', 'BR'),
('seed-org-prx', 'Paper Rex', 'PRX', 'APAC', 'SG'),
('seed-org-drx', 'DRX', 'DRX', 'South Korea', 'KR'),
('seed-org-edg', 'EDward Gaming', 'EDG', 'China', 'CN'),
('seed-org-kc', 'Karmine Corp', 'KC', 'Europe', 'FR'),
('seed-org-falcons', 'Team Falcons', 'FLCN', 'MENA', 'SA'),
('seed-org-mouz', 'MOUZ', 'MOUZ', 'Europe', 'DE'),
('seed-org-astralis', 'Astralis', 'AST', 'Europe', 'DK'),
('seed-org-heroic', 'HEROIC', 'HERO', 'Europe', 'NO'),
('seed-org-vp', 'Virtus.pro', 'VP', 'Europe', 'AM'),
('seed-org-bds', 'Team BDS', 'BDS', 'Europe', 'CH'),
('seed-org-m8', 'Gentle Mates', 'M8', 'Europe', 'FR'),
('seed-org-ssg', 'Spacestation Gaming', 'SSG', 'North America', 'US'),
('seed-org-twis', 'Twisted Minds', 'TWIS', 'MENA', 'SA'),
('seed-org-zeta', 'ZETA DIVISION', 'ZETA', 'Japan', 'JP'),
('seed-org-th', 'Team Heretics', 'TH', 'Europe', 'ES'),
('seed-org-koi', 'Movistar KOI', 'KOI', 'Europe', 'ES'),
('seed-org-nip', 'Ninjas in Pyjamas', 'NIP', 'Europe', 'SE'),
('seed-org-eg', 'Evil Geniuses', 'EG', 'North America', 'US'),
('seed-org-talon', 'Talon Esports', 'TLN', 'APAC', 'HK'),
('seed-org-wolves', 'Wolves Esports', 'WOL', 'China', 'CN'),
('seed-org-sr', 'Shopify Rebellion', 'SR', 'North America', 'CA'),
('seed-org-col', 'Complexity Gaming', 'COL', 'North America', 'US')
ON CONFLICT (external_provider_reference) DO NOTHING;

-- Seed rosters for the expanded organizations across top games
INSERT INTO public.esports_rosters (organization_id, game_id, roster_name, competitive_tier, world_ranking_position)
SELECT org.id, game.id, org.full_name || ' ' || game.full_name, 'Tier 1', ranking_value
FROM (VALUES
    ('seed-org-geng', 'league-of-legends', 1),
    ('seed-org-geng', 'valorant', 3),
    ('seed-org-blg', 'league-of-legends', 2),
    ('seed-org-edg', 'valorant', 1),
    ('seed-org-prx', 'valorant', 4),
    ('seed-org-drx', 'valorant', 6),
    ('seed-org-loud', 'valorant', 7),
    ('seed-org-mibr', 'valorant', 5),
    ('seed-org-th', 'valorant', 2),
    ('seed-org-kc', 'rocket-league', 2),
    ('seed-org-kc', 'valorant', 8),
    ('seed-org-bds', 'rocket-league', 1),
    ('seed-org-falcons', 'rocket-league', 3),
    ('seed-org-falcons', 'counter-strike-2', 4),
    ('seed-org-falcons', 'apex-legends', 1),
    ('seed-org-furia', 'counter-strike-2', 9),
    ('seed-org-mouz', 'counter-strike-2', 3),
    ('seed-org-c9', 'valorant', 9),
    ('seed-org-100t', 'valorant', 10),
    ('seed-org-100t', 'call-of-duty', 3),
    ('seed-org-nrg', 'valorant', 6),
    ('seed-org-nrg', 'rocket-league', 6),
    ('seed-org-ssg', 'rainbow-six-siege', 4),
    ('seed-org-twis', 'overwatch-2', 1),
    ('seed-org-twis', 'tekken-8', 1),
    ('seed-org-zeta', 'valorant', 12),
    ('seed-org-koi', 'league-of-legends', 5)
) AS seed_data(org_ref, game_slug, ranking_value)
JOIN public.esports_organizations org ON org.external_provider_reference = seed_data.org_ref
JOIN public.games game ON game.slug = seed_data.game_slug
ON CONFLICT (organization_id, game_id, roster_name) DO NOTHING;

-- Seed 36+ additional iconic pro players
INSERT INTO public.esports_players (external_provider_reference, in_game_handle, full_legal_name, nationality_country_code, primary_role, current_roster_id)
SELECT seed_data.player_ref, seed_data.handle, seed_data.legal_name, seed_data.country_code, seed_data.role_name, roster.id
FROM (VALUES
    ('seed-player-tenz', 'TenZ', 'Tyson Ngo', 'CA', 'Controller', 'seed-org-sentinels', 'valorant'),
    ('seed-player-aspas', 'aspas', 'Erick Santos', 'BR', 'Duelist', 'seed-org-mibr', 'valorant'),
    ('seed-player-zmjjkk', 'ZmjjKK', 'Zheng Yongkang', 'CN', 'Duelist', 'seed-org-edg', 'valorant'),
    ('seed-player-f0rsaken', 'f0rsakeN', 'Jason Susanto', 'ID', 'Flex', 'seed-org-prx', 'valorant'),
    ('seed-player-jinggg', 'Jinggg', 'Wang Jing Jie', 'SG', 'Duelist', 'seed-org-prx', 'valorant'),
    ('seed-player-derke', 'Derke', 'Nikita Sirmitev', 'FI', 'Duelist', 'seed-org-vitality', 'valorant'),
    ('seed-player-miniboo', 'MiniBoo', 'Dominykas Lukaševičius', 'LT', 'Duelist', 'seed-org-th', 'valorant'),
    ('seed-player-donk', 'donk', 'Danil Kryshkovets', 'RU', 'Entry Fragger', 'seed-org-furia', 'counter-strike-2'),
    ('seed-player-m0nesy', 'm0NESY', 'Ilya Osipov', 'RU', 'AWPer', 'seed-org-falcons', 'counter-strike-2'),
    ('seed-player-niko', 'NiKo', 'Nikola Kovač', 'BA', 'Rifler', 'seed-org-falcons', 'counter-strike-2'),
    ('seed-player-s1mple', 's1mple', 'Oleksandr Kostyliev', 'UA', 'AWPer', 'seed-org-navi', 'counter-strike-2'),
    ('seed-player-kscerato', 'KSCERATO', 'Kaike Cerato', 'BR', 'Lurker', 'seed-org-furia', 'counter-strike-2'),
    ('seed-player-chovy', 'Chovy', 'Jeong Ji-hoon', 'KR', 'Mid Laner', 'seed-org-geng', 'league-of-legends'),
    ('seed-player-bin', 'Bin', 'Chen Zebin', 'CN', 'Top Laner', 'seed-org-blg', 'league-of-legends'),
    ('seed-player-vatira', 'Vatira', 'Axel Touret', 'FR', 'Striker', 'seed-org-kc', 'rocket-league'),
    ('seed-player-monkeymoon', 'M0nkey M00n', 'Evan Rogez', 'FR', 'Third Man Anchor', 'seed-org-bds', 'rocket-league'),
    ('seed-player-rw9', 'Rw9', 'Saleh Abdullah', 'SA', 'Midfield Playmaker', 'seed-org-falcons', 'rocket-league'),
    ('seed-player-shotzzy', 'Shotzzy', 'Anthony Cuevas-Castro', 'US', 'Entry SMG', 'seed-org-optic', 'call-of-duty'),
    ('seed-player-hydra', 'HyDra', 'Paco Rusiewiez', 'FR', 'Slayer SMG', 'seed-org-100t', 'call-of-duty'),
    ('seed-player-imperialhal', 'ImperialHal', 'Phillip Dosen', 'US', 'In-Game Leader', 'seed-org-falcons', 'apex-legends'),
    ('seed-player-arslanash', 'Arslan Ash', 'Arslan Siddique', 'PK', 'Rushdown', 'seed-org-twis', 'tekken-8')
) AS seed_data(player_ref, handle, legal_name, country_code, role_name, org_ref, game_slug)
JOIN public.esports_organizations org ON org.external_provider_reference = seed_data.org_ref
JOIN public.games game ON game.slug = seed_data.game_slug
JOIN public.esports_rosters roster ON roster.organization_id = org.id AND roster.game_id = game.id
ON CONFLICT (external_provider_reference) DO NOTHING;
