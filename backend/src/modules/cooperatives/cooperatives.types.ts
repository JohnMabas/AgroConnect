export type CooperativeVerificationStatus =
  | "pending"
  | "under_review"
  | "more_info_required"
  | "resubmitted"
  | "approved"
  | "rejected"
  | "suspended"
  | "deactivated";

export type MembershipStatus = "pending" | "active" | "rejected" | "suspended" | "left";
export type MembershipRole = "member" | "coordinator";
export type AgentAssignmentStatus = "active" | "deactivated";

export interface CooperativeData {
  id: string;
  registered_by_user_id: string;
  cooperative_name: string;
  trading_name: string | null;
  registration_number: string | null;
  cooperative_type: string | null;
  description: string | null;
  member_count: number | null;
  main_activities: string[] | null;
  main_produce: string[] | null;
  country: string | null;
  state_or_region: string | null;
  local_government_area: string | null;
  community: string | null;
  address: string | null;
  postal_address: string | null;
  contact_person_name: string | null;
  contact_phone: string | null;
  contact_email: string | null;
  alt_contact_phone: string | null;
  website: string | null;
  representative_name: string | null;
  representative_position: string | null;
  representative_phone: string | null;
  representative_email: string | null;
  logo_url: string | null;
  date_of_registration: string | null;
  application_reference: string | null;
  submitted_at: Date | null;
  verification_status: CooperativeVerificationStatus;
  approval_notes: string | null;
  approved_by_user_id: string | null;
  approved_at: Date | null;
  additional_info_request: string | null;
  additional_info_requested_at: Date | null;
  additional_info_requested_by: string | null;
  resubmitted_at: Date | null;
  suspension_reason: string | null;
  suspended_at: Date | null;
  suspended_by_user_id: string | null;
  reactivated_at: Date | null;
  reactivated_by_user_id: string | null;
  reactivation_reason: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface CooperativeReviewHistoryData {
  id: string;
  cooperative_id: string;
  actor_user_id: string | null;
  action: string;
  previous_status: string | null;
  new_status: string;
  notes: string | null;
  created_at: Date;
}

export interface CooperativeDocumentData {
  id: string;
  verification_id: string;
  document_type: string;
  original_file_name: string;
  mime_type: string;
  file_size_bytes: number;
  checksum_sha256: string | null;
  created_at: Date;
}

export interface MembershipData {
  id: string;
  cooperative_id: string;
  farmer_user_id: string;
  membership_number: string | null;
  membership_role: MembershipRole;
  status: MembershipStatus;
  joined_at: Date | null;
  approved_by_user_id: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface AgentAssignmentData {
  id: string;
  cooperative_id: string;
  agent_user_id: string;
  assigned_by_user_id: string;
  status: AgentAssignmentStatus;
  assigned_at: Date;
  created_at: Date;
  updated_at: Date;
}
