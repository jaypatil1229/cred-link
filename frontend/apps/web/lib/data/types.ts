import type {
  AccountRole,
  AccountStatus,
  ApiResponse,
  AuthSession,
  AuditEventType,
  AuditLogRecord,
  AuthUserRecord,
  CitizenSummary,
  ConsentDomain,
  ConsentRecord,
  CredentialDomain,
  CredentialRecord,
  CredentialStatus,
  DashboardStats,
  HealthCheckResponse,
  MemberRole,
  OrganizationMembership,
  OrganizationSummary,
  OrgDomain,
  OrgVerificationStatus,
  Pagination,
  ProfileRecord,
  SharedAccessResult,
  TrustRegistryEntry,
  TrustStatus,
  VerificationCheck,
} from '@/lib/types';

/**
 * The actor the data client is answering for. In a live deployment the backend
 * derives this from the bearer token; the mock client receives it explicitly so
 * that scoping is visible in the code instead of implied.
 */
export interface ActorContext {
  userId: string;
  role: AccountRole;
  accountStatus: AccountStatus;
  organizationId: string | null;
  memberRole: MemberRole | null;
}

export interface SignInResult {
  user: AuthUserRecord;
  memberships: OrganizationMembership[];
  /**
   * Always null in the design preview. No authentication service is connected in this
   * build, so no token is minted and none is stored. The live client returns an
   * AuthSession here and the UI reads it the same way.
   */
  session: AuthSession | null;
  mode: 'demo' | 'live';
}

export interface SignInInput {
  email: string;
  password: string;
  /** Demonstration switch: forces the transport failure path the API returns as 503. */
  simulateOffline?: boolean;
}

export interface RegisterInput {
  email: string;
  password: string;
  fullName: string;
  phone?: string;
  requestedRole: AccountRole;
}

export interface RegisterResult {
  user: AuthUserRecord;
  memberships: OrganizationMembership[];
  session: AuthSession | null;
  mode: 'demo' | 'live';
  /** The role the API actually assigned. A requested ADMIN is downgraded to CITIZEN. */
  assignedRole: AccountRole;
  requestedRole: AccountRole;
  roleDowngraded: boolean;
}

export interface PagedResult<T> {
  items: T[];
  pagination: Pagination;
}

export interface CredentialQuery {
  page?: number;
  limit?: number;
  domain?: CredentialDomain;
  status?: CredentialStatus;
  subjectId?: string;
  issuerOrgId?: string;
  search?: string;
}

export interface ConsentQuery {
  page?: number;
  limit?: number;
  status?: ConsentRecord['status'];
  domain?: ConsentDomain;
  citizenId?: string;
  requestingOrgId?: string;
  credentialId?: string;
  search?: string;
}

export interface OrganizationQuery {
  page?: number;
  limit?: number;
  domain?: OrgDomain;
  verificationStatus?: OrgVerificationStatus;
  search?: string;
}

export interface TrustQuery {
  page?: number;
  limit?: number;
  trustStatus?: TrustStatus;
  domain?: CredentialDomain;
  search?: string;
}

export interface AuditQuery {
  page?: number;
  limit?: number;
  domain?: string;
  eventType?: AuditEventType;
  search?: string;
}

export interface IssueCredentialInput {
  subjectId: string;
  /** Required by the backend; falls back to the signed-in organization when omitted. */
  issuerOrgId?: string;
  domain: CredentialDomain;
  credentialType: string;
  title: string;
  claims: Record<string, string>;
  expiresAt?: string;
}

export interface RequestConsentInput {
  citizenId: string;
  /** Required by the backend; falls back to the signed-in organization when omitted. */
  requestingOrgId?: string;
  credentialId: string;
  purpose: string;
  requestedClaims: string[];
  /** ISO date. The backend validator rejects any other expiry field (finding F-05). */
  expiresAt?: string;
}

/**
 * Multi-citizen dispatch (`POST /api/consents/batch-request`).
 * The backend matches citizens by email and returns one result per recipient;
 * partial success is normal (unknown or already-pending recipients are reported,
 * not retried).
 */
export interface BatchRequestConsentInput {
  citizenEmails: string[];
  requestingOrgId?: string;
  documentTypes?: string[];
  requestedClaims: string[];
  domain?: ConsentDomain;
  purpose: string;
  expiresAt?: string;
}

export interface BatchRequestConsentResult {
  totalDispatched: number;
  totalRequested: number;
  requests: Array<{
    email: string;
    status: 'DISPATCHED' | 'ALREADY_PENDING' | 'NOT_FOUND' | 'ERROR';
    message?: string;
    citizenId?: string;
    citizenName?: string;
    consentId?: string;
  }>;
}

export interface ConsentDecisionInput {
  action: 'APPROVE' | 'DENY';
  approvedClaims?: string[];
  /** ISO datetime. The backend validator accepts `expiresAt` and rejects any other expiry field (finding F-05). */
  expiresAt?: string;
}

export interface VerifyInput {
  credentialId: string;
  consentId?: string;
  verifierOrgId?: string;
}

export interface CreateOrganizationInput {
  name: string;
  code: string;
  domain: OrgDomain;
  registrationRef?: string;
}

export interface DataClient {
  readonly mode: 'mock' | 'live';
  signIn(input: SignInInput): Promise<ApiResponse<SignInResult>>;
  register(input: RegisterInput): Promise<ApiResponse<RegisterResult>>;
  getMe(): Promise<ApiResponse<{ user: AuthUserRecord; memberships: OrganizationMembership[] }>>;

  listCredentials(query?: CredentialQuery): Promise<ApiResponse<PagedResult<CredentialRecord>>>;
  getCredential(id: string): Promise<ApiResponse<CredentialRecord>>;
  issueCredential(input: IssueCredentialInput): Promise<ApiResponse<CredentialRecord>>;
  revokeCredential(id: string, reason: string): Promise<ApiResponse<CredentialRecord>>;

  listConsents(query?: ConsentQuery): Promise<ApiResponse<PagedResult<ConsentRecord>>>;
  getConsent(id: string): Promise<ApiResponse<ConsentRecord>>;
  requestConsent(input: RequestConsentInput): Promise<ApiResponse<ConsentRecord>>;
  /**
   * Multi-recipient dispatch. Optional on the seam so a minimal implementation
   * remains valid; the live and mock clients both provide it.
   */
  requestBatchConsent?(input: BatchRequestConsentInput): Promise<ApiResponse<BatchRequestConsentResult>>;
  respondConsent(id: string, decision: ConsentDecisionInput): Promise<ApiResponse<ConsentRecord>>;
  revokeConsent(id: string): Promise<ApiResponse<ConsentRecord>>;
  accessSharedCredential(input: { consentId: string; credentialId: string; requestingOrgId: string }): Promise<ApiResponse<SharedAccessResult>>;
  verifyCredential(input: VerifyInput): Promise<ApiResponse<VerificationCheck>>;

  listOrganizations(query?: OrganizationQuery): Promise<ApiResponse<PagedResult<OrganizationSummary>>>;
  getOrganization(id: string): Promise<ApiResponse<OrganizationSummary>>;
  createOrganization(input: CreateOrganizationInput): Promise<ApiResponse<OrganizationSummary>>;
  updateOrganizationStatus(
    id: string,
    input: { verificationStatus: OrgVerificationStatus; isIssuer?: boolean; authorizedCredentialTypes?: string[] },
  ): Promise<ApiResponse<OrganizationSummary>>;

  listTrustRegistry(query?: TrustQuery): Promise<ApiResponse<PagedResult<TrustRegistryEntry>>>;
  getTrustEntry(orgIdOrDid: string): Promise<ApiResponse<TrustRegistryEntry>>;
  registerTrustIssuer(input: { organizationId: string; verificationMetadata?: Record<string, unknown> }): Promise<ApiResponse<TrustRegistryEntry>>;
  updateTrustStatus(
    id: string,
    input: { trustStatus: TrustStatus; reason?: string },
  ): Promise<ApiResponse<TrustRegistryEntry>>;

  listCitizens(): Promise<ApiResponse<CitizenSummary[]>>;
  getProfile(): Promise<ApiResponse<ProfileRecord>>;
  updateProfile(input: { fullName?: string; phone?: string }): Promise<ApiResponse<ProfileRecord>>;
  listAuditLogs(query?: AuditQuery): Promise<ApiResponse<PagedResult<AuditLogRecord>>>;
  checkHealth(): Promise<ApiResponse<HealthCheckResponse>>;
  /** Exact totals for the dashboard. Optional so mock/demo mode need not implement it. */
  getDashboardStats?(issuerOrgId?: string): Promise<ApiResponse<DashboardStats>>;
}
