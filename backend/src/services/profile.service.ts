import { supabaseAdmin } from '../config/supabase.js';
import { UpdateProfileInput } from '../validators/profile.validator.js';
import { AppError } from '../types/index.js';

export class ProfileService {
  /**
   * Retrieves profile details for the authenticated user ID.
   */
  async getProfile(userId: string) {
    const { data: profile, error } = await supabaseAdmin
      .from('profiles')
      .select('id, full_name, email, phone, role, account_status, created_at, updated_at')
      .eq('id', userId)
      .single();

    if (error || !profile) {
      throw new AppError('Profile not found', 404);
    }

    return {
      id: profile.id,
      fullName: profile.full_name,
      email: profile.email,
      phone: profile.phone,
      role: profile.role,
      accountStatus: profile.account_status,
      createdAt: profile.created_at,
      updatedAt: profile.updated_at,
    };
  }

  /**
   * Updates allowed profile fields for the authenticated user ID.
   */
  async updateProfile(userId: string, input: UpdateProfileInput) {
    const updatePayload: Record<string, any> = {};

    if (input.fullName !== undefined) {
      updatePayload.full_name = input.fullName;
    }
    if (input.phone !== undefined) {
      updatePayload.phone = input.phone;
    }

    if (Object.keys(updatePayload).length === 0) {
      throw new AppError('No valid profile fields provided for update', 400);
    }

    const { data: updatedProfile, error } = await supabaseAdmin
      .from('profiles')
      .update(updatePayload)
      .eq('id', userId)
      .select('id, full_name, email, phone, role, account_status, created_at, updated_at')
      .single();

    if (error || !updatedProfile) {
      throw new AppError('Failed to update profile details', 500);
    }

    return {
      id: updatedProfile.id,
      fullName: updatedProfile.full_name,
      email: updatedProfile.email,
      phone: updatedProfile.phone,
      role: updatedProfile.role,
      accountStatus: updatedProfile.account_status,
      createdAt: updatedProfile.created_at,
      updatedAt: updatedProfile.updated_at,
    };
  }

  /**
   * Retrieves citizen profiles for subject selection, scoped to the caller's
   * legitimate workflow instead of exposing the whole directory:
   * - Network admins see every active citizen.
   * - Active institution members (issuers and verifiers) see active citizens,
   *   which issuance and consent-request screens need.
   * - Citizens and unaffiliated accounts only see themselves.
   * Contact details (phone) are never part of the directory projection.
   */
  async listCitizens(actor: { id: string; role: string; organizationId?: string | null }) {
    let query = supabaseAdmin
      .from('profiles')
      .select('id, full_name, email, role, account_status, created_at')
      .eq('role', 'CITIZEN')
      .eq('account_status', 'ACTIVE');

    let canBrowse = actor.role === 'ADMIN';
    if (['COLLEGE', 'BANK', 'HOSPITAL', 'EMPLOYER'].includes(actor.role) && actor.organizationId) {
      const { data: organization } = await supabaseAdmin.from('organizations')
        .select('id')
        .eq('id', actor.organizationId)
        .eq('verification_status', 'APPROVED')
        .maybeSingle();
      canBrowse = Boolean(organization);
    }
    if (!canBrowse) {
      query = query.eq('id', actor.id);
    }

    const { data: citizens, error } = await query.order('full_name', { ascending: true });

    if (error) {
      console.error('[ProfileService] List citizens error:', error);
      throw new AppError('Failed to fetch citizen profiles', 500);
    }

    return (citizens || []).map((c) => ({
      id: c.id,
      fullName: c.full_name,
      email: c.email,
      phone: null,
      role: c.role,
      accountStatus: c.account_status,
      createdAt: c.created_at,
    }));
  }
}

export const profileService = new ProfileService();
