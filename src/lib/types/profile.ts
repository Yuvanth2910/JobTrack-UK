/**
 * Profile information belonging to the
 * currently authenticated user.
 */
export interface UserProfile {
  id: string;
  fullName: string;
  firstName: string;
  email: string;
  initials: string;
}
