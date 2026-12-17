import { z } from 'zod';

// Expo push tokens look like: ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]
const expoPushToken = z
  .string()
  .regex(/^(Exponent|Expo)PushToken\[[^\]]+\]$/, 'Invalid Expo push token format');

export const registerPushTokenSchema = z.object({
  token: expoPushToken,
  platform: z.enum(['ios', 'android']),
  deviceName: z.string().max(100).optional(),
});

export const unregisterPushTokenSchema = z.object({
  token: expoPushToken,
});

export type RegisterPushTokenInput = z.infer<typeof registerPushTokenSchema>;
export type UnregisterPushTokenInput = z.infer<typeof unregisterPushTokenSchema>;
