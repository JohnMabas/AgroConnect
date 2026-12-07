import { z } from "zod";

// ─── Cooperative schemas ──────────────────────────────────────────────────────

export const CreateCooperativeSchema = z.object({
  cooperative_name: z
    .string()
    .trim()
    .min(2, "Cooperative name must be at least 2 characters.")
    .max(200, "Cooperative name must be at most 200 characters."),
  trading_name: z.string().trim().max(200).optional(),
  registration_number: z.string().trim().max(100, "Registration number must be at most 100 characters.").optional(),
  cooperative_type: z
    .enum(["Agricultural Producer", "Consumer", "Multi-purpose", "Financial Services", "Other"])
    .optional(),
  description: z.string().trim().optional(),
  member_count: z.number().int().min(1).max(100000).optional(),
  main_activities: z.array(z.string().trim().min(1)).max(20).optional(),
  main_produce: z.array(z.string().trim().min(1)).max(20).optional(),
  country: z.string().trim().max(100, "Country must be at most 100 characters.").optional(),
  state_or_region: z.string().trim().max(150, "State or region must be at most 150 characters.").optional(),
  local_government_area: z.string().trim().max(150, "Local government area must be at most 150 characters.").optional(),
  community: z.string().trim().max(150, "Community must be at most 150 characters.").optional(),
  address: z.string().trim().optional(),
  postal_address: z.string().trim().optional(),
  contact_person_name: z
    .string()
    .trim()
    .min(2, "Contact person name must be at least 2 characters.")
    .max(200, "Contact person name must be at most 200 characters.")
    .optional(),
  date_of_registration: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Registration date must be in YYYY-MM-DD format.")
    .optional(),
  contact_phone: z.string().trim().max(32, "Contact phone must be at most 32 characters.").optional(),
  contact_email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Contact email must be a valid email address.")
    .max(254, "Contact email must be at most 254 characters.")
    .optional(),
  alt_contact_phone: z.string().trim().max(32).optional(),
  website: z
    .string()
    .trim()
    .url("Website must be a valid URL.")
    .max(512)
    .optional(),
  representative_name: z.string().trim().max(200).optional(),
  representative_position: z.string().trim().max(200).optional(),
  representative_phone: z.string().trim().max(32).optional(),
  representative_email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Representative email must be a valid email address.")
    .max(254)
    .optional(),
  logo_url: z
    .string()
    .trim()
    .url("Logo URL must be a valid URL.")
    .max(512, "Logo URL must be at most 512 characters.")
    .optional(),
});

export type CreateCooperativeInput = z.infer<typeof CreateCooperativeSchema>;

export const UpdateCooperativeSchema = CreateCooperativeSchema.partial();
export type UpdateCooperativeInput = z.infer<typeof UpdateCooperativeSchema>;

// ─── Membership schemas ───────────────────────────────────────────────────────

export const UpdateMembershipSchema = z.object({
  status: z.enum(["active", "rejected", "suspended", "left"], {
    errorMap: () => ({ message: "Invalid membership status." }),
  }),
});

export type UpdateMembershipInput = z.infer<typeof UpdateMembershipSchema>;

// ─── Agent schemas ────────────────────────────────────────────────────────────

export const AssignAgentSchema = z.object({
  agent_user_id: z.string().uuid("Agent user ID must be a valid UUID."),
});

export type AssignAgentInput = z.infer<typeof AssignAgentSchema>;

// ─── Admin schemas ────────────────────────────────────────────────────────────

export const AdminReviewSchema = z.object({
  notes: z.string().trim().optional(),
});

export type AdminReviewInput = z.infer<typeof AdminReviewSchema>;

export const AdminRejectSchema = z.object({
  notes: z.string().trim().min(1, "Rejection notes are required."),
});

export type AdminRejectInput = z.infer<typeof AdminRejectSchema>;

export const AdminRequestMoreInfoSchema = z.object({
  request: z
    .string()
    .trim()
    .min(10, "Please provide at least 10 characters explaining what is needed.")
    .max(2000, "Request must be at most 2000 characters."),
});

export type AdminRequestMoreInfoInput = z.infer<typeof AdminRequestMoreInfoSchema>;

export const AdminReactivateSchema = z.object({
  reason: z.string().trim().min(1, "Reactivation reason is required."),
});

export type AdminReactivateInput = z.infer<typeof AdminReactivateSchema>;

export const AdminMarkUnderReviewSchema = z.object({
  notes: z.string().trim().optional(),
});

export type AdminMarkUnderReviewInput = z.infer<typeof AdminMarkUnderReviewSchema>;

export const UploadCooperativeDocumentSchema = z.object({
  document_type: z
    .enum([
      "cooperative_certificate",
      "business_registration",
      "identity_document",
      "supporting_document",
      "transport_permit",
    ])
    .default("supporting_document"),
});

export type UploadCooperativeDocumentInput = z.infer<typeof UploadCooperativeDocumentSchema>;
