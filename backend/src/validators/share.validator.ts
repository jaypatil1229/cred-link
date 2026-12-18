import { z } from 'zod';

export const createShareSchema = z
  .object({
    credentialId: z.string().uuid('Invalid credential ID'),
    // Which fields the citizen is willing to show (e.g. ["name", "cgpa"]).
    approvedClaims: z
      .array(z.string().min(1).max(64))
      .min(1, 'Choose at least one field to share')
      .max(50),
  })
  .strict();

// Tokens are 24 random bytes, base64url-encoded (32 characters).
export const redeemShareSchema = z
  .object({
    token: z.string().regex(/^[A-Za-z0-9_-]{20,64}$/, 'This is not a CredLink QR code'),
  })
  .strict();

export type CreateShareInput = z.infer<typeof createShareSchema>;
export type RedeemShareInput = z.infer<typeof redeemShareSchema>;
