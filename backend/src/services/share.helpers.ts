import crypto from 'node:crypto';

/** Only a hash of the QR secret is ever stored. */
export const hashToken = (token: string): string => crypto.createHash('sha256').update(token).digest('hex');

/** The field names a citizen may choose from for one credential. */
export function selectableClaimKeys(claims: unknown): string[] {
  const keys = new Set<string>(['name']); // the holder's name is part of every signed credential
  if (Array.isArray(claims)) {
    for (const c of claims) {
      if (c && typeof c === 'object' && typeof (c as { key?: unknown }).key === 'string') {
        keys.add((c as { key: string }).key);
      }
    }
  } else if (claims && typeof claims === 'object') {
    for (const k of Object.keys(claims as Record<string, unknown>)) {
      if (!k.startsWith('_') && k !== 'id' && k !== 'canary') keys.add(k);
    }
  }
  return Array.from(keys);
}

