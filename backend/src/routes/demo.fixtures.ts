/**
 * Synthetic fixtures for the public demo endpoint.
 *
 * GET /api/demo/dashboard is unauthenticated, so it must never read application
 * tables or expose real records. Every identifier here is prefixed `demo-`, all
 * names are fictional, and there are no emails, phone numbers, issuer signatures
 * or audit metadata from the real system. The response shape mirrors what the
 * legacy demo dashboard mapper expects.
 */

const DEMO_CREATED_AT = '2026-01-12T09:00:00.000Z';

const demoIssuer = (id: string, name: string, domain: string, did: string) => ({
  id,
  name,
  code: `${domain.toUpperCase()}-DEMO`,
  domain,
  did,
  is_issuer: true,
  isIssuer: true,
  verification_status: 'APPROVED',
  status: 'APPROVED',
  authorized_credential_types: ['Demo Credential'],
  authorizedCredentialTypes: ['Demo Credential'],
  createdAt: DEMO_CREATED_AT,
});

const organizations = [
  demoIssuer('demo-org-college', 'Demo Institute of Technology', 'college', 'did:demo:issuer:college'),
  demoIssuer('demo-org-hospital', 'Demo General Hospital', 'hospital', 'did:demo:issuer:hospital'),
  demoIssuer('demo-org-bank', 'Demo Community Bank', 'bank', 'did:demo:issuer:bank'),
  demoIssuer('demo-org-employer', 'Demo Software Company', 'employer', 'did:demo:issuer:employer'),
];

const demoCredential = (
  id: string,
  subjectId: string,
  subjectName: string,
  issuerOrgId: string,
  domain: string,
  credentialType: string,
  title: string,
  claims: Record<string, string>,
  status: 'VALID' | 'REVOKED' | 'EXPIRED',
  issuanceDate: string,
  expirationDate: string | null,
) => ({
  id,
  subjectId,
  subjectName,
  issuerOrgId,
  issuer: {
    id: issuerOrgId,
    name: organizations.find((org) => org.id === issuerOrgId)?.name ?? 'Demo Issuer',
    did: organizations.find((org) => org.id === issuerOrgId)?.did ?? 'did:demo:issuer:unknown',
  },
  domain,
  credentialType,
  title,
  claims,
  issuanceDate,
  expirationDate,
  status,
  qrPayload: `credlink:demo:${id}`,
  createdAt: issuanceDate,
  updatedAt: issuanceDate,
});

const credentials = [
  demoCredential(
    'demo-cred-001',
    'demo-citizen-001',
    'Asha Verma',
    'demo-org-college',
    'education',
    'Bachelor of Technology',
    'Bachelor of Technology in Computer Science',
    { programme: 'B.Tech Computer Science', graduationYear: '2024', cgpa: '8.7' },
    'VALID',
    '2024-06-20T10:00:00.000Z',
    null,
  ),
  demoCredential(
    'demo-cred-002',
    'demo-citizen-002',
    'Ravi Kumar',
    'demo-org-hospital',
    'healthcare',
    'Immunisation Record',
    'Immunisation Record',
    { vaccine: 'MMR', doses: '2', administeredOn: '2025-03-14' },
    'VALID',
    '2025-03-14T12:30:00.000Z',
    '2030-03-14T12:30:00.000Z',
  ),
  demoCredential(
    'demo-cred-003',
    'demo-citizen-003',
    'Meera Nair',
    'demo-org-bank',
    'finance',
    'Income Verification',
    'Income Verification Statement',
    { statementPeriod: 'FY2025', standing: 'Verified' },
    'VALID',
    '2025-08-01T08:15:00.000Z',
    '2026-08-01T08:15:00.000Z',
  ),
  demoCredential(
    'demo-cred-004',
    'demo-citizen-001',
    'Asha Verma',
    'demo-org-employer',
    'employment',
    'Employment Verification',
    'Employment Verification Letter',
    { jobTitle: 'Software Engineer', employmentType: 'Full-time', startDate: '2025-01-06' },
    'VALID',
    '2025-01-06T09:00:00.000Z',
    null,
  ),
  demoCredential(
    'demo-cred-005',
    'demo-citizen-004',
    'Daniel Roy',
    'demo-org-college',
    'education',
    'Library Clearance',
    'Library Clearance Certificate',
    { clearance: 'Outstanding items returned' },
    'REVOKED',
    '2023-02-11T11:00:00.000Z',
    null,
  ),
  demoCredential(
    'demo-cred-006',
    'demo-citizen-002',
    'Ravi Kumar',
    'demo-org-bank',
    'finance',
    'Account Statement Attestation',
    'Account Statement Attestation',
    { period: 'Q1 2024', accountType: 'Savings' },
    'EXPIRED',
    '2024-04-02T07:45:00.000Z',
    '2025-04-02T07:45:00.000Z',
  ),
];

const trustEntries = organizations.map((org, index) => ({
  id: `demo-trust-00${index + 1}`,
  organizationId: org.id,
  issuerIdentifier: org.did,
  organization: org,
  trustStatus: 'VERIFIED',
  verificationMetadata: {
    accreditedFor:
      org.domain === 'college'
        ? 'education'
        : org.domain === 'hospital'
          ? 'healthcare'
          : org.domain === 'bank'
            ? 'finance'
            : 'employment',
  },
  lastVerifiedAt: '2026-06-01T00:00:00.000Z',
  createdAt: DEMO_CREATED_AT,
  updatedAt: DEMO_CREATED_AT,
}));

const consents = [
  {
    id: 'demo-consent-001',
    citizenId: 'demo-citizen-001',
    requestingOrgId: 'demo-org-bank',
    domain: 'finance',
    purpose: 'Demonstration: income verification for a fictional applicant',
    requestedClaims: ['statementPeriod', 'standing'],
    approvedClaims: ['standing'],
    status: 'APPROVED',
    expiresAt: '2027-01-01T00:00:00.000Z',
    createdAt: '2026-02-03T10:00:00.000Z',
  },
  {
    id: 'demo-consent-002',
    citizenId: 'demo-citizen-002',
    requestingOrgId: 'demo-org-employer',
    domain: 'employment',
    purpose: 'Demonstration: background check for a fictional role',
    requestedClaims: ['jobTitle', 'employmentType'],
    approvedClaims: [],
    status: 'PENDING',
    expiresAt: null,
    createdAt: '2026-02-04T11:30:00.000Z',
  },
  {
    id: 'demo-consent-003',
    citizenId: 'demo-citizen-003',
    requestingOrgId: 'demo-org-college',
    domain: 'education',
    purpose: 'Demonstration: admission review for a fictional programme',
    requestedClaims: ['programme'],
    approvedClaims: [],
    status: 'REVOKED',
    expiresAt: null,
    createdAt: '2026-02-05T13:15:00.000Z',
  },
];

const auditLogs = [
  {
    id: 'demo-audit-001',
    userId: 'demo-user-001',
    userName: 'Demo Issuer',
    eventType: 'CREDENTIAL_ISSUED',
    targetResourceType: 'credential',
    targetResourceId: 'demo-cred-001',
    domain: 'education',
    metadata: {},
    ipAddress: null,
    createdAt: '2026-02-06T09:05:00.000Z',
  },
  {
    id: 'demo-audit-002',
    userId: 'demo-user-002',
    userName: 'Demo Citizen',
    eventType: 'CONSENT_GRANTED',
    targetResourceType: 'consent',
    targetResourceId: 'demo-consent-001',
    domain: 'finance',
    metadata: {},
    ipAddress: null,
    createdAt: '2026-02-06T09:10:00.000Z',
  },
  {
    id: 'demo-audit-003',
    userId: 'demo-user-003',
    userName: 'Demo Verifier',
    eventType: 'VERIFICATION_APPROVED',
    targetResourceType: 'credential',
    targetResourceId: 'demo-cred-002',
    domain: 'healthcare',
    metadata: {},
    ipAddress: null,
    createdAt: '2026-02-06T09:15:00.000Z',
  },
  {
    id: 'demo-audit-004',
    userId: 'demo-user-001',
    userName: 'Demo Issuer',
    eventType: 'CREDENTIAL_REVOKED',
    targetResourceType: 'credential',
    targetResourceId: 'demo-cred-005',
    domain: 'education',
    metadata: {},
    ipAddress: null,
    createdAt: '2026-02-06T09:20:00.000Z',
  },
  {
    id: 'demo-audit-005',
    userId: 'demo-user-004',
    userName: 'Demo Administrator',
    eventType: 'ORGANIZATION_STATUS_CHANGED',
    targetResourceType: 'organization',
    targetResourceId: 'demo-org-bank',
    domain: null,
    metadata: {},
    ipAddress: null,
    createdAt: '2026-02-06T09:25:00.000Z',
  },
];

export function demoDashboardData() {
  return {
    credentials,
    organizations,
    trustEntries,
    auditLogs,
    consents,
    stats: {
      totalCredentials: credentials.length,
      validCredentials: credentials.filter((credential) => credential.status === 'VALID').length,
      revokedCredentials: credentials.filter((credential) => credential.status === 'REVOKED').length,
      totalOrganizations: organizations.length,
      trustedIssuers: trustEntries.filter((entry) => entry.trustStatus === 'VERIFIED').length,
      totalAuditLogs: auditLogs.length,
      pendingConsents: consents.filter((consent) => consent.status === 'PENDING').length,
    },
  };
}
