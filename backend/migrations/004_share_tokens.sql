-- ============================================================================
-- CREDLINK MIGRATION 004: SHORT-LIVED QR SHARE TOKENS
-- A citizen picks which fields of a credential to show and gets a QR code that
-- is valid for a few minutes and can be scanned ONCE. The QR contains a random
-- secret, never the credential ID, so a photo of an old QR is useless.
-- Only a SHA-256 hash of the secret is stored.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.share_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    token_hash TEXT NOT NULL UNIQUE,
    citizen_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    credential_id UUID NOT NULL REFERENCES public.credentials(id) ON DELETE CASCADE,
    approved_claims TEXT[] NOT NULL DEFAULT '{}',
    purpose TEXT NOT NULL DEFAULT 'In-person verification',
    expires_at TIMESTAMPTZ NOT NULL,
    used_at TIMESTAMPTZ,
    used_by_org_id UUID REFERENCES public.organizations(id) ON DELETE SET NULL,
    consent_id UUID REFERENCES public.consents(id) ON DELETE SET NULL,
    outcome TEXT CHECK (outcome IN ('APPROVED', 'REJECTED')),
    reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_share_tokens_citizen ON public.share_tokens(citizen_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_share_tokens_credential ON public.share_tokens(credential_id);

-- The API uses the service key (bypasses RLS). With RLS on and no policies,
-- nobody can read these rows through the public API.
ALTER TABLE public.share_tokens ENABLE ROW LEVEL SECURITY;
