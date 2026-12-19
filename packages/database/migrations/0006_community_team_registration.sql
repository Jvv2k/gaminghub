-- Support community-registered esports organizations & teams
ALTER TABLE public.esports_organizations
    ADD COLUMN IF NOT EXISTS verification_status TEXT NOT NULL DEFAULT 'verified'
        CHECK (verification_status IN ('verified', 'community_registered', 'pending_review')),
    ADD COLUMN IF NOT EXISTS submitted_by_user_id UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS official_web_address TEXT;

CREATE INDEX IF NOT EXISTS idx_esports_organizations_submitted_by
    ON public.esports_organizations (submitted_by_user_id);

CREATE POLICY "esports_organizations_insert_community"
    ON public.esports_organizations
    FOR INSERT
    TO authenticated
    WITH CHECK (
        verification_status = 'community_registered'
        AND submitted_by_user_id = (select auth.uid())
    );

CREATE POLICY "esports_rosters_insert_for_community_org"
    ON public.esports_rosters
    FOR INSERT
    TO authenticated
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.esports_organizations org
            WHERE org.id = esports_rosters.organization_id
              AND org.submitted_by_user_id = (select auth.uid())
        )
    );
