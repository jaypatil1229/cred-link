import crypto from 'node:crypto';
import { supabaseAdmin } from '../config/supabase.js';
import { AuthUser } from '../middleware/authMiddleware.js';
import { AppError } from '../types/index.js';
import { CreateShareInput, RedeemShareInput } from '../validators/share.validator.js';
import { pushService } from './push.service.js';
import { trustService } from './trust.service.js';
import { hashToken, selectableClaimKeys } from './share.helpers.js';

/** How long a QR code can be scanned after it is shown. */
export const SHARE_TTL_SECONDS = 5 * 60;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class ShareService {
  /**
   * Citizen: create a one-time QR token for one of their own credentials.
   * Any older unused QR for the same credential stops working.
   */
  async createShare(actor: AuthUser, input: CreateShareInput) {
    const { data: credential } = await supabaseAdmin
      .from('credentials')
      .select('id, subject_id, status, claims, title')
      .eq('id', input.credentialId)
      .maybeSingle();

    if (!credential || credential.subject_id !== actor.id) {
      throw new AppError('Credential not found', 404);
    }
    if (credential.status !== 'VALID') {
      throw new AppError(`This credential is ${String(credential.status).toLowerCase()} and cannot be shared`, 400);
    }

    const allowed = selectableClaimKeys(credential.claims);
    const unknown = input.approvedClaims.filter((k) => !allowed.includes(k));
    if (unknown.length > 0) {
      throw new AppError(`Unknown field(s): ${unknown.join(', ')}`, 400);
    }
    const approvedClaims = Array.from(new Set(input.approvedClaims));

    const now = new Date();
    const nowIso = now.toISOString();

    // One live QR per credential.
    await supabaseAdmin
      .from('share_tokens')
      .update({ expires_at: nowIso })
      .eq('credential_id', credential.id)
      .eq('citizen_id', actor.id)
      .is('used_at', null)
      .gt('expires_at', nowIso);

    const token = crypto.randomBytes(24).toString('base64url');
    const expiresAt = new Date(now.getTime() + SHARE_TTL_SECONDS * 1000).toISOString();

    const { data: row, error } = await supabaseAdmin
      .from('share_tokens')
      .insert({
        token_hash: hashToken(token),
        citizen_id: actor.id,
        credential_id: credential.id,
        approved_claims: approvedClaims,
        expires_at: expiresAt,
      })
      .select('id')
      .single();

    if (error || !row) {
      console.error('[ShareService] create error:', error);
      throw new AppError('Could not create the QR code', 500);
    }

    return {
      id: row.id as string,
      token, // shown once, only inside the QR
      qrPayload: `credlink://verify/${token}`,
      expiresAt,
      ttlSeconds: SHARE_TTL_SECONDS,
      approvedClaims,
    };
  }

  /** Citizen: has my QR been scanned yet? (the app polls this while the QR is on screen) */
  async getShareStatus(actor: AuthUser, shareId: string) {
    if (!UUID_RE.test(shareId)) throw new AppError('Invalid share ID', 400);

    const { data: share } = await supabaseAdmin
      .from('share_tokens')
      .select('id, citizen_id, expires_at, used_at, outcome, reason, used_by_org:organizations(id, name)')
      .eq('id', shareId)
      .maybeSingle();

    if (!share || share.citizen_id !== actor.id) throw new AppError('Share not found', 404);

    const org = Array.isArray(share.used_by_org) ? share.used_by_org[0] : share.used_by_org;
    const expired = new Date(share.expires_at) <= new Date();
    const status = share.used_at ? 'USED' : expired ? 'EXPIRED' : 'ACTIVE';

    return {
      id: share.id,
      status,
      expiresAt: share.expires_at,
      usedAt: share.used_at,
      outcome: share.outcome,
      reason: share.reason,
      verifiedBy: org ? { id: org.id, name: org.name } : null,
    };
  }

  /**
   * Verifier: redeem a scanned QR.
   *
   * The scan is treated as the citizen's consent, created at the moment of scanning
   * for the scanner's organization, limited to the fields the citizen picked, and
   * valid for one verification. We then run the SAME verification pipeline as every
   * other verification (signature, issuer trust, accreditation, revocation, expiry,
   * consent) so results are identical to the rest of the platform.
   */
  async redeemShare(actor: AuthUser, input: RedeemShareInput) {
    if (!actor.organizationId) {
      throw new AppError('Only members of a verifying organization can scan CredLink QR codes', 403);
    }
    const orgId = actor.organizationId;

    const { data: member } = await supabaseAdmin
      .from('organization_members')
      .select('member_role, status')
      .eq('organization_id', orgId)
      .eq('user_id', actor.id)
      .maybeSingle();
    if (!member || member.status !== 'ACTIVE' || !['ADMIN', 'VERIFIER'].includes(member.member_role)) {
      throw new AppError('Your organization role does not allow verifying credentials', 403);
    }

    const { data: org } = await supabaseAdmin
      .from('organizations')
      .select('id, name, verification_status')
      .eq('id', orgId)
      .maybeSingle();
    if (!org || org.verification_status !== 'APPROVED') {
      throw new AppError('Your organization has not been approved by the network yet', 403);
    }

    // 1. Claim the token. The conditions make this atomic: two scanners racing for
    //    the same QR cannot both succeed.
    const tokenHash = hashToken(input.token);
    const nowIso = new Date().toISOString();
    const { data: claimed } = await supabaseAdmin
      .from('share_tokens')
      .update({ used_at: nowIso, used_by_org_id: orgId })
      .eq('token_hash', tokenHash)
      .is('used_at', null)
      .gt('expires_at', nowIso)
      .select('*')
      .maybeSingle();

    if (!claimed) {
      const { data: existing } = await supabaseAdmin
        .from('share_tokens')
        .select('used_at, expires_at')
        .eq('token_hash', tokenHash)
        .maybeSingle();
      if (!existing) throw new AppError('This QR code is not recognised', 404);
      if (existing.used_at) throw new AppError('This QR code has already been used. Ask for a new one.', 410);
      throw new AppError('This QR code has expired. Ask the person to show a new one.', 410);
    }

    const releaseToken = async () => {
      await supabaseAdmin.from('share_tokens').update({ used_at: null, used_by_org_id: null }).eq('id', claimed.id);
    };

    const { data: credential } = await supabaseAdmin
      .from('credentials')
      .select('id, title, credential_type, domain, issuance_date')
      .eq('id', claimed.credential_id)
      .maybeSingle();
    if (!credential) {
      await releaseToken();
      throw new AppError('Credential not found', 404);
    }

    // 2. The scan is the citizen's consent, for this organization, for these fields.
    const consentExpiry = new Date(Date.now() + SHARE_TTL_SECONDS * 1000).toISOString();
    const { data: consent, error: consentError } = await supabaseAdmin
      .from('consents')
      .insert({
        citizen_id: claimed.citizen_id,
        requesting_org_id: orgId,
        credential_id: credential.id,
        domain: credential.domain,
        purpose: claimed.purpose,
        requested_claims: claimed.approved_claims,
        approved_claims: claimed.approved_claims,
        status: 'APPROVED',
        granted_at: nowIso,
        expires_at: consentExpiry,
      })
      .select('id')
      .single();
    if (consentError || !consent) {
      console.error('[ShareService] consent insert error:', consentError);
      await releaseToken();
      throw new AppError('Could not record the citizen\'s consent', 500);
    }

    try {
      await supabaseAdmin.from('audit_logs').insert({
        actor_id: claimed.citizen_id,
        organization_id: orgId,
        event_type: 'CONSENT_GRANTED',
        action: `Showed a QR code to ${org.name} and shared ${claimed.approved_claims.length} field(s) of "${credential.title}"`,
        domain: credential.domain,
        outcome: 'SUCCESS',
        target_resource_id: consent.id,
        metadata: { via: 'QR', approvedClaims: claimed.approved_claims, shareId: claimed.id },
      });
    } catch (auditErr) {
      console.error('[ShareService] audit warning:', auditErr);
    }

    // 3. The standard verification pipeline. A successful run consumes the consent.
    let report: any;
    try {
      report = await trustService.verifyCredentialComprehensive(actor, {
        credentialId: credential.id,
        consentId: consent.id,
        verifierOrgId: orgId,
      } as any);
    } catch (err) {
      console.error('[ShareService] verification error:', err);
      report = { verified: false, verificationResult: 'REJECTED', reason: 'verification could not be completed' };
    }

    const verified = report?.verified === true;

    if (!verified) {
      // Do not leave a usable consent behind when verification did not pass.
      await supabaseAdmin
        .from('consents')
        .update({ status: 'EXPIRED', expires_at: new Date().toISOString(), updated_at: new Date().toISOString() })
        .eq('id', consent.id)
        .eq('status', 'APPROVED');
      try {
        await supabaseAdmin.from('audit_logs').insert({
          actor_id: actor.id,
          organization_id: orgId,
          event_type: 'VERIFICATION_REQUESTED',
          action: `QR verification of "${credential.title}" was rejected: ${report?.reason ?? 'unknown reason'}`,
          domain: credential.domain,
          outcome: 'FAILURE',
          target_resource_id: credential.id,
          metadata: { via: 'QR', reason: report?.reason ?? null },
        });
      } catch (auditErr) {
        console.error('[ShareService] audit warning:', auditErr);
      }
    }

    await supabaseAdmin
      .from('share_tokens')
      .update({
        consent_id: consent.id,
        outcome: verified ? 'APPROVED' : 'REJECTED',
        reason: verified ? null : (report?.reason ?? null),
      })
      .eq('id', claimed.id);

    // 4. Tell the citizen. Never blocks the response.
    void pushService.notifyUser(claimed.citizen_id, {
      title: verified ? 'Your record was verified' : 'A verification did not pass',
      body: verified
        ? `${org.name} verified ${credential.title} using your QR code.`
        : `${org.name} scanned your QR code but the check did not pass.`,
      data: { type: 'share_used', shareId: claimed.id },
    });

    return {
      verified,
      verificationResult: verified ? 'APPROVED' : 'REJECTED',
      reason: report?.reason ?? null,
      scannedBy: { id: org.id, name: org.name },
      purpose: claimed.purpose,
      credential: {
        id: credential.id,
        title: credential.title,
        credentialType: credential.credential_type,
        domain: credential.domain,
        issuanceDate: credential.issuance_date,
      },
      // Only what the citizen chose to show, and only when the checks passed.
      sharedClaims: verified ? (report.allowedClaims ?? {}) : {},
      cryptographicCheck: report?.cryptographicCheck ?? null,
      trustRegistryCheck: report?.trustRegistryCheck ?? null,
      lifecycleCheck: report?.lifecycleCheck ?? null,
      verifiedAt: new Date().toISOString(),
    };
  }
}

export const shareService = new ShareService();
