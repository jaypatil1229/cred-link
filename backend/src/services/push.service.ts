import { supabaseAdmin } from '../config/supabase.js';
import { RegisterPushTokenInput } from '../validators/push.validator.js';

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

export interface PushMessage {
  title: string;
  body: string;
  /** Small, non-sensitive payload the app uses to open the right screen. */
  data?: Record<string, unknown>;
}

export class PushService {
  /**
   * Saves a device token for a user. A token belongs to one physical app
   * install, so if the same token was saved for another user (shared phone,
   * logout/login) it is re-assigned to the current user.
   */
  async registerToken(userId: string, input: RegisterPushTokenInput) {
    const { error } = await supabaseAdmin.from('push_tokens').upsert(
      {
        user_id: userId,
        expo_push_token: input.token,
        platform: input.platform,
        device_name: input.deviceName || null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'expo_push_token' }
    );
    if (error) {
      throw new Error(`Failed to save push token: ${error.message}`);
    }
    return { registered: true };
  }

  /** Removes a device token (called on logout so a signed-out phone gets nothing). */
  async unregisterToken(userId: string, token: string) {
    await supabaseAdmin
      .from('push_tokens')
      .delete()
      .eq('user_id', userId)
      .eq('expo_push_token', token);
    return { unregistered: true };
  }

  /**
   * Sends a push notification to every device of a user.
   * NEVER throws: a failed notification must not break the request that
   * triggered it (for example creating a consent request).
   */
  async notifyUser(userId: string, message: PushMessage): Promise<void> {
    try {
      const { data: rows } = await supabaseAdmin
        .from('push_tokens')
        .select('expo_push_token')
        .eq('user_id', userId);

      const tokens = (rows || []).map((r: { expo_push_token: string }) => r.expo_push_token);
      if (tokens.length === 0) return;

      const response = await fetch(EXPO_PUSH_URL, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(
          tokens.map((to: string) => ({
            to,
            sound: 'default',
            title: message.title,
            body: message.body,
            data: message.data || {},
            channelId: 'consent-requests',
          }))
        ),
      });

      const json = (await response.json().catch(() => null)) as
        | { data?: Array<{ status: string; details?: { error?: string } }> }
        | null;

      // Expo tells us immediately when a token is dead (app uninstalled).
      // Delete those so we stop sending to them.
      const tickets = json?.data || [];
      const deadTokens = tokens.filter(
        (_t: string, i: number) => tickets[i]?.details?.error === 'DeviceNotRegistered'
      );
      if (deadTokens.length > 0) {
        await supabaseAdmin.from('push_tokens').delete().in('expo_push_token', deadTokens);
      }
    } catch (err) {
      console.error('[PushService] Notification failed (ignored):', err);
    }
  }

  /** The one notification type used today: a verifier asked for a citizen's data. */
  async notifyConsentRequest(citizenId: string, orgName: string, consentId: string): Promise<void> {
    await this.notifyUser(citizenId, {
      title: 'New data request',
      body: `${orgName} is asking for your approval. Open CredLink to review.`,
      data: { type: 'consent_request', consentId },
    });
  }
}

export const pushService = new PushService();
