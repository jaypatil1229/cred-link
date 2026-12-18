import type { ToneKey } from './theme';

/** Small helpers that turn raw backend data into friendly text. Wording matches the web portal. */

const DATE_TIME = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
const DATE_ONLY = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

export function formatDateTime(value?: string | null): string {
  if (!value) return 'Not recorded';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? 'Not recorded' : DATE_TIME.format(d);
}

export function formatDate(value?: string | null): string {
  if (!value) return 'No expiry';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? 'No expiry' : DATE_ONLY.format(d);
}

export function formatRelative(value?: string | null): string {
  if (!value) return 'Not recorded';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return 'Not recorded';
  const diff = d.getTime() - Date.now();
  const past = diff < 0;
  const abs = Math.abs(diff);
  const minutes = Math.round(abs / 60_000);
  const hours = Math.round(abs / 3_600_000);
  const days = Math.round(abs / 86_400_000);
  let phrase: string;
  if (minutes < 2) return 'Just now';
  if (minutes < 60) phrase = `${minutes} minutes`;
  else if (hours < 24) phrase = `${hours} ${hours === 1 ? 'hour' : 'hours'}`;
  else if (days < 31) phrase = `${days} ${days === 1 ? 'day' : 'days'}`;
  else {
    const months = Math.round(days / 30);
    phrase = months < 12 ? `${months} ${months === 1 ? 'month' : 'months'}` : `${Math.round(days / 365)} years`;
  }
  return past ? `${phrase} ago` : `In ${phrase}`;
}

/** Long identifiers: legible head and tail. */
export function truncateId(value?: string | null, head = 8, tail = 4): string {
  if (!value) return 'Not assigned';
  if (value.length <= head + tail + 1) return value;
  return `${value.slice(0, head)}\u2026${value.slice(-tail)}`;
}

/** "dateOfBirth" / "date_of_birth" -> "Date of birth" */
export function prettyKey(key: string): string {
  const spaced = key
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .trim()
    .toLowerCase();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

export interface ClaimEntry {
  key: string;
  label: string;
  value: string;
}

/** Credential claims come as an object ({cgpa: "8.9"}) or a list ([{key,label,value}]). Normalise both. */
export function claimsToEntries(claims: unknown): ClaimEntry[] {
  if (!claims) return [];
  if (Array.isArray(claims)) {
    return claims
      .filter((c): c is { key: string; label?: string; value: unknown } => !!c && typeof c === 'object' && 'key' in c)
      .map((c) => ({ key: c.key, label: c.label || prettyKey(c.key), value: String(c.value ?? '') }));
  }
  if (typeof claims === 'object') {
    return Object.entries(claims as Record<string, unknown>)
      // Internal fields the backend stores next to the real claims.
      .filter(([k]) => !k.startsWith('_') && k !== 'id' && k !== 'canary')
      .map(([k, v]) => ({
        key: k,
        label: prettyKey(k),
        value: typeof v === 'object' && v !== null ? JSON.stringify(v) : String(v ?? ''),
      }));
  }
  return [];
}

/** Picks a display value for a claim key from a (possibly different shaped) record of values. */
export function entriesFromRecord(values: Record<string, unknown>): ClaimEntry[] {
  return claimsToEntries(values);
}

/* ---- status wording and tones (identical to the web portal) ---- */

export const credentialStatusTone: Record<string, ToneKey> = { VALID: 'positive', REVOKED: 'danger', EXPIRED: 'warning' };
export const credentialStatusLabel: Record<string, string> = { VALID: 'Active', REVOKED: 'Revoked', EXPIRED: 'Expired' };

export const consentStatusTone: Record<string, ToneKey> = { PENDING: 'warning', APPROVED: 'positive', DENIED: 'neutral', REVOKED: 'danger', EXPIRED: 'neutral' };
export const consentStatusLabel: Record<string, string> = {
  PENDING: 'Awaiting decision',
  APPROVED: 'Shared',
  DENIED: 'Declined',
  REVOKED: 'Withdrawn',
  EXPIRED: 'No longer usable',
};

const EVENT_LABELS: Record<string, string> = {
  CREDENTIAL_ISSUED: 'Credential issued',
  CREDENTIAL_REVOKED: 'Credential revoked',
  VERIFICATION_REQUESTED: 'Verification attempted',
  VERIFICATION_APPROVED: 'Credential verified',
  CONSENT_GRANTED: 'Sharing approved',
  CONSENT_REVOKED: 'Approval withdrawn',
  CONSENT_REQUESTED: 'Data requested',
  ORGANIZATION_STATUS_CHANGED: 'Organization updated',
};

export function eventLabel(eventType: string): string {
  return EVENT_LABELS[eventType] ?? prettyKey(eventType);
}

export function institutionKind(domain?: string | null): string {
  switch (domain) {
    case 'education':
      return 'Educational institution';
    case 'employment':
      return 'Employer';
    case 'finance':
      return 'Financial institution';
    case 'healthcare':
      return 'Healthcare provider';
    default:
      return 'Issuing organization';
  }
}

export function isStaff(user: { role?: string; organizationId?: string | null } | null | undefined): boolean {
  return !!user && user.role !== 'CITIZEN' && !!user.organizationId;
}

