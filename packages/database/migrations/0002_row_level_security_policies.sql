-- Enable Row-Level Security on all public tables
ALTER TABLE public.games ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.esports_organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.esports_rosters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.esports_players ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.esports_tournaments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.esports_matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_follows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_alert_deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.competitive_setting_presets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_saved_presets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.competitive_teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.competitive_team_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scrimmage_matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scrimmage_player_performances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.training_routine_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.training_routine_exercises ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_execution_logs ENABLE ROW LEVEL SECURITY;

-- Public read-only catalogs (writes restricted to backend service role)
CREATE POLICY "games_public_read" ON public.games FOR SELECT TO anon, authenticated USING (is_active = TRUE);
CREATE POLICY "esports_organizations_public_read" ON public.esports_organizations FOR SELECT TO anon, authenticated USING (TRUE);
CREATE POLICY "esports_rosters_public_read" ON public.esports_rosters FOR SELECT TO anon, authenticated USING (TRUE);
CREATE POLICY "esports_players_public_read" ON public.esports_players FOR SELECT TO anon, authenticated USING (TRUE);
CREATE POLICY "esports_tournaments_public_read" ON public.esports_tournaments FOR SELECT TO anon, authenticated USING (TRUE);
CREATE POLICY "esports_matches_public_read" ON public.esports_matches FOR SELECT TO anon, authenticated USING (TRUE);

-- user_profiles
CREATE POLICY "user_profiles_select_own" ON public.user_profiles FOR SELECT TO authenticated USING ((select auth.uid()) = id);
CREATE POLICY "user_profiles_insert_own" ON public.user_profiles FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = id);
CREATE POLICY "user_profiles_update_own" ON public.user_profiles FOR UPDATE TO authenticated USING ((select auth.uid()) = id) WITH CHECK ((select auth.uid()) = id);

-- user_follows
CREATE POLICY "user_follows_select_own" ON public.user_follows FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "user_follows_insert_own" ON public.user_follows FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "user_follows_update_own" ON public.user_follows FOR UPDATE TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "user_follows_delete_own" ON public.user_follows FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

-- match_alert_deliveries
CREATE POLICY "match_alert_deliveries_select_own" ON public.match_alert_deliveries FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);

-- competitive_setting_presets
CREATE POLICY "presets_select_public_or_pro" ON public.competitive_setting_presets FOR SELECT TO anon, authenticated USING (visibility_scope = 'public' OR esports_player_id IS NOT NULL);
CREATE POLICY "presets_select_own" ON public.competitive_setting_presets FOR SELECT TO authenticated USING ((select auth.uid()) = owner_user_id);
CREATE POLICY "presets_insert_own" ON public.competitive_setting_presets FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = owner_user_id AND esports_player_id IS NULL);
CREATE POLICY "presets_update_own" ON public.competitive_setting_presets FOR UPDATE TO authenticated USING ((select auth.uid()) = owner_user_id) WITH CHECK ((select auth.uid()) = owner_user_id AND esports_player_id IS NULL);
CREATE POLICY "presets_delete_own" ON public.competitive_setting_presets FOR DELETE TO authenticated USING ((select auth.uid()) = owner_user_id);

-- user_saved_presets
CREATE POLICY "user_saved_presets_select_own" ON public.user_saved_presets FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "user_saved_presets_insert_own" ON public.user_saved_presets FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "user_saved_presets_delete_own" ON public.user_saved_presets FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

-- competitive_teams & members
CREATE POLICY "competitive_teams_select_member_or_captain" ON public.competitive_teams FOR SELECT TO authenticated
USING (
    (select auth.uid()) = captain_user_id
    OR EXISTS (
        SELECT 1 FROM public.competitive_team_members member_row
        WHERE member_row.team_id = competitive_teams.id
          AND member_row.user_id = (select auth.uid())
    )
);
CREATE POLICY "competitive_teams_insert_captain" ON public.competitive_teams FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = captain_user_id);
CREATE POLICY "competitive_teams_update_captain" ON public.competitive_teams FOR UPDATE TO authenticated USING ((select auth.uid()) = captain_user_id) WITH CHECK ((select auth.uid()) = captain_user_id);
CREATE POLICY "competitive_teams_delete_captain" ON public.competitive_teams FOR DELETE TO authenticated USING ((select auth.uid()) = captain_user_id);

CREATE POLICY "team_members_select_own_or_captain" ON public.competitive_team_members FOR SELECT TO authenticated
USING (
    (select auth.uid()) = user_id
    OR EXISTS (
        SELECT 1 FROM public.competitive_teams team_row
        WHERE team_row.id = competitive_team_members.team_id
          AND team_row.captain_user_id = (select auth.uid())
    )
);
CREATE POLICY "team_members_insert_self_or_captain" ON public.competitive_team_members FOR INSERT TO authenticated
WITH CHECK (
    (select auth.uid()) = user_id
    OR EXISTS (
        SELECT 1 FROM public.competitive_teams team_row
        WHERE team_row.id = competitive_team_members.team_id
          AND team_row.captain_user_id = (select auth.uid())
    )
);
CREATE POLICY "team_members_delete_self_or_captain" ON public.competitive_team_members FOR DELETE TO authenticated
USING (
    (select auth.uid()) = user_id
    OR EXISTS (
        SELECT 1 FROM public.competitive_teams team_row
        WHERE team_row.id = competitive_team_members.team_id
          AND team_row.captain_user_id = (select auth.uid())
    )
);

-- scrimmage_matches & player performances
CREATE POLICY "scrimmage_matches_select_recorder_or_team" ON public.scrimmage_matches FOR SELECT TO authenticated
USING (
    (select auth.uid()) = recorded_by_user_id
    OR (
        team_id IS NOT NULL
        AND EXISTS (
            SELECT 1 FROM public.competitive_team_members member_row
            WHERE member_row.team_id = scrimmage_matches.team_id
              AND member_row.user_id = (select auth.uid())
        )
    )
);
CREATE POLICY "scrimmage_matches_insert_own" ON public.scrimmage_matches FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = recorded_by_user_id);
CREATE POLICY "scrimmage_matches_update_own" ON public.scrimmage_matches FOR UPDATE TO authenticated USING ((select auth.uid()) = recorded_by_user_id) WITH CHECK ((select auth.uid()) = recorded_by_user_id);
CREATE POLICY "scrimmage_matches_delete_own" ON public.scrimmage_matches FOR DELETE TO authenticated USING ((select auth.uid()) = recorded_by_user_id);

CREATE POLICY "scrimmage_performances_select_accessible" ON public.scrimmage_player_performances FOR SELECT TO authenticated
USING (
    (select auth.uid()) = user_id
    OR EXISTS (
        SELECT 1 FROM public.scrimmage_matches match_row
        WHERE match_row.id = scrimmage_player_performances.scrimmage_match_id
          AND (
              match_row.recorded_by_user_id = (select auth.uid())
              OR (
                  match_row.team_id IS NOT NULL
                  AND EXISTS (
                      SELECT 1 FROM public.competitive_team_members member_row
                      WHERE member_row.team_id = match_row.team_id
                        AND member_row.user_id = (select auth.uid())
                  )
              )
          )
    )
);
CREATE POLICY "scrimmage_performances_insert_recorder" ON public.scrimmage_player_performances FOR INSERT TO authenticated
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.scrimmage_matches match_row
        WHERE match_row.id = scrimmage_player_performances.scrimmage_match_id
          AND match_row.recorded_by_user_id = (select auth.uid())
    )
);
CREATE POLICY "scrimmage_performances_update_recorder" ON public.scrimmage_player_performances FOR UPDATE TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.scrimmage_matches match_row
        WHERE match_row.id = scrimmage_player_performances.scrimmage_match_id
          AND match_row.recorded_by_user_id = (select auth.uid())
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.scrimmage_matches match_row
        WHERE match_row.id = scrimmage_player_performances.scrimmage_match_id
          AND match_row.recorded_by_user_id = (select auth.uid())
    )
);
CREATE POLICY "scrimmage_performances_delete_recorder" ON public.scrimmage_player_performances FOR DELETE TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.scrimmage_matches match_row
        WHERE match_row.id = scrimmage_player_performances.scrimmage_match_id
          AND match_row.recorded_by_user_id = (select auth.uid())
    )
);

-- training_routine_plans, exercises & agent_execution_logs
CREATE POLICY "training_plans_select_own" ON public.training_routine_plans FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "training_plans_insert_own" ON public.training_routine_plans FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "training_plans_update_own" ON public.training_routine_plans FOR UPDATE TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "training_plans_delete_own" ON public.training_routine_plans FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

CREATE POLICY "training_exercises_select_own" ON public.training_routine_exercises FOR SELECT TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.training_routine_plans plan_row
        WHERE plan_row.id = training_routine_exercises.routine_plan_id
          AND plan_row.user_id = (select auth.uid())
    )
);
CREATE POLICY "training_exercises_insert_own" ON public.training_routine_exercises FOR INSERT TO authenticated
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.training_routine_plans plan_row
        WHERE plan_row.id = training_routine_exercises.routine_plan_id
          AND plan_row.user_id = (select auth.uid())
    )
);
CREATE POLICY "training_exercises_update_own" ON public.training_routine_exercises FOR UPDATE TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.training_routine_plans plan_row
        WHERE plan_row.id = training_routine_exercises.routine_plan_id
          AND plan_row.user_id = (select auth.uid())
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.training_routine_plans plan_row
        WHERE plan_row.id = training_routine_exercises.routine_plan_id
          AND plan_row.user_id = (select auth.uid())
    )
);

CREATE POLICY "agent_logs_select_own" ON public.agent_execution_logs FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "agent_logs_insert_own" ON public.agent_execution_logs FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
