/**
 * Public contract for staff identity lookups. Domains needing to validate a
 * staffProfileId (e.g. Teaching assigning a lecturer) depend on this, never
 * on the staffProfiles table directly.
 */
export const STAFF_CONTRACT = Symbol('STAFF_CONTRACT');

export interface StaffSummary {
  id: string;
  fullName: string;
  status: string;
}

export interface StaffContract {
  getStaffProfileSummary(staffProfileId: string): Promise<StaffSummary | null>;
}
