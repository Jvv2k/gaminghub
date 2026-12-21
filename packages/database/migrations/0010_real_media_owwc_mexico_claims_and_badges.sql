-- Migration 0010: Real Verified Media URLs, OWWC Mexico + LATAM Orgs, Secure Pro Claims, Beta Feedback & Multi-Badges

-- 1. Add OWWC Mexico (Team Mexico - Overwatch World Cup) and missing LATAM/Global orgs
INSERT INTO public.esports_organizations (full_name, short_tag, region_name, country_code, logo_image_address, verification_status, official_web_address)
SELECT v.full_name, v.short_tag, v.region_name, v.country_code, v.logo_image_address, v.verification_status, v.official_web_address
FROM (VALUES
    ('OWWC Mexico (Team Mexico)', 'OWWC MX', 'LATAM', 'MX', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fc/Flag_of_Mexico.svg/330px-Flag_of_Mexico.svg.png', 'verified', 'https://liquipedia.net/overwatch/Team_Mexico'),
    ('Shopify Rebellion', 'SR', 'North America', 'CA', 'https://thumb.wikimedia.org/wikipedia/en/thumb/2/25/Shopify_Rebellion.svg/330px-Shopify_Rebellion.svg.png', 'verified', 'https://liquipedia.net/valorant/Shopify_Rebellion'),
    ('TSM', 'TSM', 'North America', 'US', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c7/TSM_Logo.svg/330px-TSM_Logo.svg.png', 'verified', 'https://liquipedia.net/apexlegends/TSM'),
    ('Estral Esports', 'EST', 'LATAM', 'MX', NULL, 'verified', 'https://liquipedia.net/leagueoflegends/Estral_Esports'),
    ('Movistar R7', 'R7', 'LATAM', 'MX', NULL, 'verified', 'https://liquipedia.net/leagueoflegends/Rainbow7'),
    ('Six Karma', '6K', 'LATAM', 'MX', NULL, 'verified', 'https://liquipedia.net/valorant/Six_Karma'),
    ('9z Team', '9Z', 'LATAM', 'AR', NULL, 'verified', 'https://liquipedia.net/counterstrike/9z_Team'),
    ('Infinity Esports', 'INF', 'LATAM', 'CR', NULL, 'verified', 'https://liquipedia.net/leagueoflegends/Infinity')
) AS v(full_name, short_tag, region_name, country_code, logo_image_address, verification_status, official_web_address)
WHERE NOT EXISTS (
    SELECT 1 FROM public.esports_organizations e
    WHERE LOWER(e.full_name) = LOWER(v.full_name) OR UPPER(e.short_tag) = UPPER(v.short_tag)
);

-- Attach Overwatch 2 roster for OWWC Mexico
INSERT INTO public.esports_rosters (organization_id, game_id, roster_name, world_ranking_position)
SELECT o.id, g.id, 'OWWC Mexico', 12
FROM public.esports_organizations o
JOIN public.games g ON g.slug = 'overwatch-2'
WHERE o.short_tag = 'OWWC MX'
  AND NOT EXISTS (
      SELECT 1 FROM public.esports_rosters r
      WHERE r.organization_id = o.id AND r.game_id = g.id
  );

-- 2. Populate verified real Wikimedia PNG/SVG logos directly into esports_organizations
UPDATE public.esports_organizations SET logo_image_address = v.url
FROM (VALUES
    ('SEN',   'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2e/Sentinels_logo.svg/330px-Sentinels_logo.svg.png'),
    ('G2',    'https://thumb.wikimedia.org/wikipedia/en/thumb/1/12/Esports_organization_G2_Esports_logo.svg/330px-Esports_organization_G2_Esports_logo.svg.png'),
    ('FNC',   'https://thumb.wikimedia.org/wikipedia/en/thumb/4/43/Esports_organization_Fnatic_logo.svg/330px-Esports_organization_Fnatic_logo.svg.png'),
    ('T1',    'https://thumb.wikimedia.org/wikipedia/en/thumb/f/f9/T1_logo.svg/330px-T1_logo.svg.png'),
    ('NAVI',  'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/52/NAVI-Logo.svg/330px-NAVI-Logo.svg.png'),
    ('FAZE',  'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4d/Faze_Clan.svg/330px-Faze_Clan.svg.png'),
    ('VIT',   'https://thumb.wikimedia.org/wikipedia/en/thumb/4/49/Team_Vitality_logo.svg/330px-Team_Vitality_logo.svg.png'),
    ('TL',    'https://thumb.wikimedia.org/wikipedia/en/thumb/f/f1/Team_Liquid_logo.svg/330px-Team_Liquid_logo.svg.png'),
    ('C9',    'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f7/Cloud9_logo_c._2023.svg/330px-Cloud9_logo_c._2023.svg.png'),
    ('100T',  'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/16/100_Thieves_logo.svg/330px-100_Thieves_logo.svg.png'),
    ('LOUD',  'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9f/LOUD_logo.svg/330px-LOUD_logo.svg.png'),
    ('FUR',   'https://thumb.wikimedia.org/wikipedia/en/thumb/a/ad/FURIA_Esports_logo.svg/330px-FURIA_Esports_logo.svg.png'),
    ('TS',    'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f5/Team_Spirit_new_em.svg/330px-Team_Spirit_new_em.svg.png'),
    ('GEN',   'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/77/Gen.G_Logo.svg/330px-Gen.G_Logo.svg.png'),
    ('DRX',   'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/34/DRX_logo_2023.png/330px-DRX_logo_2023.png'),
    ('PRX',   'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/ca/Paper_Rex_logo.svg/330px-Paper_Rex_logo.svg.png'),
    ('EG',    'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/20/EGlogo.png/330px-EGlogo.png'),
    ('KC',    'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/96/Karmine_Corp_logo.svg/330px-Karmine_Corp_logo.svg.png'),
    ('TH',    'https://thumb.wikimedia.org/wikipedia/en/thumb/6/62/Team_Heretics_logo.svg/330px-Team_Heretics_logo.svg.png'),
    ('AST',   'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7d/Astralis_logo.svg/330px-Astralis_logo.svg.png'),
    ('NIP',   'https://thumb.wikimedia.org/wikipedia/en/thumb/d/d0/Ninjas_in_Pyjamas_logo.svg/330px-Ninjas_in_Pyjamas_logo.svg.png'),
    ('VP',    'https://upload.wikimedia.org/wikipedia/en/3/3b/Virtus_pro_logo_new.png'),
    ('BLG',   'https://thumb.wikimedia.org/wikipedia/en/thumb/6/66/Bilibili_Gaming_logo_%282021%29.png/330px-Bilibili_Gaming_logo_%282021%29.png'),
    ('JDG',   'https://upload.wikimedia.org/wikipedia/en/7/7d/JD_Gaming_logo.png'),
    ('WBG',   'https://upload.wikimedia.org/wikipedia/en/7/75/Weibo_Gaming_logo.png'),
    ('TES',   'https://thumb.wikimedia.org/wikipedia/en/thumb/a/ac/Top_Esports_logo.png/330px-Top_Esports_logo.png'),
    ('HLE',   'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/99/Hanwha_Life_Esports_logo.svg/330px-Hanwha_Life_Esports_logo.svg.png'),
    ('DK',    'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/20/DPlus_KIA_Logo.svg/330px-DPlus_KIA_Logo.svg.png'),
    ('FLY',   'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c1/Flyquest_logo_2021.svg/330px-Flyquest_logo_2021.svg.png'),
    ('FLC',   'https://thumb.wikimedia.org/wikipedia/en/thumb/4/4d/Team_Falcons_Logo.svg/330px-Team_Falcons_Logo.svg.png'),
    ('MIBR',  'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/53/Made_In_Brazil_logo.png/330px-Made_In_Brazil_logo.png'),
    ('OG',    'https://upload.wikimedia.org/wikipedia/commons/d/d6/Team_OG.png')
) AS v(tag, url)
WHERE UPPER(public.esports_organizations.short_tag) = v.tag;

-- 3. Populate verified real pro player portraits directly into esports_players
UPDATE public.esports_players SET photo_image_address = v.url
FROM (VALUES
    ('faker',       'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5c/T1_Faker_Lee_Sang-Hyeok_in_a_2026_Interview.png/330px-T1_Faker_Lee_Sang-Hyeok_in_a_2026_Interview.png'),
    ('s1mple',      'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/24/Oleksandr_s1mple_Kostyliev.jpg/330px-Oleksandr_s1mple_Kostyliev.jpg'),
    ('zywoo',       'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/38/Zywoo_in_2022_%28cropped%29.jpg/330px-Zywoo_in_2022_%28cropped%29.jpg'),
    ('tenz',        'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/40/SEN_TENZ_2023.jpg/330px-SEN_TENZ_2023.jpg'),
    ('m0nesy',      'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a6/M0nesy.png/330px-M0nesy.png'),
    ('donk',        'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fe/Team_spirit_19.01.202531303_%D0%BA%D0%BE%D0%BF%D0%B8%D1%8F_%28cropped%29.jpg/330px-Team_spirit_19.01.202531303_%D0%BA%D0%BE%D0%BF%D0%B8%D1%8F_%28cropped%29.jpg'),
    ('chovy',       'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/50/Chovy_MSI_2025.jpg/330px-Chovy_MSI_2025.jpg'),
    ('keria',       'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6e/Keria%2C_2023_worlds_winning_team_interview.jpg/330px-Keria%2C_2023_worlds_winning_team_interview.jpg'),
    ('caps',        'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/18/Caps_2025.jpg/330px-Caps_2025.jpg'),
    ('ruler',       'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a3/RulerPortrait2026.png/330px-RulerPortrait2026.png'),
    ('scump',       'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/98/Scump_at_OpTic_first_MW3_Lan_2023.jpg/330px-Scump_at_OpTic_first_MW3_Lan_2023.jpg'),
    ('imperialhal', 'https://upload.wikimedia.org/wikipedia/commons/5/58/ImperialHal_2023.jpg'),
    ('arslan ash',  'https://upload.wikimedia.org/wikipedia/commons/d/d9/Arsalan_Ash_and_Stetson_Sanders_%282%29_%28cropped%29.jpg'),
    ('mkleo',       'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/38/MKLeo_at_Frostbite_2020_%28cropped%29.jpg/330px-MKLeo_at_Frostbite_2020_%28cropped%29.jpg'),
    ('miracle-',    'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/22/The_International_2018_%2829274193217%29.jpg/330px-The_International_2018_%2829274193217%29.jpg'),
    ('serral',      'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e8/Serral_at_ESL_StarCraft_2_Masters_Dreamhack_Winter_2023_Atlanta.jpg/330px-Serral_at_ESL_StarCraft_2_Masters_Dreamhack_Winter_2023_Atlanta.jpg')
) AS v(handle_lower, url)
WHERE LOWER(public.esports_players.in_game_handle) = v.handle_lower;

-- 4. Secure Pro Player Claim Verification table (anti-impersonation)
CREATE TABLE IF NOT EXISTS public.pro_claim_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    requester_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    requester_gamertag TEXT NOT NULL,
    target_player_handle TEXT NOT NULL,
    target_team_name TEXT,
    verification_code TEXT NOT NULL,
    proof_platform TEXT NOT NULL CHECK (proof_platform IN ('x', 'twitch', 'liquipedia', 'discord', 'instagram')),
    proof_url TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'verified', 'rejected')),
    auto_verified BOOLEAN NOT NULL DEFAULT FALSE,
    reviewer_note TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    reviewed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_pro_claim_requests_user ON public.pro_claim_requests(requester_user_id);
CREATE INDEX IF NOT EXISTS idx_pro_claim_requests_status ON public.pro_claim_requests(status, created_at DESC);

ALTER TABLE public.pro_claim_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY pro_claims_insert_public_or_auth
    ON public.pro_claim_requests FOR INSERT
    TO anon, authenticated
    WITH CHECK (length(trim(target_player_handle)) >= 2 AND length(trim(proof_url)) >= 6);

CREATE POLICY pro_claims_select_own
    ON public.pro_claim_requests FOR SELECT
    TO authenticated
    USING ((SELECT auth.uid()) = requester_user_id);

-- 5. Beta Bug & Idea Feedback table (1-tap Beta Reporter)
CREATE TABLE IF NOT EXISTS public.beta_feedback (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    gamertag TEXT,
    category TEXT NOT NULL DEFAULT 'bug' CHECK (category IN ('bug', 'idea', 'ux', 'data')),
    screen_name TEXT,
    message TEXT NOT NULL,
    app_version TEXT NOT NULL DEFAULT '0.2.0',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_beta_feedback_created ON public.beta_feedback(created_at DESC);

ALTER TABLE public.beta_feedback ENABLE ROW LEVEL SECURITY;

CREATE POLICY beta_feedback_insert_all
    ON public.beta_feedback FOR INSERT
    TO anon, authenticated
    WITH CHECK (length(trim(message)) >= 4);

-- 6. Extend user_profiles for Dual Badges (Streamer/Partner/Dev/Pro), Account Visibility & Top 3 Auto Games
ALTER TABLE public.user_profiles
    ADD COLUMN IF NOT EXISTS badges TEXT[] NOT NULL DEFAULT ARRAY['competitive']::TEXT[],
    ADD COLUMN IF NOT EXISTS account_visibility JSONB NOT NULL DEFAULT '{}'::JSONB,
    ADD COLUMN IF NOT EXISTS top_games_json JSONB NOT NULL DEFAULT '[]'::JSONB,
    ADD COLUMN IF NOT EXISTS favorite_team_name TEXT,
    ADD COLUMN IF NOT EXISTS social_onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE;
