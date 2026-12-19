-- UGC Content Reports table required by Apple Guideline 1.2 & Google Play UGC Policy
CREATE TABLE IF NOT EXISTS public.content_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reporter_user_id UUID NOT NULL REFERENCES public.user_profiles(id) ON DELETE CASCADE,
    reported_entity_type TEXT NOT NULL CHECK (reported_entity_type IN ('setting_preset', 'user_profile')),
    reported_entity_id UUID NOT NULL,
    reason_category TEXT NOT NULL CHECK (reason_category IN ('inappropriate_media', 'spam', 'harassment', 'misleading_content', 'other')),
    additional_details_text TEXT,
    review_status TEXT NOT NULL DEFAULT 'pending' CHECK (review_status IN ('pending', 'reviewed', 'action_taken', 'dismissed')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_content_reports_reporter
    ON public.content_reports (reporter_user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_content_reports_entity
    ON public.content_reports (reported_entity_type, reported_entity_id);

ALTER TABLE public.content_reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "content_reports_insert_own"
    ON public.content_reports
    FOR INSERT
    TO authenticated
    WITH CHECK ((select auth.uid()) = reporter_user_id);

CREATE POLICY "content_reports_select_own"
    ON public.content_reports
    FOR SELECT
    TO authenticated
    USING ((select auth.uid()) = reporter_user_id);

-- Allow authenticated users to delete their own profile (Apple 5.1.1(v) & Google Play Data Deletion)
CREATE POLICY "user_profiles_delete_own"
    ON public.user_profiles
    FOR DELETE
    TO authenticated
    USING ((select auth.uid()) = id);
