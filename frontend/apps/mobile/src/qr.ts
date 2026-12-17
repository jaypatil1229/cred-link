/** The QR shown by a citizen holds credlink://verify/<one-time secret>. Anything else is not ours. */
export const QR_PREFIX = 'credlink://verify/';

export function parseToken(data: string): string | null {
  const m = data.trim().match(/^credlink:\/\/verify\/([A-Za-z0-9_-]{20,64})$/);
  return m ? m[1] : null;
}
