/** Requester QR codes contain only the targeted consent request UUID. */
export const REQUEST_QR_PREFIX = 'credlink://request/';

export function parseRequestId(data: string): string | null {
  const match = data.trim().match(/^credlink:\/\/request\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i);
  return match ? match[1] : null;
}
