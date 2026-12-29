-- Route privileged writes and selective credential disclosure through the API.
-- Existing rows and service_role access are preserved.
BEGIN;

DROP POLICY IF EXISTS "Organizations can view credentials with active consent"
    ON public.credentials;

REVOKE INSERT, UPDATE, DELETE ON TABLE
    public.profiles, public.organizations, public.organization_members,
    public.credentials, public.consents, public.trust_registry, public.audit_logs
    FROM PUBLIC, anon, authenticated;

COMMIT;
