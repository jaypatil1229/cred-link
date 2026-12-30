import { selectApprovedClaims } from './claim-disclosure.js';
import { supabaseAdmin } from '../config/supabase.js';
import {
  RequestConsentInput,
  BatchRequestConsentInput,
  GrantConsentInput,
  RespondConsentInput,
  GetConsentsQuery,
  ShareCredentialInput,
} from '../validators/consent.validator.js';
import { AppError } from '../types/index.js';
import { pushService } from './push.service.js';
import { AuthUser } from '../middleware/authMiddleware.js';

export class ConsentService {
  /**
   * Helper to format consent DB records.
   */
  private formatConsent(consent: any, ownerClaims?: Record<string, unknown>) {
    const citizenObj = Array.isArray(consent.citizen) ? consent.citizen[0] : consent.citizen;
    const credObj = Array.isArray(consent.credential) ? consent.credential[0] : consent.credential;
    const reqOrg = Array.isArray(consent.requesting_org) ? consent.requesting_org[0] : consent.requesting_org;

    return {
      id: consent.id,
      citizenId: consent.citizen_id,
      citizenName: citizenObj?.full_name || null,
      citizenEmail: citizenObj?.email || null,
      requestingOrgId: consent.requesting_org_id,
      requestingOrg: reqOrg
        ? { id: reqOrg.id, name: reqOrg.name, code: reqOrg.code }
        : null,
      credentialId: consent.credential_id || null,
      // Only an owner-authorized detail read supplies claim values.
      credential: credObj
        ? {
            id: credObj.id,
            title: credObj.title,
            credentialType: credObj.credential_type,
            status: credObj.status,
            domain: credObj.domain,
            issuanceDate: credObj.issuance_date,
            ...(ownerClaims === undefined ? {} : { claims: ownerClaims }),
          }
        : null,
      domain: consent.domain,
      purpose: consent.purpose,
      requestedClaims: consent.requested_claims || [],
      approvedClaims: consent.approved_claims || [],
      status: consent.status,
      grantedAt: consent.granted_at || null,
      expiresAt: consent.expires_at || null,
      createdAt: consent.created_at,
      updatedAt: consent.updated_at,
    };
  }

  /**
   * Gmail-style multi-citizen batch request:
   * Dispatches individualized consent requests to each citizen email.
   */
  async batchRequestConsent(actor: AuthUser, input: BatchRequestConsentInput) {
    const { citizenEmails, documentTypes, requestedClaims, purpose, domain, expiresAt } = input;
    const requestingOrgId = await this.resolveRequestingOrganization(actor, input.requestingOrgId);
    const { data: org } = await supabaseAdmin
      .from('organizations')
      .select('id, name, code')
      .eq('id', requestingOrgId)
      .single();

    if (!org) throw new AppError('Requesting organization not found', 404);

    const combinedClaims = Array.from(new Set([...(requestedClaims || []), ...(documentTypes || [])]));
    const results = [];

    for (const email of citizenEmails) {
      const cleanEmail = email.trim().toLowerCase();
      // Look up citizen profile
      const { data: profile } = await supabaseAdmin
        .from('profiles')
        .select('id, email, full_name')
        .eq('email', cleanEmail)
        .eq('role', 'CITIZEN')
        .eq('account_status', 'ACTIVE')
        .maybeSingle();

      if (!profile) {
        results.push({
          email: cleanEmail,
          status: 'NOT_FOUND',
          message: `Citizen profile for ${cleanEmail} not registered on CredLink network.`
        });
        continue;
      }

      // Check for existing pending request to avoid duplicates
      const { data: existing } = await supabaseAdmin
        .from('consents')
        .select('id, status')
        .eq('citizen_id', profile.id)
        .eq('requesting_org_id', requestingOrgId)
        .eq('status', 'PENDING')
        .maybeSingle();

      if (existing) {
        results.push({
          email: cleanEmail,
          citizenId: profile.id,
          citizenName: profile.full_name,
          consentId: existing.id,
          status: 'ALREADY_PENDING',
          message: 'An active pending request already exists for this citizen.'
        });
        continue;
      }

      // Create consent request
      const { data: newConsent, error: insertError } = await supabaseAdmin
        .from('consents')
        .insert({
          citizen_id: profile.id,
          requesting_org_id: requestingOrgId,
          domain: domain || 'all',
          purpose,
          requested_claims: combinedClaims,
          status: 'PENDING',
          expires_at: expiresAt || null,
        })
        .select('*, requesting_org:organizations(id, name, code), citizen:profiles(id, full_name, email)')
        .single();

      if (insertError || !newConsent) {
        results.push({
          email: cleanEmail,
          status: 'ERROR',
          message: insertError?.message || 'Failed to create consent request'
        });
        continue;
      }

      // Audit log
      try {
        const { error: auditError } = await supabaseAdmin.from('audit_logs').insert({
          actor_id: actor.id,
          organization_id: requestingOrgId,
          event_type: 'VERIFICATION_REQUESTED',
          action: `Requested document verification from citizen ${profile.full_name} (${cleanEmail})`,
          domain: domain || 'all',
          outcome: 'SUCCESS',
          target_resource_id: newConsent.id,
          metadata: { citizenEmail: cleanEmail, requestedClaims: combinedClaims, purpose },
        });
        if (auditError) {
          console.error('[ConsentService] Batch audit log warning:', auditError.message);
        }
      } catch (auditErr) {
        console.error('[ConsentService] Batch audit log warning:', auditErr);
      }

      // Tell the citizen's phone (never blocks or fails the request)
      void pushService.notifyConsentRequest(profile.id, org.name, newConsent.id);

      results.push({
        email: cleanEmail,
        citizenId: profile.id,
        citizenName: profile.full_name,
        consent: this.formatConsent(newConsent),
        status: 'DISPATCHED'
      });
    }

    return {
      totalDispatched: results.filter((r) => r.status === 'DISPATCHED').length,
      totalRequested: citizenEmails.length,
      requests: results
    };
  }

  /**
   * An organization member requests consent from a citizen.
   */
  private async resolveRequestingOrganization(actor: AuthUser, suppliedId?: string) {
    const orgId = actor.role === 'ADMIN' ? suppliedId ?? actor.organizationId : actor.organizationId;
    if (!orgId || (suppliedId && suppliedId !== orgId)) {
      throw new AppError('An authorized requesting organization is required.', 403);
    }

    const { data: organization } = await supabaseAdmin.from('organizations')
      .select('verification_status')
      .eq('id', orgId)
      .maybeSingle();

    if (organization?.verification_status !== 'APPROVED') {
      throw new AppError('The requesting organization must be approved.', 403);
    }
    return orgId;
  }

  async requestConsent(actor: AuthUser, input: RequestConsentInput) {
    const { citizenId, credentialId, domain, purpose, requestedClaims, expiresAt } = input;
    const requestingOrgId = await this.resolveRequestingOrganization(actor, input.requestingOrgId);

    // 2. Verify target citizen profile exists
    const { data: citizenProfile } = await supabaseAdmin
      .from('profiles')
      .select('id')
      .eq('id', citizenId)
      .eq('role', 'CITIZEN')
      .eq('account_status', 'ACTIVE')
      .maybeSingle();

    if (!citizenProfile) {
      throw new AppError('Target citizen profile not found', 404);
    }

    // 3. Verify credential if specified
    if (credentialId) {
      const { data: cred } = await supabaseAdmin
        .from('credentials')
        .select('id, subject_id')
        .eq('id', credentialId)
        .maybeSingle();

      if (!cred || cred.subject_id !== citizenId) {
        throw new AppError('Target credential not found or does not belong to the citizen', 404);
      }
    }

    // 4. Create PENDING consent record
    const { data: newConsent, error: insertError } = await supabaseAdmin
      .from('consents')
      .insert({
        citizen_id: citizenId,
        requesting_org_id: requestingOrgId,
        credential_id: credentialId || null,
        domain: domain || 'all',
        purpose,
        requested_claims: requestedClaims || [],
        approved_claims: [],
        status: 'PENDING',
        expires_at: expiresAt || null,
      })
      .select('*, requesting_org:organizations(id, name, code), citizen:profiles(id, full_name, email), credential:credentials(id, title, credential_type, status, domain, issuance_date)')
      .single();

    if (insertError || !newConsent) {
      console.error('[ConsentService] Request insert error:', insertError);
      throw new AppError('Failed to create consent request', 500);
    }

    // 5. Audit log
    try {
      await supabaseAdmin.from('audit_logs').insert({
        actor_id: actor.id,
        organization_id: requestingOrgId,
        event_type: 'VERIFICATION_REQUESTED',
        action: `Requested consent from citizen ${citizenId} for purpose: ${purpose}`,
        domain,
        outcome: 'SUCCESS',
        target_resource_id: newConsent.id,
        metadata: { citizenId, purpose, status: 'PENDING' },
      });
    } catch (auditErr) {
      console.error('[ConsentService] Audit log warning:', auditErr);
    }

    const formattedRequest = this.formatConsent(newConsent);

    // Tell the citizen's phone (never blocks or fails the request)
    void pushService.notifyConsentRequest(
      citizenId,
      formattedRequest.requestingOrg?.name || 'An organization',
      newConsent.id
    );

    return formattedRequest;
  }

  /**
   * Citizen directly grants consent to an organization.
   */
  async grantConsent(actor: AuthUser, input: GrantConsentInput) {
    const { requestingOrgId, credentialId, domain, purpose, approvedClaims, expiresAt } = input;

    // Verify requesting org exists
    const { data: org } = await supabaseAdmin
      .from('organizations')
      .select('id, name')
      .eq('id', requestingOrgId)
      .maybeSingle();

    if (!org) {
      throw new AppError('Requesting organization not found', 404);
    }

    // If credentialId specified, verify ownership
    if (credentialId) {
      const { data: cred } = await supabaseAdmin
        .from('credentials')
        .select('id, subject_id')
        .eq('id', credentialId)
        .maybeSingle();

      if (!cred || cred.subject_id !== actor.id) {
        throw new AppError('Credential not found or does not belong to you', 404);
      }
    }

    const grantedAt = new Date().toISOString();

    const { data: newConsent, error: insertError } = await supabaseAdmin
      .from('consents')
      .insert({
        citizen_id: actor.id,
        requesting_org_id: requestingOrgId,
        credential_id: credentialId || null,
        domain: domain || 'all',
        purpose,
        requested_claims: approvedClaims || [],
        approved_claims: approvedClaims || [],
        status: 'APPROVED',
        granted_at: grantedAt,
        expires_at: expiresAt || null,
      })
      .select('*, requesting_org:organizations(id, name, code)')
      .single();

    if (insertError || !newConsent) {
      console.error('[ConsentService] Grant insert error:', insertError);
      throw new AppError('Failed to grant consent', 500);
    }

    // Audit log
    try {
      await supabaseAdmin.from('audit_logs').insert({
        actor_id: actor.id,
        organization_id: requestingOrgId,
        event_type: 'CONSENT_GRANTED',
        action: `Granted consent to organization ${org.name} for purpose: ${purpose}`,
        domain,
        outcome: 'SUCCESS',
        target_resource_id: newConsent.id,
        metadata: { requestingOrgId, approvedClaims, grantedAt },
      });
    } catch (auditErr) {
      console.error('[ConsentService] Audit log warning:', auditErr);
    }

    return this.formatConsent(newConsent);
  }

  /**
   * Citizen approves or denies a PENDING consent request.
   */
  async respondConsent(actor: AuthUser, consentId: string, input: RespondConsentInput) {
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(consentId)) {
      throw new AppError('Invalid consent ID format', 400);
    }

    const { data: consent, error } = await supabaseAdmin
      .from('consents')
      .select('*')
      .eq('id', consentId)
      .maybeSingle();

    if (error || !consent) {
      throw new AppError('Consent request not found', 404);
    }

    // Only citizen owner can respond
    if (consent.citizen_id !== actor.id) {
      throw new AppError('Forbidden. Only the citizen subject can respond to this consent request.', 403);
    }

    if (consent.status !== 'PENDING') {
      throw new AppError(`Consent request is already ${consent.status.toLowerCase()}`, 400);
    }

    const newStatus = input.action === 'APPROVE' ? 'APPROVED' : 'DENIED';
    const grantedAt = input.action === 'APPROVE' ? new Date().toISOString() : null;
    const now = new Date().toISOString();
    const expiresAt = input.expiresAt ?? consent.expires_at;
    if (consent.expires_at && !(Date.parse(consent.expires_at) > Date.parse(now))) {
      throw new AppError('This consent request has expired.', 409);
    }
    if (newStatus === 'APPROVED' && expiresAt && !(Date.parse(expiresAt) > Date.parse(now))) {
      throw new AppError('Approval expiry must be in the future.', 400);
    }

    let finalApprovedClaims: string[] = [];
    if (newStatus === 'APPROVED') {
      let credentials = supabaseAdmin.from('credentials').select('claims')
        .eq('subject_id', actor.id).eq('status', 'VALID')
        .or(`expiration_date.is.null,expiration_date.gt.${now}`);
      if (consent.credential_id) credentials = credentials.eq('id', consent.credential_id);
      if (consent.domain && consent.domain !== 'all') credentials = credentials.eq('domain', consent.domain);
      const { data, error: claimsError } = await credentials;
      if (claimsError) throw new AppError('Could not validate credential claims.', 503);

      const selected = [...new Set(input.approvedClaims ?? [])];
      const matches = new Set((data ?? []).flatMap(({ claims }) =>
        Object.keys(selectApprovedClaims(claims, selected, consent.requested_claims)),
      ));
      if (!selected.length || matches.size !== selected.length) {
        throw new AppError('Select at least one available claim from the request.', 400);
      }
      finalApprovedClaims = selected;
    }

    const { data: updatedConsent, error: updateError } = await supabaseAdmin
      .from('consents')
      .update({
        status: newStatus,
        granted_at: grantedAt,
        approved_claims: finalApprovedClaims,
        expires_at: expiresAt,
      })
      .eq('id', consentId)
      .eq('citizen_id', actor.id)
      .eq('status', 'PENDING')
      .or(`expires_at.is.null,expires_at.gt.${now}`)
      .select('*, requesting_org:organizations(id, name, code), citizen:profiles(id, full_name, email), credential:credentials(id, title, credential_type, status, domain, issuance_date)')
      .single();

    if (updateError || !updatedConsent) {
      console.error('[ConsentService] Respond update error:', updateError);
      throw new AppError('Failed to respond to consent request', 500);
    }

    // Audit log
    try {
      await supabaseAdmin.from('audit_logs').insert({
        actor_id: actor.id,
        organization_id: consent.requesting_org_id,
        event_type: input.action === 'APPROVE' ? 'CONSENT_GRANTED' : 'CONSENT_REVOKED',
        action: `${input.action === 'APPROVE' ? 'Approved' : 'Denied'} consent request ${consentId}`,
        domain: consent.domain,
        outcome: 'SUCCESS',
        target_resource_id: consentId,
        metadata: { action: input.action, approvedClaims: finalApprovedClaims },
      });
    } catch (auditErr) {
      console.error('[ConsentService] Audit log warning:', auditErr);
    }

    return this.formatConsent(updatedConsent);
  }

  /**
   * Citizen revokes a previously granted/approved consent.
   */
  async revokeConsent(actor: AuthUser, consentId: string) {
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(consentId)) {
      throw new AppError('Invalid consent ID format', 400);
    }

    const { data: consent, error } = await supabaseAdmin
      .from('consents')
      .select('*')
      .eq('id', consentId)
      .maybeSingle();

    if (error || !consent) {
      throw new AppError('Consent record not found', 404);
    }

    // Only citizen subject can revoke consent
    if (consent.citizen_id !== actor.id && actor.role !== 'ADMIN') {
      throw new AppError('Forbidden. Only the citizen subject can revoke this consent.', 403);
    }

    if (consent.status === 'REVOKED') {
      throw new AppError('Consent is already revoked', 400);
    }

    const { data: updatedConsent, error: updateError } = await supabaseAdmin
      .from('consents')
      .update({
        status: 'REVOKED',
      })
      .eq('id', consentId)
      .select('*, requesting_org:organizations(id, name, code)')
      .single();

    if (updateError || !updatedConsent) {
      console.error('[ConsentService] Revoke error:', updateError);
      throw new AppError('Failed to revoke consent', 500);
    }

    // Audit log
    try {
      await supabaseAdmin.from('audit_logs').insert({
        actor_id: actor.id,
        organization_id: consent.requesting_org_id,
        event_type: 'CONSENT_REVOKED',
        action: `Revoked consent ${consentId} for organization ${consent.requesting_org_id}`,
        domain: consent.domain,
        outcome: 'SUCCESS',
        target_resource_id: consentId,
        metadata: { status: 'REVOKED' },
      });
    } catch (auditErr) {
      console.error('[ConsentService] Audit log warning:', auditErr);
    }

    return this.formatConsent(updatedConsent);
  }

  /**
   * Lists consents with access control & auto-expiry check.
   */
  async listConsents(actor: AuthUser, query: GetConsentsQuery) {
    const { page, limit, status, domain, citizenId, requestingOrgId } = query;
    const offset = (page - 1) * limit;

    // Fetch memberships of actor
    const { data: memberships } = await supabaseAdmin
      .from('organization_members')
      .select('organization_id')
      .eq('user_id', actor.id)
      .eq('status', 'ACTIVE');

    const userOrgIds = (memberships || []).map((m) => m.organization_id);

    let queryBuilder = supabaseAdmin
      .from('consents')
      .select('*, requesting_org:organizations(id, name, code), citizen:profiles(id, full_name, email), credential:credentials(id, title, credential_type, status, domain, issuance_date)', { count: 'exact' });

    // Authorization scoping
    if (actor.role !== 'ADMIN') {
      if (userOrgIds.length > 0) {
        queryBuilder = queryBuilder.or(`citizen_id.eq.${actor.id},requesting_org_id.in.(${userOrgIds.join(',')})`);
      } else {
        queryBuilder = queryBuilder.eq('citizen_id', actor.id);
      }
    }

    if (citizenId && (actor.role === 'ADMIN' || citizenId === actor.id)) {
      queryBuilder = queryBuilder.eq('citizen_id', citizenId);
    }
    if (requestingOrgId) {
      queryBuilder = queryBuilder.eq('requesting_org_id', requestingOrgId);
    }
    if (status) {
      queryBuilder = queryBuilder.eq('status', status);
    }
    if (domain) {
      queryBuilder = queryBuilder.eq('domain', domain);
    }

    const { data: consents, count, error } = await queryBuilder
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      console.error('[ConsentService] List error:', error);
      throw new AppError('Failed to fetch consents', 500);
    }

    const now = new Date();
    const formattedConsents = (consents || []).map((consent) => {
      // Auto expire check
      if (consent.status === 'APPROVED' && consent.expires_at && new Date(consent.expires_at) < now) {
        consent.status = 'EXPIRED';
        // Async update DB
        supabaseAdmin.from('consents').update({ status: 'EXPIRED' }).eq('id', consent.id);
      }
      return this.formatConsent(consent);
    });

    const total = count || 0;
    const totalPages = Math.ceil(total / limit);

    return {
      consents: formattedConsents,
      pagination: { page, limit, total, totalPages },
    };
  }

  /**
   * Retrieves single consent details by ID.
   */
  async getConsentById(actor: AuthUser, id: string) {
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(id)) {
      throw new AppError('Invalid consent ID format', 400);
    }

    const { data: consent, error } = await supabaseAdmin
      .from('consents')
      .select('*, requesting_org:organizations(id, name, code), credential:credentials(id, title, credential_type, status, domain, issuance_date)')
      .eq('id', id)
      .maybeSingle();

    if (error || !consent) {
      throw new AppError('Consent record not found', 404);
    }

    // Access control check
    if (actor.role !== 'ADMIN' && consent.citizen_id !== actor.id) {
      const { data: member } = await supabaseAdmin
        .from('organization_members')
        .select('status')
        .eq('organization_id', consent.requesting_org_id)
        .eq('user_id', actor.id)
        .eq('status', 'ACTIVE')
        .maybeSingle();

      if (!member) {
        throw new AppError('Forbidden. You are not authorized to view this consent record.', 403);
      }
    }

    let ownerClaims: Record<string, unknown> | undefined;
    if (consent.citizen_id === actor.id && consent.credential_id) {
      const { data: ownedCredential, error: credentialError } = await supabaseAdmin
        .from('credentials').select('claims')
        .eq('id', consent.credential_id).eq('subject_id', actor.id).maybeSingle();
      if (credentialError) throw new AppError('Could not load credential claims.', 503);
      const claims = ownedCredential?.claims;
      if (claims && typeof claims === 'object' && !Array.isArray(claims)) {
        ownerClaims = selectApprovedClaims(claims, Object.keys(claims));
      }
    }
    return this.formatConsent(consent, ownerClaims);
  }

  /**
   * Consent-Enforced Credential Sharing (Selective Disclosure).
   * Validates active approved consent and returns filtered claims approved by citizen.
   */
  async accessSharedCredential(actor: AuthUser, input: ShareCredentialInput) {
    const { consentId, credentialId, requestingOrgId } = input;
    const { data: member } = await supabaseAdmin
      .from('organization_members')
      .select('organization:organizations!inner(id)')
      .eq('organization_id', requestingOrgId)
      .eq('user_id', actor.id)
      .eq('status', 'ACTIVE')
      .eq('organization.verification_status', 'APPROVED')
      .maybeSingle();

    if (!member) {
      throw new AppError('Active membership in the approved requesting organization is required.', 403);
    }

    // Read the named approval and its linked credential together so both states
    // are checked against the same database snapshot; never load the signed JWT.
    const { data: validConsent, error: consentError } = await supabaseAdmin
      .from('consents')
      .select('id, citizen_id, domain, purpose, expires_at, granted_at, requested_claims, approved_claims, credential:credentials!inner(id, subject_id, domain, credential_type, title, status, expiration_date, claims, issuer:organizations(id, name, code, did))')
      .eq('id', consentId)
      .eq('credential_id', credentialId)
      .eq('requesting_org_id', requestingOrgId)
      .eq('status', 'APPROVED')
      .maybeSingle();

    const credential = validConsent?.credential;
    const cred = Array.isArray(credential) ? credential[0] : credential;
    const now = Date.now();
    const isCurrent = (expiresAt: string | null) => !expiresAt || Date.parse(expiresAt) > now;

    if (consentError || !validConsent || !cred || validConsent.citizen_id !== cred.subject_id ||
        (validConsent.domain && validConsent.domain !== 'all' && validConsent.domain !== cred.domain) ||
        cred.status !== 'VALID' || !isCurrent(cred.expiration_date) || !isCurrent(validConsent.expires_at)) {
      throw new AppError('The selected consent does not authorize access to a current credential.', 403);
    }

    // 4. Selective Disclosure: only claims the citizen explicitly approved.
    // Fail closed: never widen to the full claim set when the approved list is
    // empty or names keys the record does not have.
    const sharedClaims = selectApprovedClaims(cred.claims, validConsent.approved_claims, validConsent.requested_claims);

    if (Object.keys(sharedClaims).length === 0) {
      throw new AppError('Forbidden. The approved consent covers no claims on this credential.', 403);
    }

    // 5. Audit log access
    try {
      const { error: auditError } = await supabaseAdmin.from('audit_logs').insert({
        actor_id: actor.id,
        organization_id: requestingOrgId,
        event_type: 'VERIFICATION_REQUESTED',
        action: `Accessed shared credential ${credentialId} under consent ${validConsent.id}`,
        domain: cred.domain,
        outcome: 'SUCCESS',
        target_resource_id: credentialId,
        metadata: { consentId: validConsent.id, sharedClaimsCount: Object.keys(sharedClaims).length },
      });
      if (auditError) throw new Error(auditError.message);
    } catch (auditErr) {
      console.error('[ConsentService] Shared access audit failed:', auditErr);
      throw new AppError('Shared access could not be recorded.', 503);
    }

    const issuerObj = Array.isArray(cred.issuer) ? cred.issuer[0] : cred.issuer;

    return {
      credentialId: cred.id,
      subjectId: cred.subject_id,
      issuer: issuerObj ? { id: issuerObj.id, name: issuerObj.name, did: issuerObj.did } : null,
      domain: cred.domain,
      credentialType: cred.credential_type,
      title: cred.title,
      status: cred.status,
      sharedClaims,
      requestedClaims: validConsent.requested_claims ?? [],
      approvedClaims: Object.keys(sharedClaims),
      requestingOrgId,
      grantedAt: validConsent.granted_at,
      consentId: validConsent.id,
      purpose: validConsent.purpose,
      accessedAt: new Date().toISOString(),
    };
  }
}

export const consentService = new ConsentService();

