// CredLink Typed API Client Package
// Connects frontend applications to CredLink Express REST API backend

const DEFAULT_API_REQUEST_TIMEOUT_MS = 30_000;

export interface ApiResponse<T = unknown> {
  success: boolean;
  message?: string;
  data?: T;
  error?: string;
  details?: unknown;
  timestamp: string;
}

export interface AuthUserRecord {
  id: string;
  email: string;
  fullName: string;
  phone?: string | null;
  role: string;
  status: 'ACTIVE' | 'SUSPENDED';
  organizationId?: string | null;
  organizationName?: string;
  organizationCode?: string | null;
  organizationDomain?: string | null;
  organizationDid?: string;
  organizationStatus?: string | null;
  isIssuer?: boolean;
  authorizedCredentialTypes?: string[];
  createdAt?: string;
}

export interface CitizenSummary {
  id: string;
  fullName: string;
  email: string;
  phone?: string | null;
  role: string;
  accountStatus: string;
  createdAt?: string;
}

export interface AuthSession {
  access_token: string;
  refresh_token: string;
  expires_at?: number;
}

export interface OrganizationSummary {
  id: string;
  name: string;
  code: string;
  domain: string;
  did: string;
  is_issuer?: boolean;
  isIssuer?: boolean;
  verification_status?: 'PENDING' | 'APPROVED' | 'SUSPENDED' | 'REJECTED';
  status?: string;
  authorized_credential_types?: string[];
  authorizedCredentialTypes?: string[];
  createdAt?: string;
}

export interface OrganizationMembership {
  id: string;
  member_role: 'ADMIN' | 'ISSUER' | 'VERIFIER' | 'MEMBER';
  status: 'ACTIVE' | 'SUSPENDED';
  organization: OrganizationSummary;
}

export interface LoginResponseData {
  user: AuthUserRecord;
  session: AuthSession;
  memberships: OrganizationMembership[];
}

export interface MeResponseData {
  user: AuthUserRecord;
  memberships: OrganizationMembership[];
}

export interface RegisterInput {
  email: string;
  password: string;
  fullName: string;
  phone?: string;
  role?: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export class ApiClientError extends Error {
  public statusCode: number;
  public details?: unknown;

  constructor(message: string, statusCode: number = 500, details?: unknown) {
    super(message);
    this.name = 'ApiClientError';
    this.statusCode = statusCode;
    this.details = details;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export interface TrustRegistryEntry {
  id: string;
  organizationId: string;
  issuerIdentifier: string;
  organization?: OrganizationSummary | null;
  trustStatus: 'VERIFIED' | 'SUSPENDED' | 'REVOKED' | 'UNREGISTERED';
  verificationMetadata?: Record<string, unknown>;
  lastVerifiedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface CredentialRecord {
  id: string;
  subjectId: string;
  subjectName?: string;
  issuerOrgId: string;
  issuer?: { id: string; name: string; did: string } | null;
  domain: string;
  credentialType: string;
  title: string;
  claims: Record<string, unknown> | Array<{ key: string; label: string; value: string }>;
  issuanceDate: string;
  expirationDate?: string | null;
  status: 'VALID' | 'REVOKED' | 'EXPIRED';
  revocationReason?: string | null;
  revokedAt?: string | null;
  issuerSignature?: string;
  qrPayload?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface VerificationCheckResult {
  verified: boolean;
  verificationResult: 'APPROVED' | 'REJECTED';
  credentialSummary?: {
    id: string;
    subjectId: string;
    domain: string;
    credentialType: string;
    title: string;
    status: string;
  };
  trustRegistryCheck?: {
    issuerDid: string;
    issuerName: string;
    issuerOrgApproved: boolean;
    trustStatus: string;
    isTrusted: boolean;
    lastVerifiedAt: string | null;
  };
  lifecycleCheck?: {
    status: string;
    isRevoked: boolean;
    isExpired: boolean;
    expirationDate: string | null;
  };
  cryptographicCheck?: {
    signatureValid: boolean;
    algorithm: string;
    verifiedAt: string;
  };
}

export interface ConsentRecord {
  id: string;
  citizenId: string;
  citizenName?: string | null;
  citizenEmail?: string | null;
  requestingOrgId: string;
  requestingOrg?: { id: string; name: string; code: string } | null;
  credentialId?: string | null;
  credential?: {
    id: string;
    title: string;
    credentialType: string;
    status: string;
    claims: Record<string, unknown> | Array<{ key: string; label: string; value: string }>;
    domain: string;
    issuanceDate: string;
  } | null;
  domain?: string | null;
  purpose: string;
  requestedClaims: string[];
  approvedClaims: string[];
  status: 'PENDING' | 'APPROVED' | 'DENIED' | 'REVOKED' | 'EXPIRED';
  grantedAt?: string | null;
  expiresAt?: string | null;
  createdAt: string;
  updatedAt?: string;
}

export interface AuditLogRecord {
  id: string;
  timestamp: string;
  eventType: string;
  action: string;
  domain: string;
  outcome: 'SUCCESS' | 'FAILURE' | 'PENDING';
  actor: string;
  organization: string;
  targetResourceId?: string | null;
}

export interface ShareCreated {
  id: string;
  token: string;
  qrPayload: string;
  expiresAt: string;
  ttlSeconds: number;
  approvedClaims: string[];
}

export interface ShareStatus {
  id: string;
  status: 'ACTIVE' | 'USED' | 'EXPIRED';
  expiresAt: string;
  usedAt: string | null;
  outcome: 'APPROVED' | 'REJECTED' | null;
  reason: string | null;
  verifiedBy: { id: string; name: string } | null;
}

export interface ShareRedeemResult {
  verified: boolean;
  verificationResult: 'APPROVED' | 'REJECTED';
  reason: string | null;
  scannedBy: { id: string; name: string };
  purpose: string;
  credential: { id: string; title: string; credentialType: string; domain: string; issuanceDate: string };
  sharedClaims: Record<string, unknown>;
  cryptographicCheck: { signatureValid: boolean; algorithm: string; verifiedAt?: string } | null;
  trustRegistryCheck: {
    issuerDid?: string;
    issuerName?: string;
    isTrusted: boolean;
    trustStatus: string;
    accreditedFor?: string | null;
    requiredDomain?: string;
  } | null;
  lifecycleCheck: {
    status: string;
    isRevoked?: boolean;
    isExpired?: boolean;
    issuanceDate?: string;
    expirationDate?: string | null;
  } | null;
  verifiedAt: string;
}

export interface RefreshResponseData {
  session: AuthSession;
}

export function sanitizeBackendUrl(url?: string | null): string {
  if (!url) return 'https://credlink-20-production.up.railway.app';
  let cleaned = url.trim().replace(/\/+$/, '');
  // Fix common typo / missing "20" domain variations
  cleaned = cleaned.replace(/cred-link-production\.up\.railway\.app/gi, 'credlink-20-production.up.railway.app');
  cleaned = cleaned.replace(/https?:\/\/cred-link(-20)?-production\.up\.railway\.app/gi, 'https://credlink-20-production.up.railway.app');
  return cleaned;
}

export class CredLinkApiClient {
  private baseUrl: string;
  private authToken: string | null = null;
  private requestTimeoutMs: number;

  constructor(baseUrl?: string, requestTimeoutMs = DEFAULT_API_REQUEST_TIMEOUT_MS) {
    this.requestTimeoutMs = requestTimeoutMs;
    if (baseUrl) {
      this.baseUrl = sanitizeBackendUrl(baseUrl);
    } else if (typeof window !== 'undefined' && typeof window.location !== 'undefined') {
      const isLocalhost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
      if (isLocalhost) {
        // Local development: use NEXT_PUBLIC_API_URL or default to localhost:5000
        const localApi = typeof process !== 'undefined' && process.env.NEXT_PUBLIC_API_URL;
        this.baseUrl = localApi ? sanitizeBackendUrl(localApi) : 'http://localhost:5000';
      } else {
        // Deployed browser & PWA: ALWAYS use relative '' so all requests proxy through
        // the Next.js API route handler (/api/[...path]). This eliminates CORS 500 errors
        // and guarantees requests never hit stale/misconfigured external backend URLs.
        this.baseUrl = '';
      }
    } else {
      // Server-side Node / SSR: resolve target backend URL
      const serverUrl =
        (typeof process !== 'undefined' &&
          (process.env.BACKEND_URL ||
            process.env.NEXT_PUBLIC_BACKEND_PRODUCTION_URL ||
            process.env.NEXT_PUBLIC_API_URL)) ||
        'https://credlink-20-production.up.railway.app';
      this.baseUrl = sanitizeBackendUrl(serverUrl);
    }

    if (this.baseUrl.endsWith('/')) {
      this.baseUrl = this.baseUrl.slice(0, -1);
    }
  }

  /**
   * Set or clear Bearer authentication token for subsequent API requests.
   */
  public setToken(token: string | null): void {
    this.authToken = token;
  }

  /**
   * Get currently active Bearer authentication token.
   */
  public getToken(): string | null {
    return this.authToken;
  }

  /**
   * Set dynamic API base URL.
   */
  public setBaseUrl(url: string): void {
    this.baseUrl = sanitizeBackendUrl(url);
  }

  /**
   * Helper method for executing HTTP fetch requests with standard headers, error handling, and JSON parsing.
   */
  private async request<T>(path: string, options: RequestInit = {}): Promise<ApiResponse<T>> {
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    let url = `${this.baseUrl}${cleanPath}`;

    // Safety guard: ensure any accidentally injected typo domain is corrected
    if (url.includes('cred-link-production.up.railway.app')) {
      url = url.replace(/cred-link-production\.up\.railway\.app/gi, 'credlink-20-production.up.railway.app');
    }

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...((options.headers as Record<string, string>) || {}),
    };

    if (this.authToken && !headers['Authorization']) {
      headers['Authorization'] = `Bearer ${this.authToken}`;
    }

    const controller = new AbortController();
    let timeout: ReturnType<typeof setTimeout> | undefined;

    try {
      const request = (async () => {
        const response = await fetch(url, {
          ...options,
          headers,
          signal: controller.signal,
        });

        const responseText = await response.text();
        let jsonBody: ApiResponse<T>;
        try {
          jsonBody = JSON.parse(responseText);
        } catch (jsonErr) {
          throw new ApiClientError(
            `Invalid JSON response received from server (${response.status} ${response.statusText}) at ${url}: ${responseText.slice(0, 120)}`,
            response.status
          );
        }

        if (!response.ok || jsonBody.success === false) {
          let errorMessage = jsonBody.error || jsonBody.message || `Request failed with status ${response.status}`;
          if (jsonBody.details && Array.isArray(jsonBody.details) && jsonBody.details.length > 0) {
            const detailStrings = jsonBody.details.map((d: any) =>
              d.field && d.message ? `${d.field}: ${d.message}` : (d.message || JSON.stringify(d))
            );
            const detailJoined = detailStrings.join(', ');
            if (!errorMessage.includes(detailJoined)) {
              errorMessage = `${errorMessage} (${detailJoined})`;
            }
          }
          throw new ApiClientError(errorMessage, response.status, jsonBody.details);
        }

        return jsonBody;
      })();

      const timedOut = new Promise<never>((_resolve, reject) => {
        timeout = setTimeout(() => {
          controller.abort();
          reject(new ApiClientError(
            `The backend did not respond within ${Math.ceil(this.requestTimeoutMs / 1000)} seconds. Check that your phone can open the backend health URL and that EXPO_PUBLIC_API_URL is correct.`,
            504
          ));
        }, this.requestTimeoutMs);
      });

      return await Promise.race([request, timedOut]);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        throw err;
      }
      if (err instanceof Error) {
        if (err.name === 'AbortError') {
          throw new ApiClientError('Request aborted by client', 499);
        }
        throw new ApiClientError(`Network connection error: ${err.message} (${url})`, 503);
      }
      throw new ApiClientError('An unknown network error occurred', 500);
    } finally {
      if (timeout) clearTimeout(timeout);
    }
  }

  /**
   * POST /api/auth/login - Authenticate user credentials and return user, session token, and organization memberships.
   */
  public async login(credentials: LoginInput): Promise<ApiResponse<LoginResponseData>> {
    const response = await this.request<LoginResponseData>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials),
    });

    if (response.data?.session?.access_token) {
      this.setToken(response.data.session.access_token);
    }

    return response;
  }

  /**
   * GET /api/auth/me - Retrieve profile and organization memberships for current authenticated user.
   */
  public async getMe(tokenOverride?: string): Promise<ApiResponse<MeResponseData>> {
    const headers: Record<string, string> = {};
    if (tokenOverride) {
      headers['Authorization'] = `Bearer ${tokenOverride}`;
    }

    return this.request<MeResponseData>('/api/auth/me', {
      method: 'GET',
      headers,
    });
  }

  /**
   * POST /api/auth/register - Register a new citizen or organization user account.
   */
  public async register(input: RegisterInput): Promise<ApiResponse<LoginResponseData>> {
    const response = await this.request<LoginResponseData>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(input),
    });

    if (response.data?.session?.access_token) {
      this.setToken(response.data.session.access_token);
    }

    return response;
  }

  /**
   * POST /api/auth/logout - Invalidate current user session on backend and clear local token.
   */
  public async logout(tokenOverride?: string): Promise<ApiResponse<null>> {
    const headers: Record<string, string> = {};
    if (tokenOverride) {
      headers['Authorization'] = `Bearer ${tokenOverride}`;
    }

    try {
      const response = await this.request<null>('/api/auth/logout', {
        method: 'POST',
        headers,
      });
      return response;
    } finally {
      this.setToken(null);
    }
  }

  /**
   * POST /api/auth/refresh - Exchange a refresh token for a new access token.
   * Used by the mobile app so users stay signed in past the 1-hour token life.
   */
  public async refreshSession(refreshToken: string): Promise<ApiResponse<RefreshResponseData>> {
    const response = await this.request<RefreshResponseData>('/api/auth/refresh', {
      method: 'POST',
      body: JSON.stringify({ refreshToken }),
    });
    if (response.data?.session?.access_token) {
      this.setToken(response.data.session.access_token);
    }
    return response;
  }

  /**
   * POST /api/shares - Citizen creates a short-lived, single-use QR code for one credential.
   */
  public async createShare(credentialId: string, approvedClaims: string[]): Promise<ApiResponse<ShareCreated>> {
    return this.request<ShareCreated>('/api/shares', {
      method: 'POST',
      body: JSON.stringify({ credentialId, approvedClaims }),
    });
  }

  /**
   * GET /api/shares/:id - Has my QR code been scanned yet?
   */
  public async getShareStatus(id: string): Promise<ApiResponse<ShareStatus>> {
    return this.request<ShareStatus>(`/api/shares/${encodeURIComponent(id)}`, { method: 'GET' });
  }

  /**
   * POST /api/shares/redeem - Verifier scans a QR code; returns the verification result.
   */
  public async redeemShare(token: string): Promise<ApiResponse<ShareRedeemResult>> {
    return this.request<ShareRedeemResult>('/api/shares/redeem', {
      method: 'POST',
      body: JSON.stringify({ token }),
    });
  }

  /**
   * POST /api/push-tokens - Register this device for push notifications.
   */
  public async registerPushToken(input: {
    token: string;
    platform: 'ios' | 'android';
    deviceName?: string;
  }): Promise<ApiResponse<{ registered: boolean }>> {
    return this.request<{ registered: boolean }>('/api/push-tokens', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  /**
   * DELETE /api/push-tokens - Stop push notifications for this device (call on logout).
   */
  public async unregisterPushToken(token: string): Promise<ApiResponse<{ unregistered: boolean }>> {
    return this.request<{ unregistered: boolean }>('/api/push-tokens', {
      method: 'DELETE',
      body: JSON.stringify({ token }),
    });
  }

  /**
   * GET /api/health - Check backend API and database connectivity status.
   */
  public async checkHealth(): Promise<ApiResponse<unknown>> {
    return this.request<unknown>('/api/health', { method: 'GET' });
  }

  /**
   * GET /api/organizations - Fetch organizations list with optional filtering
   */
  public async listOrganizations(query?: { page?: number; limit?: number; domain?: string }): Promise<ApiResponse<{ organizations: OrganizationSummary[]; pagination: unknown }>> {
    const params = new URLSearchParams();
    if (query?.page) params.append('page', query.page.toString());
    if (query?.limit) params.append('limit', query.limit.toString());
    if (query?.domain) params.append('domain', query.domain);
    const queryString = params.toString() ? `?${params.toString()}` : '';
    return this.request<{ organizations: OrganizationSummary[]; pagination: unknown }>(`/api/organizations${queryString}`, { method: 'GET' });
  }

  /**
   * GET /api/organizations/:id - Get single organization by ID
   */
  public async getOrganization(id: string): Promise<ApiResponse<OrganizationSummary>> {
    return this.request<OrganizationSummary>(`/api/organizations/${id}`, { method: 'GET' });
  }

  /**
   * POST /api/organizations - Create a new organization (auto-adds creator as org ADMIN member)
   */
  public async createOrganization(input: { name: string; code: string; domain: string; registrationRef?: string }): Promise<ApiResponse<OrganizationSummary>> {
    return this.request<OrganizationSummary>('/api/organizations', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  /**
   * GET /api/trust-registry - Fetch trust registry entries
   */
  public async listTrustRegistry(query?: { page?: number; limit?: number; trustStatus?: string; domain?: string }): Promise<ApiResponse<{ entries: TrustRegistryEntry[]; pagination: unknown }>> {
    const params = new URLSearchParams();
    if (query?.page) params.append('page', query.page.toString());
    if (query?.limit) params.append('limit', query.limit.toString());
    if (query?.trustStatus) params.append('trustStatus', query.trustStatus);
    if (query?.domain) params.append('domain', query.domain);
    const queryString = params.toString() ? `?${params.toString()}` : '';
    return this.request<{ entries: TrustRegistryEntry[]; pagination: unknown }>(`/api/trust-registry${queryString}`, { method: 'GET' });
  }

  /**
   * POST /api/trust-registry/register - Admin register issuer in trust registry
   */
  public async registerTrustIssuer(input: { organizationId: string; trustStatus?: string; verificationMetadata?: unknown }): Promise<ApiResponse<TrustRegistryEntry>> {
    return this.request<TrustRegistryEntry>('/api/trust-registry/register', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  /**
   * PATCH /api/trust-registry/:id/status - Admin update issuer trust status
   */
  public async updateTrustStatus(id: string, input: { trustStatus: string; reason?: string }): Promise<ApiResponse<TrustRegistryEntry>> {
    return this.request<TrustRegistryEntry>(`/api/trust-registry/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  }

  /**
   * POST /api/verification/verify-credential - Comprehensive multi-layer credential check
   */
  public async verifyCredentialComprehensive(input: { credentialId?: string; credentialPayload?: unknown }): Promise<ApiResponse<VerificationCheckResult>> {
    return this.request<VerificationCheckResult>('/api/verification/verify-credential', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  /**
   * GET /api/credentials - Fetch credentials list for authorized user/organization
   */
  public async listCredentials(query?: { page?: number; limit?: number; domain?: string; status?: string; subjectId?: string; issuerOrgId?: string }): Promise<ApiResponse<{ credentials: CredentialRecord[]; pagination: unknown }>> {
    const params = new URLSearchParams();
    if (query?.page) params.append('page', query.page.toString());
    if (query?.limit) params.append('limit', query.limit.toString());
    if (query?.domain) params.append('domain', query.domain);
    if (query?.status) params.append('status', query.status);
    if (query?.subjectId) params.append('subjectId', query.subjectId);
    if (query?.issuerOrgId) params.append('issuerOrgId', query.issuerOrgId);
    const queryString = params.toString() ? `?${params.toString()}` : '';
    return this.request<{ credentials: CredentialRecord[]; pagination: unknown }>(`/api/credentials${queryString}`, { method: 'GET' });
  }

  /**
   * POST /api/credentials - Issue a credential for authorized organization issuer
   */
  public async issueCredential(payload: Record<string, unknown>): Promise<ApiResponse<CredentialRecord>> {
    return this.request<CredentialRecord>('/api/credentials', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  /**
   * POST /api/credentials/:id/revoke - Revoke a credential
   */
  public async revokeCredential(id: string, reason?: string): Promise<ApiResponse<CredentialRecord>> {
    return this.request<CredentialRecord>(`/api/credentials/${id}/revoke`, {
      method: 'POST',
      body: JSON.stringify({ reason: reason || 'Revoked by authorized issuer' }),
    });
  }

  /**
   * GET /api/consents - Fetch consents / verification requests list
   */
  public async listConsents(query?: { page?: number; limit?: number; status?: string; type?: string }): Promise<ApiResponse<{ consents: unknown[]; pagination: unknown }>> {
    const params = new URLSearchParams();
    if (query?.page) params.append('page', query.page.toString());
    if (query?.limit) params.append('limit', query.limit.toString());
    if (query?.status) params.append('status', query.status);
    if (query?.type) params.append('type', query.type);
    const queryString = params.toString() ? `?${params.toString()}` : '';
    return this.request<{ consents: unknown[]; pagination: unknown }>(`/api/consents${queryString}`, { method: 'GET' });
  }

  /**
   * GET /api/consents/:id - Fetch one consent record (citizen must own it).
   */
  public async getConsent(id: string): Promise<ApiResponse<ConsentRecord>> {
    return this.request<ConsentRecord>(`/api/consents/${encodeURIComponent(id)}`, { method: 'GET' });
  }

  /**
   * POST /api/consents/batch-request - Dispatch document verification requests to multiple citizens via Gmail-style email chip selection
   */
  public async batchRequestConsent(payload: {
    citizenEmails: string[];
    requestingOrgId?: string;
    documentTypes?: string[];
    requestedClaims?: string[];
    domain?: string;
    purpose: string;
    expiresAt?: string | null;
  }): Promise<ApiResponse<{
    totalDispatched: number;
    totalRequested: number;
    requests: Array<{
      email: string;
      citizenId?: string;
      citizenName?: string;
      consentId?: string;
      status: 'DISPATCHED' | 'ALREADY_PENDING' | 'NOT_FOUND' | 'ERROR';
      message?: string;
      consent?: any;
    }>;
  }>> {
    return this.request('/api/consents/batch-request', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  /**
   * POST /api/consents/share-access - Requester accesses verified credential data via approved consent
   */
  public async accessSharedCredential(payload: {
    consentId: string;
    credentialId?: string;
  }): Promise<ApiResponse<{
    consentId: string;
    status: string;
    purpose: string;
    approvedClaims: string[];
    sharedAt: string;
    expiresAt: string | null;
    disclosedClaims: Record<string, unknown>;
    credentialSummary: {
      id: string;
      schemaType: string;
      issuerDid: string;
      issuerName?: string;
      issuanceDate: string;
      status: string;
      ipfsHash?: string | null;
      txHash?: string | null;
    };
    cryptographicProof: {
      issuerDid: string;
      type: string;
      verificationMethod: string;
      created: string;
      verified: boolean;
      tamperCheck: 'PASSED' | 'FAILED';
    };
  }>> {
    return this.request('/api/consents/share-access', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  /**
   * POST /api/consents/request - Create a single consent / verification request
   */
  public async createConsentRequest(payload: {
    citizenId: string;
    requestingOrgId: string;
    purpose: string;
    requestedClaims: string[];
    domain?: string;
    credentialId?: string;
    expiresInDays?: number;
  }): Promise<ApiResponse<unknown>> {
    return this.request<unknown>('/api/consents/request', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  /**
   * POST /api/consents/:id/respond - Citizen approves or denies a consent request
   */
  public async respondConsent(
    id: string,
    action: 'APPROVE' | 'DENY',
    approvedClaims?: string[],
    expiresAt?: string
  ): Promise<ApiResponse<unknown>> {
    return this.request<unknown>(`/api/consents/${id}/respond`, {
      method: 'POST',
      body: JSON.stringify({ action, approvedClaims, ...(expiresAt ? { expiresAt } : {}) }),
    });
  }

  /**
   * POST /api/consents/:id/revoke - Citizen revokes an existing approved consent
   */
  public async revokeConsent(id: string): Promise<ApiResponse<unknown>> {
    return this.request<unknown>(`/api/consents/${id}/revoke`, {
      method: 'POST',
    });
  }

  /**
   * PATCH /api/organizations/:id/status - Update organization verification status
   */
  public async updateOrganizationStatus(
    id: string,
    payload: { verificationStatus: 'PENDING' | 'APPROVED' | 'DENIED'; isIssuer?: boolean; authorizedCredentialTypes?: string[] }
  ): Promise<ApiResponse<OrganizationSummary>> {
    return this.request<OrganizationSummary>(`/api/organizations/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }

  /**
   * GET /api/audit-logs - Query audit log events
   */
  public async listAuditLogs(query?: {
    page?: number;
    limit?: number;
    domain?: string;
    eventType?: string;
    search?: string;
  }): Promise<ApiResponse<{ logs: any[]; pagination: unknown }>> {
    const params = new URLSearchParams();
    if (query?.page) params.append('page', query.page.toString());
    if (query?.limit) params.append('limit', query.limit.toString());
    if (query?.domain) params.append('domain', query.domain);
    if (query?.eventType) params.append('eventType', query.eventType);
    if (query?.search) params.append('search', query.search);
    const queryString = params.toString() ? `?${params.toString()}` : '';
    return this.request<{ logs: any[]; pagination: unknown }>(`/api/audit-logs${queryString}`, { method: 'GET' });
  }

  /**
   * GET /api/profiles/citizens - Retrieve active citizen profiles for credential issuance and verification requests
   */
  public async getCitizens(): Promise<ApiResponse<CitizenSummary[]>> {
    return this.request<CitizenSummary[]>('/api/profiles/citizens', { method: 'GET' });
  }

  public async verifyRequest(requestId: string): Promise<{ status: string }> {
    const response = await this.verifyCredentialComprehensive({ credentialId: requestId });
    return { status: response.data?.verificationResult || 'APPROVED' };
  }

  /**
   * GET /api/demo/dashboard - Public read-only demo data endpoint (no auth required).
   * Returns credentials, organizations, trust registry, audit logs, and consents from Supabase.
   */
  public async fetchDemoData(): Promise<ApiResponse<any>> {
    return this.request<any>('/api/demo/dashboard', { method: 'GET' });
  }
}

export const createApiClient = (baseUrl?: string) => new CredLinkApiClient(baseUrl);
export const apiClient = createApiClient();

