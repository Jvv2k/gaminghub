-- ============================================================================
-- 5. PROFILE MEDIA (AVATAR + COVER BANNER) & GAMINGHUB PRO MEMBERSHIP
-- ============================================================================

ALTER TABLE public.user_profiles
    ADD COLUMN IF NOT EXISTS cover_banner_image_address TEXT,
    ADD COLUMN IF NOT EXISTS avatar_media_format TEXT NOT NULL DEFAULT 'static_image'
        CHECK (avatar_media_format IN ('static_image', 'animated_media')),
    ADD COLUMN IF NOT EXISTS cover_banner_media_format TEXT NOT NULL DEFAULT 'static_image'
        CHECK (cover_banner_media_format IN ('static_image', 'animated_media')),
    ADD COLUMN IF NOT EXISTS biography_text TEXT,
    ADD COLUMN IF NOT EXISTS membership_tier TEXT NOT NULL DEFAULT 'free'
        CHECK (membership_tier IN ('free', 'pro')),
    ADD COLUMN IF NOT EXISTS membership_status TEXT NOT NULL DEFAULT 'inactive'
        CHECK (membership_status IN ('inactive', 'active', 'grace_period', 'expired', 'cancelled')),
    ADD COLUMN IF NOT EXISTS membership_billing_provider TEXT
        CHECK (membership_billing_provider IN ('apple_app_store', 'google_play', 'promotional_grant')),
    ADD COLUMN IF NOT EXISTS membership_expires_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS public.membership_entitlement_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.user_profiles(id) ON DELETE CASCADE,
    billing_provider TEXT NOT NULL CHECK (billing_provider IN ('apple_app_store', 'google_play', 'promotional_grant')),
    store_product_identifier TEXT NOT NULL,
    store_transaction_reference TEXT UNIQUE,
    event_type TEXT NOT NULL CHECK (event_type IN ('initial_purchase', 'renewal', 'cancellation', 'expiration', 'billing_issue', 'promotional_activation')),
    granted_until_timestamp TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_membership_events_user_created
    ON public.membership_entitlement_events (user_id, created_at DESC);

ALTER TABLE public.membership_entitlement_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "membership_events_select_own"
    ON public.membership_entitlement_events
    FOR SELECT
    TO authenticated
    USING ((select auth.uid()) = user_id);

CREATE OR REPLACE FUNCTION public.enforce_pro_membership_for_animated_media()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
    has_active_pro_membership BOOLEAN;
BEGIN
    has_active_pro_membership := (
        NEW.membership_tier = 'pro'
        AND NEW.membership_status IN ('active', 'grace_period')
        AND (NEW.membership_expires_at IS NULL OR NEW.membership_expires_at > NOW())
    );

    IF (NEW.avatar_media_format = 'animated_media' OR NEW.cover_banner_media_format = 'animated_media')
       AND NOT has_active_pro_membership THEN
        RAISE EXCEPTION 'Animated profile avatar or cover banner requires an active GamingHub Pro membership.';
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_user_profiles_enforce_animated_media ON public.user_profiles;
CREATE TRIGGER trg_user_profiles_enforce_animated_media
    BEFORE INSERT OR UPDATE ON public.user_profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.enforce_pro_membership_for_animated_media();

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'profile-media',
    'profile-media',
    TRUE,
    10485760,
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO UPDATE SET
    public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

CREATE POLICY "profile_media_public_read"
    ON storage.objects
    FOR SELECT
    TO anon, authenticated
    USING (bucket_id = 'profile-media');

CREATE POLICY "profile_media_authenticated_insert_own"
    ON storage.objects
    FOR INSERT
    TO authenticated
    WITH CHECK (
        bucket_id = 'profile-media'
        AND (storage.foldername(name))[1] = (select auth.uid())::TEXT
    );

CREATE POLICY "profile_media_authenticated_update_own"
    ON storage.objects
    FOR UPDATE
    TO authenticated
    USING (
        bucket_id = 'profile-media'
        AND (storage.foldername(name))[1] = (select auth.uid())::TEXT
    )
    WITH CHECK (
        bucket_id = 'profile-media'
        AND (storage.foldername(name))[1] = (select auth.uid())::TEXT
    );

CREATE POLICY "profile_media_authenticated_delete_own"
    ON storage.objects
    FOR DELETE
    TO authenticated
    USING (
        bucket_id = 'profile-media'
        AND (storage.foldername(name))[1] = (select auth.uid())::TEXT
    );
