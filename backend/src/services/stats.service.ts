import { supabaseAdmin } from '../config/supabase.js';
import { AuthUser } from '../middleware/authMiddleware.js';

/**
 * Exact dashboard counts.
 *
 * Every list endpoint pages its results (the read cap is 50), so a client that
 * counts the rows it received cannot report a true total. This service issues
 * `head: true` count queries instead: no rows are transferred, only counts.
 *
 * Scoping mirrors the list endpoints, so a statistic never reveals more than the
 * corresponding list would.
 */
export interface DashboardStats {
  credentials: { total: number; valid: number; revoked: number; expired: number };
  consents: {
    total: number;
    pending: number;
    approved: number;
    denied: number;
    revoked: number;
    expired: number;
  };
  organizations: { total: number; pending: number; approved: number; denied: number };
  trustRegistry: { total: number; verified: number; suspended: number; revoked: number };
}

async function countRows(
  table: string,
  apply: (builder: any) => any,
): Promise<number> {
  const builder = apply(supabaseAdmin.from(table).select('*', { count: 'exact', head: true }));
  const { count, error } = await builder;
  if (error || count === null) throw new Error('Dashboard statistics unavailable');
  return count ?? 0;
}

export class StatsService {
  async getDashboardStats(actor: AuthUser, options: { issuerOrgId?: string } = {}): Promise<DashboardStats> {
    const { data: memberships } = await supabaseAdmin
      .from('organization_members')
      .select('organization_id')
      .eq('user_id', actor.id)
      .eq('status', 'ACTIVE');

    const orgIds = (memberships || []).map((m) => m.organization_id);
    const isAdmin = actor.role === 'ADMIN';

    // ---- credentials ------------------------------------------------------
    const credentialScope = (builder: any) => {
      if (isAdmin) return builder;
      if (orgIds.length > 0) {
        // Same visibility rule as the credential list: own records, records this
        // organization issued, or records reached through a consent it holds.
        return builder.or(`subject_id.eq.${actor.id},issuer_org_id.in.(${orgIds.join(',')})`);
      }
      return builder.eq('subject_id', actor.id);
    };

    // An institution may narrow the credential counts to records it issued. The
    // filter can only ever shrink the caller's own scope, never widen it.
    const issuerOrgId =
      options.issuerOrgId && (isAdmin || orgIds.includes(options.issuerOrgId))
        ? options.issuerOrgId
        : undefined;

    const scopedCredentials = (builder: any) => {
      const scoped = credentialScope(builder);
      return issuerOrgId ? scoped.eq('issuer_org_id', issuerOrgId) : scoped;
    };

    const [credTotal, credValid, credRevoked, credExpired] = await Promise.all([
      countRows('credentials', scopedCredentials),
      countRows('credentials', (b) => scopedCredentials(b).eq('status', 'VALID')),
      countRows('credentials', (b) => scopedCredentials(b).eq('status', 'REVOKED')),
      countRows('credentials', (b) => scopedCredentials(b).eq('status', 'EXPIRED')),
    ]);

    // ---- consents ---------------------------------------------------------
    const consentScope = (builder: any) => {
      if (isAdmin) return builder;
      if (orgIds.length > 0) {
        return builder.or(`citizen_id.eq.${actor.id},requesting_org_id.in.(${orgIds.join(',')})`);
      }
      return builder.eq('citizen_id', actor.id);
    };

    const [consTotal, consPending, consApproved, consDenied, consRevoked, consExpired] = await Promise.all([
      countRows('consents', consentScope),
      countRows('consents', (b) => consentScope(b).eq('status', 'PENDING')),
      countRows('consents', (b) => consentScope(b).eq('status', 'APPROVED')),
      countRows('consents', (b) => consentScope(b).eq('status', 'DENIED')),
      countRows('consents', (b) => consentScope(b).eq('status', 'REVOKED')),
      countRows('consents', (b) => consentScope(b).eq('status', 'EXPIRED')),
    ]);

    // ---- organizations ----------------------------------------------------
    // Organizations are readable by every authenticated user, so the counts are
    // global; only the aggregate numbers are exposed, never rows.
    const [orgTotal, orgPending, orgApproved, orgDenied] = await Promise.all([
      countRows('organizations', (b) => b),
      countRows('organizations', (b) => b.eq('verification_status', 'PENDING')),
      countRows('organizations', (b) => b.eq('verification_status', 'APPROVED')),
      countRows('organizations', (b) => b.eq('verification_status', 'DENIED')),
    ]);

    // ---- trust registry ---------------------------------------------------
    const [trustTotal, trustVerified, trustSuspended, trustRevoked] = await Promise.all([
      countRows('trust_registry', (b) => b),
      countRows('trust_registry', (b) => b.eq('trust_status', 'VERIFIED')),
      countRows('trust_registry', (b) => b.eq('trust_status', 'SUSPENDED')),
      countRows('trust_registry', (b) => b.eq('trust_status', 'REVOKED')),
    ]);

    return {
      credentials: { total: credTotal, valid: credValid, revoked: credRevoked, expired: credExpired },
      consents: {
        total: consTotal,
        pending: consPending,
        approved: consApproved,
        denied: consDenied,
        revoked: consRevoked,
        expired: consExpired,
      },
      organizations: { total: orgTotal, pending: orgPending, approved: orgApproved, denied: orgDenied },
      trustRegistry: {
        total: trustTotal,
        verified: trustVerified,
        suspended: trustSuspended,
        revoked: trustRevoked,
      },
    };
  }
}

export const statsService = new StatsService();
