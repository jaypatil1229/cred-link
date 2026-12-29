-- Run on a disposable database after migrations 001–004 and the Supabase role setup.
-- Model the default client grants before applying the release migration.
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;
\ir ../migrations/005_enforce_api_security_boundary.sql

BEGIN;
INSERT INTO auth.users(id) VALUES
  ('10000000-0000-4000-8000-000000000001'),
  ('10000000-0000-4000-8000-000000000002'),
  ('10000000-0000-4000-8000-000000000003'),
  ('10000000-0000-4000-8000-000000000004');

INSERT INTO public.profiles(id, full_name, email, role) VALUES
  ('10000000-0000-4000-8000-000000000001', 'Holder', 'holder@example.test', 'CITIZEN'),
  ('10000000-0000-4000-8000-000000000002', 'Requester', 'requester@example.test', 'BANK'),
  ('10000000-0000-4000-8000-000000000003', 'Issuer', 'issuer@example.test', 'COLLEGE'),
  ('10000000-0000-4000-8000-000000000004', 'Unrelated', 'unrelated@example.test', 'CITIZEN');

INSERT INTO public.organizations(id, name, code, domain, did) VALUES
  ('20000000-0000-4000-8000-000000000001', 'Issuer', 'TEST-ISSUER', 'college', 'did:example:issuer'),
  ('20000000-0000-4000-8000-000000000002', 'Requester', 'TEST-REQUESTER', 'bank', 'did:example:requester');

INSERT INTO public.organization_members(organization_id, user_id) VALUES
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000003'),
  ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002');

INSERT INTO public.credentials(id, subject_id, issuer_org_id, domain, credential_type, title, claims, issuer_signature, qr_payload)
VALUES ('30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001',
        '20000000-0000-4000-8000-000000000001', 'education', 'degree', 'Synthetic degree',
        '{"degree":"Example degree","grade":"Example grade"}', 'fixture-signature', 'fixture-qr');

INSERT INTO public.consents(citizen_id, requesting_org_id, credential_id, domain, purpose,
                            requested_claims, approved_claims, status, expires_at)
VALUES ('10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000002',
        '30000000-0000-4000-8000-000000000001', 'education', 'Fixture',
        ARRAY['degree','grade'], ARRAY['degree'], 'APPROVED', now() + interval '1 day');

SET LOCAL ROLE authenticated;
DO $$
BEGIN
  PERFORM set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
  IF (SELECT count(*) FROM public.credentials) <> 1 THEN
    RAISE EXCEPTION 'Holder must see their credential';
  END IF;
  IF has_table_privilege(current_user, 'public.profiles', 'INSERT') OR
     has_table_privilege(current_user, 'public.organizations', 'UPDATE') OR
     has_table_privilege(current_user, 'public.consents', 'UPDATE') THEN
    RAISE EXCEPTION 'Authenticated role retained a privileged direct write';
  END IF;

  PERFORM set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000002', true);
  IF (SELECT count(*) FROM public.consents) <> 1 OR EXISTS (SELECT FROM public.credentials) THEN
    RAISE EXCEPTION 'Requester must see consent but no direct credential row';
  END IF;

  PERFORM set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000003', true);
  IF (SELECT count(*) FROM public.credentials) <> 1 THEN
    RAISE EXCEPTION 'Issuer must see the credential issued by their organization';
  END IF;

  PERFORM set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000004', true);
  IF EXISTS (SELECT FROM public.credentials) OR EXISTS (SELECT FROM public.consents) THEN
    RAISE EXCEPTION 'Unrelated citizen must have no access';
  END IF;
END $$;

SET LOCAL ROLE service_role;
DO $$
BEGIN
  UPDATE public.consents SET status = 'REVOKED' WHERE status = 'APPROVED';
  IF NOT FOUND OR (SELECT count(*) FROM public.credentials) <> 1 THEN
    RAISE EXCEPTION 'Service role must retain write and read access';
  END IF;
END $$;
ROLLBACK;
