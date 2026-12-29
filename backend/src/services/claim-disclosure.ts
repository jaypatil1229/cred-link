export function selectApprovedClaims(
  claims: unknown,
  approved: unknown,
  requested: unknown = ['all'],
): Record<string, unknown> {
  if (!claims || typeof claims !== 'object' || Array.isArray(claims) ||
      !Array.isArray(approved) || !Array.isArray(requested)) {
    return {};
  }

  return Object.fromEntries(Object.entries(claims).filter(([key]) =>
    key !== 'id' && key !== 'all' && key !== 'canary' && key !== 'constructor' &&
    key !== 'prototype' && !key.startsWith('_') &&
    approved.includes(key) && (requested.includes(key) || requested.includes('all')),
  ));
}
