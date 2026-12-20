-- Migration 0009: Founder Beta Testers Waitlist (Public insert-only + safe aggregate count RPC)

CREATE TABLE IF NOT EXISTS public.beta_testers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email TEXT NOT NULL,
    gamertag TEXT NOT NULL,
    discord_handle TEXT,
    platform TEXT NOT NULL CHECK (platform IN ('android', 'ios', 'both')),
    primary_game TEXT NOT NULL,
    rank_or_team TEXT,
    source_channel TEXT NOT NULL DEFAULT 'landing',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (email)
);

CREATE INDEX IF NOT EXISTS idx_beta_testers_created_at
    ON public.beta_testers(created_at DESC);

ALTER TABLE public.beta_testers ENABLE ROW LEVEL SECURITY;

CREATE POLICY beta_testers_insert_public
    ON public.beta_testers FOR INSERT
    TO anon, authenticated
    WITH CHECK (
        length(trim(email)) > 5
        AND position('@' in email) > 1
        AND length(trim(gamertag)) >= 2
    );

CREATE OR REPLACE FUNCTION public.get_beta_tester_count()
RETURNS INTEGER
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT COUNT(*)::INTEGER FROM public.beta_testers;
$$;

REVOKE ALL ON FUNCTION public.get_beta_tester_count() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_beta_tester_count() TO anon, authenticated;
