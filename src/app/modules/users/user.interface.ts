export type TUserRole = "super_admin" | "admin" | "moderator" | "donor";
export type TProfileStatus = "incomplete" | "pending" | "approved" | "rejected";

export interface IDonationHistoryEntry {
  serialNumber?: number;
  date: string;
  note?: string;
  photoUrl?: string;
}

export interface IUser {
  email: string;
  role: TUserRole;
  displayName?: string;
  name?: string;
  photoURL?: string;
  phone?: string;
  bloodGroup?: string;
  sscBatch?: string;
  presentAddress?: string;
  permanentAddress?: string;
  occupation?: string;
  showInBloodBank?: boolean;
  donationCount?: number;
  lastDonationDate?: string;
  donationHistory?: IDonationHistoryEntry[];
  donationReminderOptIn?: boolean;
  eligibilityEmailSentForDate?: string;
  profileStatus?: TProfileStatus;
  profileSubmittedAt?: string;
  status?: string;
  isDeleted?: boolean;
  created_at?: string;
  updated_at?: string;
  last_log_in?: string;
}
