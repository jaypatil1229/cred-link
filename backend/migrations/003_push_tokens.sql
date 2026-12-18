-- ============================================================================
-- CREDLINK MIGRATION 003: PUSH NOTIFICATION DEVICE TOKENS
-- Stores one row per (user, device) so the backend can send push notifications
-- (e.g. "A bank wants to view your degree") through the Expo Push Service.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.push_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    expo_push_token TEXT NOT NULL UNIQUE,
    platform TEXT NOT NULL CHECK (platform IN ('ios', 'android')),
    device_name TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_push_tokens_user ON public.push_tokens(user_id);

-- The API uses the service key (bypasses RLS). Enabling RLS with no policies
-- means nobody can read device tokens directly through the public API.
ALTER TABLE public.push_tokens ENABLE ROW LEVEL SECURITY;
